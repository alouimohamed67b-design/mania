// node server/node.js – serves the site and the studio with no dependencies.
// PORT, HOST, DATA_DIR, STUDIO_PASSWORD (first start only), TRUST_PROXY=1 when behind a reverse proxy.
import http from 'node:http'; import fs from 'node:fs/promises'; import { createReadStream, readFileSync, existsSync } from 'node:fs'; import path from 'node:path'; import { randomBytes } from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { createApi } from './api.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), pub = path.join(root, 'public'), data = path.resolve(process.env.DATA_DIR || path.join(root, 'data')), proxy = process.env.TRUST_PROXY === '1';
await fs.mkdir(path.join(data, 'media'), { recursive: true });
const store = { async get(k) { try { return new Uint8Array(await fs.readFile(path.join(data, k))); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } }, async put(k, b) { const f = path.join(data, k), t = f + '.' + randomBytes(4).toString('hex'); await fs.writeFile(t, b, { mode: 0o600 }); await fs.rename(t, f); } };
const mem = new Map(), limiter = { get: k => { const v = mem.get(k); return v && v.t > Date.now() ? v.v : null; }, set: (k, v, s) => { if (mem.size > 5000) mem.clear(); mem.set(k, { v, t: Date.now() + s * 1000 }); } };
let first = process.env.STUDIO_PASSWORD; if (!first && !existsSync(path.join(data, 'auth.json'))) { first = randomBytes(9).toString('base64url'); console.log(`\n  Studio password (shown once, change it in the studio): ${first}\n`); }
const api = createApi({ store, limiter, initialPassword: () => first, resetNo: () => process.env.STUDIO_RESET });
const T = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', svg: 'image/svg+xml', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2', txt: 'text/plain; charset=utf-8' };
const extra = {}; for (const l of readFileSync(path.join(pub, '_headers'), 'utf8').split('\n')) { const m = /^\s+([\w-]+):\s*(.+)$/.exec(l); if (m) extra[m[1].toLowerCase()] = m[2]; }
const server = http.createServer(async (q, r) => {
  try {
    const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), ip = (proxy && q.headers['x-forwarded-for']?.split(',').pop().trim()) || q.socket.remoteAddress;
    if (p.startsWith('/api/')) {
      const parts = []; let n = 0; for await (const c of q) { n += c.length; if (n > 9e6) { r.writeHead(413, { connection: 'close' }).end('{"code":"too_big"}'); return; } parts.push(c); }
      const h = new Headers(); for (const [k, v] of Object.entries(q.headers)) if (typeof v === 'string') h.set(k, v); if (!proxy) h.delete('x-forwarded-host'); const https = proxy && q.headers['x-forwarded-proto'] === 'https';
      const res = await api(new Request(`${https ? 'https' : 'http'}://${q.headers.host || 'localhost'}${q.url}`, { method: q.method, headers: h, body: n ? Buffer.concat(parts) : undefined }), ip); r.writeHead(res.status, Object.fromEntries(res.headers)); return r.end(Buffer.from(await res.arrayBuffer()));
    }
    if (q.method !== 'GET' && q.method !== 'HEAD') return r.writeHead(405).end();
    const f = path.join(pub, p.endsWith('/') ? p + 'index.html' : p), st = f.startsWith(pub + path.sep) && !path.basename(f).startsWith('_') && await fs.stat(f).catch(() => null); if (!st || !st.isFile()) return r.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    const tag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`, h = { ...extra, 'content-type': T[f.split('.').pop()] || 'application/octet-stream', 'cache-control': /\/(vendor|fonts|media)\//.test(p) ? 'public, max-age=86400' : 'no-cache', etag: tag }; if (q.headers['if-none-match'] === tag) return r.writeHead(304, h).end();
    r.writeHead(200, { ...h, 'content-length': st.size }); q.method === 'HEAD' ? r.end() : createReadStream(f).pipe(r);
  } catch (e) { if (!r.headersSent) r.writeHead(e instanceof URIError ? 400 : 500); r.end(); if (!(e instanceof URIError)) console.error(e); }
}); server.listen(+(process.env.PORT || 8080), process.env.HOST || '0.0.0.0', () => console.log('MANIA is open on http://localhost:' + server.address().port));
