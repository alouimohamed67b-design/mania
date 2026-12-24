// Where the gallery's words and pictures live.
// 'server'  – the site runs on its own host: api/* (see /server)
// 'claude'  – the page is shown as a Claude artifact: its db and assets
// 'static'  – plain files, read only
const LIMIT = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
const json = async r => { let d = null; try { d = await r.json(); } catch {} if (!r.ok) throw Object.assign(new Error(d?.error || 'error'), { status: r.status, code: d?.code }); return d; };

export async function openStore() {
  const base = await fetch('content.json').then(r => r.json());
  const s = { mode: 'static', base, canEdit: false, onChange: null };
  if (window.claude?.use) return claudeStore(s);
  try { const r = await fetch('api/session', { credentials: 'same-origin' }); if (r.ok && /json/.test(r.headers.get('content-type') || '')) { s.mode = 'server'; s.session = await r.json(); s.canEdit = !!s.session.auth; } } catch {}
  if (s.mode === 'server') {
    s.load = async () => { try { const d = await json(await fetch('api/content')); return d.content || base; } catch { return base; } };
    const post = (u, b, m = 'POST') => fetch(u, { method: m, credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b || {}) }).then(json);
    s.login = async p => { await post('api/login', { password: p }); s.canEdit = true; }; s.logout = async () => { await post('api/logout'); s.canEdit = false; };
    s.save = c => post('api/content', { content: c }, 'PUT'); s.password = (a, b) => post('api/password', { current: a, next: b });
    s.upload = async blob => (await json(await fetch('api/media', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': blob.type }, body: blob }))).src; return s;
  }
  s.load = async () => base; return s;
}
async function claudeStore(s) {
  s.mode = 'claude'; let db = null; const ready = (async () => { db = await claude.use('db'); if (!db) return null; const d = await db.doc('site/content').get(); return d.exists ? d.data() : null; })().catch(() => null);
  const parse = d => { try { return d?.json ? JSON.parse(d.json) : null; } catch { return null; } };
  s.load = async () => { const d = parse(await LIMIT(ready, 3500)); if (!d) ready.then(x => { const l = parse(x); if (l) s.onChange?.(l); }); return d || s.base; };
  s.check = async () => { const u = await claude.use('user'); s.canEdit = !!(await u?.canEdit?.()); return s.canEdit; };
  s.save = async c => { db ||= await claude.use('db'); if (!db) throw Error('db'); await db.doc('site/content').set({ json: JSON.stringify(c) }); };
  s.upload = async blob => { const a = await claude.use('assets'); if (!a) throw Error('assets'); return '/_blob/' + (await a.upload(blob)).id; }; return s;
}
