// The MANIA leaf. One outline drives the logo, the loader, the door emblem and the 3D leaves.
// Units: base of the blade at (0,0), tip at (0,100), y up.
const half = [ // [x, y, kind]  t = tooth (sharp), s = sinus (soft)
  [0,100,'t'],[6.5,83,'s'],[17,84,'t'],[13,69,'s'],[12.5,54,'s'],
  [23,63,'s'],[29,76,'t'],[36,70,'s'],[57,80,'t'],[52,65,'s'],[69,59,'t'],
  [53,50,'s'],[36,37,'s'],[45,37,'s'],[52,42,'t'],[56,32,'s'],[72,25,'t'],
  [55,18,'s'],[49,6,'t'],[33,9,'s'],[14,3,'s'],[2.2,1,'t']
];
export const veins = [ // main veins with side veins [x,y] polylines, bowed by draw code
  [[0,0],[0,97]],
  [[0,3],[24,38],[55,78]],[[0,3],[-24,38],[-55,78]],
  [[0,1],[34,17],[69,24.5]],[[0,1],[-34,17],[-69,24.5]]
];
export const sideVeins = [
  [[0,58],[15.5,82]],[[0,40],[8,53]],[[0,74],[5,83]],
  [[17,28],[27.5,74]],[[27,42],[35,70]],[[31,47],[65,58.6]],[[22,35],[38,41]],[[42,61],[51,66]],
  [[26,13],[50,40]],[[20,10],[47,7]],[[42,19],[55,31]],[[44,19.5],[54,19]]
];
function segs() {
  const pts = half.concat(half.slice(1).reverse().map(([x, y, k]) => [-x, y, k]));
  return pts;
}
// Smooth closed path: sharp at teeth, rounded at sinuses.
export function outline() {
  const p = segs(), n = p.length, out = [];
  const tan = i => { const a = p[(i - 1 + n) % n], b = p[(i + 1) % n]; return [(b[0] - a[0]), (b[1] - a[1])]; };
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
    let c1, c2;
    const unit = v => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
    if (a[2] === 's') { const t = unit(tan(i)); c1 = [a[0] + t[0] * L * .34, a[1] + t[1] * L * .34]; }
    if (b[2] === 's') { const t = unit(tan((i + 1) % n)); c2 = [b[0] - t[0] * L * .34, b[1] - t[1] * L * .34]; }
    if (!c1) c1 = [a[0] + dx * .33, a[1] + dy * .33];
    if (!c2) c2 = [a[0] + dx * .67, a[1] + dy * .67];
    out.push([a, c1, c2, b]);
  }
  return out;
}
const f = v => +v.toFixed(2);
export function svgPath() {
  const o = outline();
  return `M${f(o[0][0][0])} ${f(-o[0][0][1])}` + o.map(([, a, b, c]) => `C${f(a[0])} ${f(-a[1])} ${f(b[0])} ${f(-b[1])} ${f(c[0])} ${f(-c[1])}`).join('') + 'Z';
}
export function allVeins() {
  return { main: veins, side: sideVeins.concat(sideVeins.map(v => v.map(([x, y]) => [-x, y]))) };
}
// Tapered vein as a filled blade
export function blade(pts, w0, w1 = 0) {
  const n = 14, L = [], R = [], at = t => {
    if (pts.length === 2) return [pts[0][0] + (pts[1][0] - pts[0][0]) * t, pts[0][1] + (pts[1][1] - pts[0][1]) * t];
    const [a, b, c] = pts, u = 1 - t, bx = 2 * b[0] - (a[0] + c[0]) / 2, by = 2 * b[1] - (a[1] + c[1]) / 2;
    return [u * u * a[0] + 2 * u * t * bx + t * t * c[0], u * u * a[1] + 2 * u * t * by + t * t * c[1]];
  };
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = at(t), q = at(Math.min(1, t + .02)), r = at(Math.max(0, t - .02));
    const dx = q[0] - r[0], dy = q[1] - r[1], l = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * t) / 2;
    L.push([p[0] - dy / l * w, p[1] + dx / l * w]); R.unshift([p[0] + dy / l * w, p[1] - dx / l * w]);
  }
  return L.concat(R);
}
export const stem = [[0, 2], [-1.5, -22], [-11, -44]];
const poly = a => 'M' + a.map(([x, y]) => `${f(x)} ${f(-y)}`).join('L') + 'Z';
export function logoSVG({ id = 'lf', cls = 'leaf', flat = false } = {}) {
  const v = allVeins();
  const vv = v.main.map(p => poly(blade(p, 2.6, .5))).join('') , sv = v.side.map(p => poly(blade(p, 1.3, .25))).join('');
  const st = poly(blade(stem, 2.8, 4.2));
  if (flat) return `<svg class="${cls}" viewBox="-78 -104 156 154" aria-hidden="true"><mask id="${id}m"><rect x="-80" y="-110" width="160" height="170" fill="#fff"/><path d="${vv}${sv}" fill="#000"/></mask><g fill="currentColor"><path d="${svgPath()}" mask="url(#${id}m)"/><path d="${st}"/></g></svg>`;
  return `<svg class="${cls}" viewBox="-78 -104 156 154" aria-hidden="true"><defs><linearGradient id="${id}a" x1="0" y1="-1" x2=".35" y2="1" gradientUnits="objectBoundingBox"><stop offset="0" stop-color="#f3d58c"/><stop offset=".42" stop-color="#cf9434"/><stop offset=".74" stop-color="#8a431a"/><stop offset="1" stop-color="#4a1f0e"/></linearGradient><linearGradient id="${id}b" x1="0" x2="1"><stop offset=".5" stop-color="#1a0a04" stop-opacity=".34"/><stop offset=".5" stop-color="#1a0a04" stop-opacity="0"/></linearGradient></defs><path d="${svgPath()}" fill="url(#${id}a)"/><path d="${svgPath()}" fill="url(#${id}b)"/><path class="v" d="${vv}" fill="#fbeec9"/><path class="v2" d="${sv}" fill="#fbeec9" opacity=".72"/><path d="${st}" fill="#c08a3a"/></svg>`;
}

// M A N I A: every stroke is a leaf blade. x0, y0, x1, y1 (y in cap heights), width.
export const STROKES = [
  [.12, 0, .3, 1, .16], [.27, 1.02, 1.2, .02, .46], [1.16, .02, 2.1, 1.02, .15], [2.1, 1, 2.3, 0, .44],
  [2.75, 0, 3.72, 1.03, .15], [3.68, 1.03, 4.66, 0, .46], [3.02, .36, 4.36, .33, .12],
  [5.12, 0, 5.12, 1, .15], [5.08, 1.02, 6.72, -.01, .46], [6.7, 0, 6.7, 1.02, .15],
  [7.42, 0, 7.42, 1, .46],
  [7.98, 0, 8.95, 1.03, .15], [8.91, 1.03, 9.89, 0, .46], [8.25, .36, 9.59, .33, .12]];
export function wordmarkSVG(cls = 'wm') {
  const H = 2.7, d = STROKES.map(([a, b, c, e, w]) => {
    const p = [a, b * H], q = [c, e * H], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy), W = w * 1.12, nx = -dy / l * W / 2, ny = dx / l * W / 2, at = (t, k) => `${f((p[0] + dx * t + nx * k) * 10)} ${f(-(p[1] + dy * t + ny * k) * 10)}`;
    return `M${at(0, 0)}C${at(.1, 1.05)} ${at(.35, 1.25)} ${at(.55, 1)}C${at(.75, .78)} ${at(.92, .4)} ${at(1, 0)}C${at(.92, -.4)} ${at(.75, -.78)} ${at(.55, -1)}C${at(.35, -1.25)} ${at(.1, -1.05)} ${at(0, 0)}Z`;
  }).join('');
  return `<svg class="${cls}" viewBox="0 -28.6 100 29.6" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
}
