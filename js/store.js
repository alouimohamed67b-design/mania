// Where the gallery's words and pictures live.
// 'server'  – the site runs on its own host: api/* (see /server)
// 'claude'  – the page is shown as a Claude artifact: its db and assets
// 'github'  – GitHub Pages: the artist's key (a GitHub token for this one repository) saves by committing to it
// 'static'  – plain files, read only
const LIMIT = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
const json = async r => { let d = null; try { d = await r.json(); } catch {} if (!r.ok) throw Object.assign(new Error(d?.error || 'error'), { status: r.status, code: d?.code }); return d; };

export async function openStore() {
  const base = await fetch('content.json', { cache: 'no-cache' }).then(r => r.json());
  const s = { mode: 'static', base, canEdit: false, onChange: null };
  if (window.claude?.use) return claudeStore(s);
  if (/\.github\.io$/i.test(location.hostname)) return githubStore(s);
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

function githubStore(s) {
  const owner = location.hostname.split('.')[0], first = location.pathname.split('/')[1], repo = first && !/\.html$/.test(first) ? first : location.hostname, KEY = 'mania-key:' + repo, API = `https://api.github.com/repos/${owner}/${repo}/`;
  const dir = new URL('.', location.href).pathname.replace(first === repo ? `/${repo}/` : '/', ''), fresh = new Map(); // dir: where the site sits in the repository; fresh: pictures sent in this visit, not committed yet
  let key = null, branch = null; try { key = localStorage.getItem(KEY); } catch {}
  const call = async (path, { method = 'GET', body, raw } = {}) => { const r = await fetch(API.replace(/\/$/, path ? '/' : '') + path, { method, cache: 'no-store', headers: { authorization: 'Bearer ' + key, accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
    if (!r.ok) throw Object.assign(new Error('github'), { status: r.status, code: r.status === 401 ? 'bad_key' : r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0' ? 'locked' : r.status === 403 || r.status === 404 ? 'weak_key' : undefined }); return r.json(); };
  const forget = () => { key = null; s.canEdit = false; try { localStorage.removeItem(KEY); } catch {} };
  const b64 = blob => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = no; f.readAsDataURL(blob); });
  s.mode = 'github'; s.canEdit = !!key; s.load = async () => s.base;
  // Writing one loose blob proves the key can write; it changes nothing in the repository.
  s.login = async k => { key = k.trim(); try { branch = (await call('')).default_branch; await call('git/blobs', { method: 'POST', body: { content: 'MANIA', encoding: 'utf-8' } }); } catch (e) { forget(); throw e; } s.canEdit = true; try { localStorage.setItem(KEY, key); } catch {} };
  s.logout = async () => forget();
  s.latest = async () => { try { branch = (await call('')).default_branch; return await call(`contents/${dir}content.json?ref=${encodeURIComponent(branch)}`, { raw: true }); } catch (e) { if (e.status === 401) forget(); throw e; } };
  s.raw = src => `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(branch)}/${dir}${src}`; // a picture is here before the site has been rebuilt
  s.upload = async blob => { const content = await b64(blob), sha = (await call('git/blobs', { method: 'POST', body: { content, encoding: 'base64' } })).sha, u = URL.createObjectURL(blob); fresh.set(u, { sha, path: `media/works/${sha}.${{ 'image/webp': 'webp', 'image/png': 'png' }[blob.type] || 'jpg'}` }); return u; };
  s.save = async c => {
    const used = new Map(), text = JSON.stringify(c, (k, v) => { const f = typeof v === 'string' && fresh.get(v); if (f) used.set(f.path, f.sha); return f ? f.path : v; }, 1);
    const tree = [{ path: dir + 'content.json', mode: '100644', type: 'blob', content: text }, ...[...used].map(([p, sha]) => ({ path: dir + p, mode: '100644', type: 'blob', sha }))];
    for (let n = 0; ; n++) try {
      const parent = (await call('git/ref/heads/' + branch)).object.sha, base = (await call('git/commits/' + parent)).tree.sha, made = await call('git/trees', { method: 'POST', body: { base_tree: base, tree } });
      const commit = await call('git/commits', { method: 'POST', body: { message: 'MANIA: new publication from the studio', tree: made.sha, parents: [parent] } }); return void await call('git/refs/heads/' + branch, { method: 'PATCH', body: { sha: commit.sha } });
    } catch (e) { if (n || ![409, 422].includes(e.status)) throw e; } // the branch moved meanwhile: once more on top of it
  };
  return s;
}
