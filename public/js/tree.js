// The tree at the centre of the hall: a grown skeleton of tapered tubes plus thousands of leaves.
import * as THREE from 'three';
import { srand, R, rr, wood } from './kit.js';
import { leafGeometry, leafMaterial, setLeaf } from './leaves.js';

export function buildTree(count, sway) {
  srand(4711); const pos = [], nor = [], uv = [], idx = [], tips = [], up = new THREE.Vector3(0, 1, 0), v = (x, y, z) => new THREE.Vector3(x, y, z);
  function tube(p, d, len, r0, r1, n, m, wob, trop) {
    const start = pos.length / 3; let dir = d.clone(), N = Math.abs(dir.y) > .9 ? v(1, 0, 0) : up.clone(); N.sub(dir.clone().multiplyScalar(N.dot(dir))).normalize(); const path = [p.clone()], cur = p.clone();
    for (let i = 0; i <= n; i++) {
      const t = i / n, r = r0 + (r1 - r0) * t, B = dir.clone().cross(N);
      for (let j = 0; j <= m; j++) { const a = j / m * 6.2832, k = 1 + (r > .2 ? .13 * Math.sin(a * 3 + cur.y * 1.3) + .06 * Math.sin(a * 7 + cur.y * 3) : 0), o = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)); pos.push(cur.x + o.x * r * k, cur.y + o.y * r * k, cur.z + o.z * r * k); nor.push(o.x, o.y, o.z); uv.push(j / m * Math.max(1, Math.round(r * 5)), (cur.y + cur.x * .3) * .35); }
      if (i < n) { cur.addScaledVector(dir, len / n); path.push(cur.clone()); dir.add(v(rr(-wob, wob), rr(-wob, wob) + trop, rr(-wob, wob))).normalize(); N.sub(dir.clone().multiplyScalar(N.dot(dir))).normalize(); }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = start + i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    return { end: cur, dir, path };
  }
  function grow(p, d, len, r, depth) {
    const m = depth > 6 ? 12 : depth > 4 ? 7 : depth > 2 ? 5 : 3, b = tube(p, d, len, r, r * .7, depth > 4 ? 6 : 3, m, depth > 6 ? .07 : .15, depth > 5 ? .02 : depth > 2 ? .012 : -.03);
    if (depth <= 3) for (const q of b.path) tips.push([q, b.dir]);
    if (depth <= 0) return;
    const k = depth === 8 ? 4 : R() < .32 ? 3 : 2, tw = R() * 6.28;
    for (let i = 0; i < k; i++) { const a = tw + i / k * 6.2832, s = depth === 8 ? rr(.55, .85) : rr(.38, .75); let side = v(Math.cos(a), 0, Math.sin(a)); side.sub(b.dir.clone().multiplyScalar(side.dot(b.dir))).normalize(); const nd = b.dir.clone().multiplyScalar(Math.cos(s)).addScaledVector(side, Math.sin(s)); nd.y = nd.y * .9 + .05; grow(b.end, nd.normalize(), len * (depth === 8 ? .74 : rr(.7, .86)), r * (k > 2 ? .56 : .66), depth - 1); }
    if (depth > 3 && depth < 8 && R() < .6) { const q = b.path[Math.floor(b.path.length * .6)], a = R() * 6.28; grow(q, v(Math.cos(a), .45, Math.sin(a)).normalize(), len * .55, r * .4, Math.max(1, depth - 3)); }
  }
  grow(v(0, .1, 0), v(.05, 1, .03).normalize(), 3.1, .6, 8);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + rr(-.2, .2); tube(v(Math.cos(a) * .12, .95, Math.sin(a) * .12), v(Math.cos(a) * .62, -.72, Math.sin(a) * .62).normalize(), rr(1.7, 2.4), .3, .03, 7, 6, .05, .07); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const bark = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#4a2c1a', roughness: .92, bumpMap: wood(), bumpScale: 3.2 })); bark.castShadow = bark.receiveShadow = true;
  const lg = leafGeometry(count, 2), cells = [1, 1, 3, 3, 0, 0, 5, 6, 1, 3];
  for (let i = 0; i < count; i++) { const [p, d] = tips[Math.floor(R() * tips.length)], s = .26; setLeaf(lg, i, p.x + rr(-s, s), p.y + rr(-s, s), p.z + rr(-s, s), rr(.26, .5), rr(-1.4, 1.4) + 3.1, R() * 6.28, rr(-.9, .9), cells[Math.floor(R() * cells.length)], .15 + R() * .85); }
  const crown = new THREE.Mesh(lg, leafMaterial({ sway })); crown.frustumCulled = false;
  const grp = new THREE.Group(); grp.add(bark, crown); return grp;
}
