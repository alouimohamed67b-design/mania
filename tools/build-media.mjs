// node tools/build-media.mjs <atlas|art> — renders the media in tools/*.html with headless Chromium.
import { createRequire } from 'module'; import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let pw; for (const b of [import.meta.url, '/usr/lib/node_modules/', '/usr/local/lib/node_modules/', path.join(process.execPath, '../../lib/node_modules/')]) { try { pw = createRequire(b)('playwright'); break; } catch {} }
const T = { html: 'text/html', js: 'text/javascript', webp: 'image/webp', woff2: 'font/woff2' };
const s = http.createServer((q, r) => { const p = q.url.split('?')[0]; for (const d of ['public', 'tools']) { const f = path.join(root, d, p); if (fs.existsSync(f)) { r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); return r.end(fs.readFileSync(f)); } } r.writeHead(404).end(); }).listen(0);
const what = process.argv[2] || 'atlas', b = await pw.chromium.launch(), port = s.address().port;
const save = (n, u) => { fs.writeFileSync(path.join(root, 'public/media', n), Buffer.from(u.split(',')[1], 'base64')); };
if (what === 'atlas') { const p = await b.newPage(); p.on('pageerror', e => console.log(e.message)); await p.goto(`http://localhost:${port}/atlas.html`); await p.waitForFunction(() => window.out); save('leaves.webp', await p.evaluate(() => window.out)); }
else { const only = process.argv[3]; const p0 = await b.newPage(); await p0.goto(`http://localhost:${port}/art.html`); await p0.waitForFunction(() => window.names); const names = (await p0.evaluate(() => window.names)).filter(n => !only || n.match(only));
  fs.mkdirSync(path.join(root, 'public/media/art'), { recursive: true });
  await Promise.all([0, 1, 2, 3].map(async k => { const p = k ? await b.newPage() : p0; if (k) { await p.goto(`http://localhost:${port}/art.html`); await p.waitForFunction(() => window.names); } p.on('pageerror', e => console.log(e.message));
    for (let i = k; i < names.length; i += 4) { const t = Date.now(); try { save('art/' + names[i] + '.webp', await p.evaluate(n => window.make(n), names[i])); console.log(names[i], Date.now() - t); } catch (e) { console.log('FAIL', names[i], e.message.slice(0, 300)); } } })); }
await b.close(); s.close();
