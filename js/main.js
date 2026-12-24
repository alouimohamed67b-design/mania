// Boot, words on screen, navigation.
import { logoSVG, svgPath, wordmarkSVG } from './leafshape.js';
import { openStore } from './store.js';
import { Sound } from './sound.js';

const $ = s => document.querySelector(s), isAr = t => /[\u0600-\u06FF]/.test(t || '');
export const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...kids.flat().filter(x => x != null && x !== false)); return e; };
const title = (tag, t, c = '') => t === 'MANIA' ? el(tag, { class: 'word', 'aria-label': t, html: wordmarkSVG() }) : el(tag, { class: (c + (isAr(t) ? ' ar' : '')).trim() || null, dir: 'auto' }, t), para = (t, c) => el('p', { class: c, dir: 'auto' }, t);
const ARROW = d => `<svg viewBox="0 0 24 24"><path d="${d < 0 ? 'M15 4 7 12l8 8' : 'm9 4 8 8-8 8'}"/></svg>`;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, sound = new Sound();
let store, C, world, panels = [], stop = -1, light = null, openRoom = -1, work = -2;

$('#load p').innerHTML = wordmarkSVG(); $('#loadleaf').innerHTML = `<svg viewBox="-78 -104 156 154"><path class="o" pathLength="1" d="${svgPath()}"/><g class="f">${logoSVG({ id: 'ld' }).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g></svg>`;
$('#home').innerHTML = logoSVG({ id: 'hd', flat: true }) + wordmarkSVG(); $('#prev').innerHTML = ARROW(-1); $('#next').innerHTML = ARROW(1);
const bar = v => { $('#bar').style.transform = `scaleX(${v})`; }, tick = () => new Promise(r => setTimeout(r, 30));

const LINKS = [['email', 'Email', v => 'mailto:' + v], ['phone', 'Phone', v => 'tel:' + v.replace(/[^+\d]/g, '')], ['instagram', 'Instagram', v => web(v, 'instagram.com')], ['facebook', 'Facebook', v => web(v, 'facebook.com')], ['behance', 'Behance', v => web(v, 'behance.net')]];
const web = (v, h) => /^https:\/\//i.test(v) ? v : 'https://' + h + '/' + encodeURIComponent(v.replace(/^@/, '').trim());

function drawPanels() {
  const s = C.site, a = C.artist, c = C.contact || {}, main = $('#panels'); main.textContent = ''; document.title = s.name || 'MANIA';
  const have = LINKS.filter(([k]) => (c[k] || '').trim());
  const doors = C.rooms.slice(0, 4).map((r, i) => el('section', { class: 'panel' }, el('div', {}, title('h2', r.title), r.subtitle && para(r.subtitle, 'sub'), r.text && para(r.text), para(r.works.length === 1 ? '1 work inside' : `${r.works.length} works inside`, 'n'), el('div', { class: 'row' }, el('button', { class: 'solid', onclick: () => world.enter(i) }, 'Open the door')))));
  panels = [
    el('section', { class: 'panel', id: 'p0' }, el('div', {}, el('h1', { class: 'sr' }, `${s.name}, ${s.tagline}`), el('b', { dir: 'auto' }, s.tagline)), para(matchMedia('(pointer:coarse)').matches ? 'Swipe up to walk in. Touch the leaves, or hold to gather them.' : 'Scroll to walk in. Brush the leaves with your mouse, or press and hold to gather them.', 'hint')),
    el('section', { class: 'panel' }, el('div', {}, title('h2', s.name), s.tagline && para(s.tagline, 'sub'), s.text.map(t => para(t)))), ...doors,
    el('section', { class: 'panel' }, el('div', {}, title('h2', a.name), a.role && para(a.role, 'sub'), a.text.map(t => para(t)))),
    el('section', { class: 'panel' }, el('div', {}, title('h2', have.length ? 'Contact' : s.name), c.note ? para(c.note) : !have.length && para(s.tagline, 'sub'), have.length ? el('ul', { class: 'links' }, have.map(([k, n, f]) => el('li', {}, el('span', {}, n), el('a', { href: f(c[k]), rel: 'noopener', target: /^(email|phone)$/.test(k) ? null : '_blank' }, c[k])))) : null, el('div', { class: 'row' }, el('button', { class: 'solid', onclick: () => book() }, 'See every work'), el('button', { class: 'ghost', onclick: () => world.go(0) }, 'Walk again')), el('button', { class: 'studio-link', onclick: () => studio() }, 'Artist’s studio'))) ];
  main.append(...panels);
  const names = ['Entrance', s.name, ...C.rooms.slice(0, 4).map(r => r.title), a.name, 'Contact'];
  $('#vine').replaceChildren(...names.map((n, i) => el('button', { 'aria-label': n, style: `--r:${(i % 2 ? 1 : -1) * (40 + i * 9 % 30)}deg`, onclick: () => world.go(i), html: logoSVG({ id: 'v' + i, flat: true }) }))); [...$('#vine').children].forEach((b, i) => b.append(el('span', { dir: 'auto' }, names[i]))); stop = -1;
}
function caption() {
  const r = C.rooms[openRoom]; if (!r) return; const k = Math.round(world.rp) - 1; if (k === work) return; work = k; const w = r.works[k], n = r.works.length, cap = $('#cap');
  if (!w) cap.replaceChildren(...[title('h2', r.title, 'big'), r.subtitle && para(r.subtitle, 'sub'), r.text && para(r.text)].filter(Boolean));
  else cap.replaceChildren(...[title('h2', w.title || 'Untitled'), meta(w), w.note && para(w.note)].filter(Boolean));
  $('#count').textContent = n ? (k < 0 ? `${n} ${n === 1 ? 'work' : 'works'}` : `${k + 1} of ${n}`) : ''; $('#prev').disabled = k < 0; $('#next').disabled = k >= n - 1;
}
const meta = w => { const t = [w.medium, w.year].filter(Boolean).join(', ') || (w.placeholder ? 'Temporary picture, until the artist hangs the original' : ''); return t ? para(t, 'sub') : null; };

// ---- catalogue and lightbox (also the whole site when 3D is not available)
function book(on = true) {
  const b = $('#book'); b.hidden = !on; if (world) { world.active = !on; world.lock = on; } if (!on) { setHash(); return; } setHash('catalogue');
  b.replaceChildren(el('div', { class: 'bar' }, el('h2', {}, 'Catalogue'), world ? el('button', { class: 'solid', onclick: () => book(false) }, 'Back to the gallery') : el('button', { class: 'solid', onclick: () => studio() }, 'Artist’s studio')),
    ...(world ? [] : [el('section', { class: 'wing' }, title('h3', C.site.name), ...C.site.text.map(t => para(t))), el('section', { class: 'wing' }, el('img', { src: C.artist.portrait, alt: 'Portrait of ' + C.artist.name, style: 'width:260px;border-radius:50%;max-width:60vw' }), title('h3', C.artist.name), ...C.artist.text.map(t => para(t)))]),
    ...C.rooms.map((r, i) => el('section', { class: 'wing' }, title('h3', r.title), r.subtitle && para(r.subtitle), el('div', { class: 'rowy' }, r.works.map((w, k) => el('button', { style: `--r:${((w.w || 1) / (w.h || 1)).toFixed(3)}`, onclick: () => show(i, k) }, el('img', { src: w.src, alt: w.title || 'Untitled', loading: 'lazy' }), el('span', { dir: 'auto' }, w.title || 'Untitled', (w.medium || w.year || w.placeholder) && el('small', {}, w.medium || w.year ? [w.medium, w.year].filter(Boolean).join(', ') : 'Temporary picture')))))))); b.scrollTop = 0; b.querySelector('button')?.focus({ preventScroll: true });
}
function show(i, k) {
  const r = C.rooms[i], w = r.works[k], L = $('#light'), was = light; if (!w) return; light = { i, k, back: was?.back || document.activeElement }; L.hidden = false; if (world) world.lock = true;
  let z = 1, x = 0, y = 0, drag = null; const im = el('img', { src: w.src, alt: w.title || 'Untitled', draggable: 'false' }), put = () => { im.style.transform = `translate(${x}px,${y}px) scale(${z})`; fig.classList.toggle('z', z > 1); }, zoom = (n, e) => { n = Math.min(6, Math.max(1, n)); const q = fig.getBoundingClientRect(), px = e.clientX - q.left - q.width / 2, py = e.clientY - q.top - q.height / 2; x = px - (px - x) * n / z; y = py - (py - y) * n / z; z = n; if (z === 1) x = y = 0; put(); };
  const pts = new Map(); let pd = 0; const fig = el('figure', { onwheel: e => { e.preventDefault(); zoom(z * Math.exp(-e.deltaY * .0016), e); }, onpointerdown: e => { pts.set(e.pointerId, e); fig.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, m: 0 }; pd = 0; }, onpointermove: e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, e); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pd) zoom(z * d / pd, { clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 }); pd = d; drag.m = 99; return; } drag.m += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y); if (z > 1) { x += e.clientX - drag.x; y += e.clientY - drag.y; im.style.transition = 'none'; put(); } drag.x = e.clientX; drag.y = e.clientY; }, onpointerup: e => { pts.delete(e.pointerId); im.style.transition = ''; if (drag && drag.m < 8) { if (e.target === im || z > 1) zoom(z > 1 ? 1 : 2.4, e); else hide(); } }, onpointercancel: e => pts.delete(e.pointerId) }, im);
  L.replaceChildren(fig, el('footer', {}, el('div', {}, title('h2', w.title || 'Untitled'), meta(w), w.note && para(w.note)), el('div', { class: 'walk' }, k > 0 && el('button', { class: 'ghost', onclick: () => show(i, k - 1) }, 'Previous'), k < r.works.length - 1 && el('button', { class: 'ghost', onclick: () => show(i, k + 1) }, 'Next'))), el('button', { class: 'ghost x', onclick: hide }, 'Close')); L.querySelector('.x').focus({ preventScroll: true });
}
function hide() { $('#light').hidden = true; if (world && $('#book').hidden) { world.lock = false; if (light && openRoom === light.i) world.goWork(light.k); } const b = light?.back; light = null; b?.focus?.({ preventScroll: true }); }

// ---- the artist's door
let studioOpen = false;
export async function studio() {
  if (studioOpen) return; studioOpen = true; setHash('studio'); const m = await import('./studio.js'), box = $('#studio'); box.hidden = false; if (world) { world.active = false; world.lock = true; }
  m.openStudio(box, store, C, { onSaved: c => { C = structuredClone(c); apply(); }, onClose: () => { box.hidden = true; box.replaceChildren(); studioOpen = false; if (world) { world.active = true; world.lock = !$('#book').hidden; } setHash(); if (!world) book(); } });
}
function apply() { drawPanels(); work = -2; if (world) world.setContent(C); if (!$('#book').hidden) book(); }
const setHash = h => { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch {} };
function route() {
  const h = decodeURIComponent(location.hash.slice(1)); if (!h) return; if (h === 'studio') return studio(); if (h === 'catalogue') return book(); if (!world) return;
  const i = C.rooms.findIndex(r => r.id === h); if (i >= 0) { world.intro = 1; return world.enter(i, true); } const k = { gallery: 1, artist: 6, contact: 7 }[h]; if (k) { world.intro = 1; if (world.mode === 'room') world.leave(); world.pos = world.target = k; }
}
const go = w => { if (!world) return; const f = () => ({ artist: () => world.go(6), contact: () => world.go(7), home: () => world.go(0) })[w](); if (world.mode === 'room') { world.addEventListener('hall', () => { world.pos = world.target = { artist: 6, contact: 7, home: 0 }[w]; }, { once: true }); world.leave(); } else f(); };

function wire() {
  $('#home').onclick = () => go('home'); document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => b.dataset.go === 'catalogue' ? book() : go(b.dataset.go)); $('#leave').onclick = () => world.leave(); $('#prev').onclick = () => world.step(-1); $('#next').onclick = () => world.step(1);
  $('#sound').onclick = e => { const on = !sound.on; sound.set(on); $('#sound').setAttribute('aria-pressed', on); };
  addEventListener('keydown', e => { if (studioOpen || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (light) { const r = C.rooms[light.i]; if (e.key === 'Escape') hide(); if (e.key === 'ArrowRight' && light.k < r.works.length - 1) show(light.i, light.k + 1); if (e.key === 'ArrowLeft' && light.k) show(light.i, light.k - 1); return; } if (!$('#book').hidden) { if (e.key === 'Escape' && world) book(false); return; } if (!world) return;
    const k = e.key; if (['ArrowDown', 'ArrowRight', 'PageDown'].includes(k)) world.step(1); else if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(k)) world.step(-1); else if (k === 'Escape') world.leave(); else if (k === 'Home') world.mode === 'hall' ? world.go(0) : world.goWork(-1); else if (k === 'End') world.mode === 'hall' ? world.go(7) : world.goWork(99); else if (k === 'Enter' && e.target === document.body) { if (world.mode === 'hall' && stop >= 2 && stop <= 5) world.enter(stop - 2); else if (world.mode === 'room' && work >= 0) show(openRoom, work); } else return; e.preventDefault(); });
  addEventListener('hashchange', route);
  if (!world) return; const cv = $('#stage');
  world.addEventListener('entering', () => { document.activeElement?.blur?.(); document.body.classList.add('moving'); sound.door(); }); world.addEventListener('leaving', () => { document.body.classList.add('moving'); $('#room').hidden = true; sound.door(); });
  world.addEventListener('room', e => { openRoom = e.detail; work = -2; document.body.classList.remove('moving'); document.body.classList.add('inroom'); $('#room').hidden = false; caption(); setHash(C.rooms[openRoom].id); });
  world.addEventListener('hall', () => { openRoom = -1; document.body.classList.remove('moving', 'inroom'); $('#room').hidden = true; setHash(); stop = -1; }); world.addEventListener('open', e => show(openRoom, e.detail)); world.addEventListener('hover', e => { const h = e.detail; cv.classList.toggle('hot', !!h); });
  world.addEventListener('tick', () => { sound.wind(world.speed || 0); if (openRoom >= 0) return caption(); if (world.mode !== 'hall') return; panels.forEach((p, i) => { const d = Math.abs(world.pos - i), o = i === 0 ? Math.min(1, Math.max(0, world.intro * 5 - 4)) * Math.max(0, 1 - d * 3.4) : Math.max(0, 1 - d * 3.1); if (o === p._o) return; p._o = o; p.style.opacity = o; p.style.visibility = o > .01 ? 'visible' : 'hidden'; p.firstChild.style.transform = calm ? '' : `translateY(${(i - world.pos) * 90}px)`; p.inert = o < .5; }); const n = Math.round(world.pos); if (n !== stop) { stop = n;[...$('#vine').children].forEach((b, i) => b.setAttribute('aria-current', i === n)); } });
}

(async () => {
  bar(.12); store = await openStore(); C = structuredClone(await store.load()); bar(.3); store.onChange = c => { if (!studioOpen) { C = structuredClone(c); apply(); } };
  await Promise.all([document.fonts.load('500 40px "Grenze Gotisch"'), document.fonts.load('400 20px Grenze'), document.fonts.load('700 40px "Aref Ruqaa"', 'ا'), document.fonts.load('400 40px "Aref Ruqaa"', 'ا')]).catch(() => {}); bar(.5); await tick();
  try { const { World } = await import('./world.js'); bar(.65); await tick(); world = new World($('#stage'), C, calm); window.mania = world; bar(.85); await tick(); } catch (e) { console.warn('3D is unavailable, showing the catalogue instead.', e); world = null; document.body.classList.add('flat'); }
  drawPanels(); wire();
  if (world) { world.frame(.016); await tick(); world.frame(.016); bar(1); world.fade = 1; world.fadeTo = 0; route(); world.start(); setTimeout(() => document.body.classList.remove('loading'), calm ? 0 : 350); const warm = i => { const r = world.rooms[i]; if (!r) return; world.r.compileAsync(r.group, world.cam, world.scene).then(() => setTimeout(() => warm(i + 1), 300), () => {}); }; setTimeout(() => warm(0), 2500); }
  else { document.body.classList.remove('loading'); if (location.hash === '#studio') studio(); else book(); }
})();
