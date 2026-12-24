// The gallery's small API, written against web standards so the same file runs on Node and on Cloudflare Workers.
// store: { get(key) -> Uint8Array|null, put(key, bytes) }   limiter: { get(k), set(k, v, seconds) }
const te = new TextEncoder(), td = new TextDecoder(), ITER = 100000, DAY = 86400, MAX = 8 * 1024 * 1024;
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const reply = (d, status = 200, h = {}) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...h } });
const fail = (status, code) => reply({ error: code, code }, status);
const same = (a, b) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a[i] ^ b[i]; return r === 0; };
const pbk = async (p, salt, iter) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, await crypto.subtle.importKey('raw', te.encode(p), 'PBKDF2', false, ['deriveBits']), 256));
const sign = async (secret, msg) => new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), te.encode(msg)));
export async function makeAuth(password, iter = ITER) { const salt = crypto.getRandomValues(new Uint8Array(16)); return { salt: b64(salt), iter, hash: b64(await pbk(password, salt, iter)), secret: b64(crypto.getRandomValues(new Uint8Array(32))) }; }

const str = (v, n = 300) => typeof v === 'string' ? v.slice(0, n) : '', list = v => Array.isArray(v) ? v : [], num = v => Number.isFinite(+v) && +v > 0 ? Math.min(20000, Math.round(+v)) : 1;
const src = v => /^(api\/media\/[a-f0-9]{32}\.(webp|jpg|png)|media\/[\w\-/]+\.(webp|jpg|png))$/.test(v || '') ? v : '';
export function clean(c) { // keep only the fields the site knows
  c = c || {}; const t = v => list(v).slice(0, 12).map(x => str(x, 4000)).filter(Boolean), s = c.site || {}, a = c.artist || {}, k = c.contact || {};
  return { version: 1, site: { name: str(s.name, 60) || 'MANIA', tagline: str(s.tagline), text: t(s.text) }, artist: { name: str(a.name, 100), role: str(a.role, 100), text: t(a.text), portrait: src(a.portrait) || 'media/portrait.webp', cutout: src(a.cutout) }, contact: Object.fromEntries(['email', 'phone', 'instagram', 'facebook', 'behance', 'note'].map(f => [f, str(k[f], 400).trim()])),
    rooms: list(c.rooms).slice(0, 4).map((r, i) => ({ id: /^[a-z][a-z0-9-]{1,30}$/.test(r?.id) ? r.id : 'room-' + (i + 1), title: str(r?.title, 160), subtitle: str(r?.subtitle, 160), text: str(r?.text, 1000), works: list(r?.works).slice(0, 200).filter(w => src(w?.src)).map((w, j) => ({ id: str(w.id, 40) || 'w' + j, src: src(w.src), w: num(w.w), h: num(w.h), title: str(w.title, 200), medium: str(w.medium, 200), year: str(w.year, 40), note: str(w.note, 2000), ...(w.placeholder === true ? { placeholder: true } : {}) })) })) };
}
const kind = b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'jpg' : b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 ? 'png' : td.decode(b.slice(0, 4)) === 'RIFF' && td.decode(b.slice(8, 12)) === 'WEBP' ? 'webp' : null;
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

export function createApi({ store, limiter, initialPassword, resetNo, rounds = ITER }) {
  const getJSON = async k => { const b = await store.get(k); return b ? JSON.parse(td.decode(b)) : null; }, putJSON = (k, v) => store.put(k, te.encode(JSON.stringify(v)));
  // A STUDIO_RESET number higher than the stored one brings STUDIO_PASSWORD back (forgotten password). It only ever goes up, so an old deploy cannot undo it.
  let creating; const auth = async () => { const a = await getJSON('auth.json'), n0 = Math.floor(+resetNo?.()) || 0; if (a && n0 <= (a.reset || 0)) return a; const p = initialPassword?.(); if (!p) return a; return creating ||= (async () => { const n = { ...await makeAuth(p, rounds), reset: n0 }; await putJSON('auth.json', n); return n; })().finally(() => { creating = null; }); };
  const cookie = (req, v, age) => `mania=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${new URL(req.url).protocol === 'https:' ? '; Secure' : ''}`;
  const token = async a => { const m = String(Math.floor(Date.now() / 1000) + 30 * DAY); return m + '.' + b64(await sign(un64(a.secret), m)); };
  const authed = async req => { const m = /(?:^|;\s*)mania=(\d+)\.([\w-]+)/.exec(req.headers.get('cookie') || ''); if (!m || +m[1] < Date.now() / 1000) return null; const a = await auth(); if (!a) return null; try { return same(await sign(un64(a.secret), m[1]), un64(m[2])) ? a : null; } catch { return null; } };
  const check = async (a, p) => same(await pbk(String(p || '').slice(0, 200), un64(a.salt), a.iter), un64(a.hash));
  const body = async (req, max) => { if (+(req.headers.get('content-length') || 0) > max) throw 413; const b = new Uint8Array(await req.arrayBuffer()); if (b.length > max) throw 413; return b; };
  const guess = async (ip, fn) => { const k = 'try:' + ip, t = (await limiter.get(k)) || { n: 0 }; if (t.n >= 6) return fail(429, 'locked'); const ok = await fn(); if (!ok) { await limiter.set(k, { n: t.n + 1 }, 900); return fail(401, 'bad_password'); } if (t.n) await limiter.set(k, { n: 0 }, 60); return null; };

  return async function handle(req, ip = 'x') {
    const u = new URL(req.url), p = u.pathname.replace(/^.*\/api\//, '/'), m = req.method;
    try {
      if (m !== 'GET' && m !== 'HEAD') { const o = req.headers.get('origin'); if (o && ![req.headers.get('x-forwarded-host'), req.headers.get('host'), u.host].includes(o === 'null' ? '' : new URL(o).host)) return fail(403, 'origin'); }
      if (p === '/session' && m === 'GET') return reply({ auth: !!(await authed(req)) });
      if (p === '/content' && m === 'GET') return reply({ content: await getJSON('content.json') });
      const md = /^\/media\/([a-f0-9]{32})\.(webp|jpg|png)$/.exec(p); if (md && (m === 'GET' || m === 'HEAD')) { const b = await store.get('media/' + md[1] + '.' + md[2]); return b ? new Response(m === 'HEAD' ? null : b, { headers: { 'content-type': MIME[md[2]], 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" } }) : fail(404, 'missing'); }
      if (p === '/login' && m === 'POST') { const a = await auth(); if (!a) return fail(503, 'not_configured'); const { password } = JSON.parse(td.decode(await body(req, 4096))); return await guess(ip, () => check(a, password)) || reply({ ok: true }, 200, { 'set-cookie': cookie(req, await token(a), 30 * DAY) }); }
      if (p === '/logout' && m === 'POST') return reply({ ok: true }, 200, { 'set-cookie': cookie(req, 'x', 0) });
      const known = (p === '/content' && m === 'PUT') || (p === '/media' && m === 'POST') || (p === '/password' && m === 'POST'); if (!known) return fail(404, 'missing');
      const me = await authed(req); if (!me) return fail(401, 'login');
      if (p === '/content') { const c = JSON.parse(td.decode(await body(req, 2 * 1024 * 1024))).content; if (!c || !Array.isArray(c.rooms) || c.rooms.length !== 4) return fail(400, 'bad_content'); const old = await store.get('content.json'); if (old) await store.put('content.backup.json', old); await putJSON('content.json', clean(c)); return reply({ ok: true }); }
      if (p === '/media') { const b = await body(req, MAX), k = kind(b); if (!k) return fail(415, 'bad_type'); const id = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 16).map(x => x.toString(16).padStart(2, '0')).join('') + '.' + k; await store.put('media/' + id, b); return reply({ src: 'api/media/' + id }); }
      const { current, next } = JSON.parse(td.decode(await body(req, 4096))); if (typeof next !== 'string' || next.length < 10) return fail(400, 'weak'); const bad = await guess(ip, () => check(me, current)); if (bad) return bad; const n = { ...await makeAuth(next.slice(0, 200), rounds), reset: me.reset || 0 }; await putJSON('auth.json', n); return reply({ ok: true }, 200, { 'set-cookie': cookie(req, await token(n), 30 * DAY) });
    } catch (e) { if (e === 413) return fail(413, 'too_big'); if (e instanceof SyntaxError) return fail(400, 'bad_json'); console.error(e); return fail(500, 'server'); }
  };
}
