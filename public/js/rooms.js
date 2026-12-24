// The four rooms behind the doors. Each one is built from the works the artist has published.
import * as THREE from 'three';
import { U, NOISE, FOG, stucco, wood, textPlane, archShape, extrude, canvasTex, rr, R, srand, isAr, lerp, disposeTree } from './kit.js';
import { outline, allVeins, blade, stem } from './leafshape.js';
import { RAD, SLOT } from './hall.js';
import { mirrorFloor } from './mirror.js';
import { leafGeometry, leafMaterial, setLeaf } from './leaves.js';

const MAXP = 28;
// Surface with painted light: warm pools around each work, soft corners, stucco or wood relief.
function surface(w, h, { color, pools, size = [w, h], amb = .4, lamp = '#ffd9a0', kind = 'stucco', map = null, mapAmt = 1, ao = 1.6, gain = 1, rep = .25 }) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
    uniforms: { ...U, uC: { value: new THREE.Color(color) }, uL: { value: new THREE.Color(lamp) }, uP: { value: pools }, uS: { value: new THREE.Vector2(w, h) }, uA: { value: amb }, uT: { value: kind === 'wood' ? wood() : stucco() }, uM: { value: map }, uMA: { value: map ? mapAmt : 0 }, uAO: { value: ao }, uG: { value: gain }, uRep: { value: rep } },
    vertexShader: 'varying vec2 u;varying vec3 vW,vN;varying float vD;void main(){u=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vec4 v=viewMatrix*w;vD=-v.z;gl_Position=projectionMatrix*v;}',
    fragmentShader: `uniform sampler2D uT,uM;uniform vec3 uC,uL;uniform vec4 uP[${MAXP}];uniform vec2 uS;uniform float uA,uMA,uAO,uG,uRep;varying vec2 u;varying vec3 vW,vN;varying float vD;${FOG}
void main(){vec2 m=u*uS;vec2 q=m*uRep${kind === 'wood' ? '*vec2(1.,.5)' : ''};float a=texture2D(uT,q).r,b=texture2D(uT,q+vec2(.004,-.006)).r;float rel=1.+(a-b)*${kind === 'wood' ? '1.2' : '1.15'}+(a-.5)*${kind === 'wood' ? '.55' : '.16'};vec3 c=uC*rel;
${kind === 'wood' ? 'float pl=fract(m.x/.32);c*=.82+.3*fract(sin(floor(m.x/.32)*91.7+floor((m.y+floor(m.x/.32)*1.37)/2.6)*17.)*43.7);c*=smoothstep(0.,.03,pl)*smoothstep(1.,.97,pl)*.5+.5;' : ''}
if(uMA>0.){vec4 t=texture2D(uM,u);c=mix(c,t.rgb,t.a*uMA);}
float l=0.;for(int i=0;i<${MAXP};i++){if(uP[i].w<=0.)continue;vec3 d=vW-uP[i].xyz;d.y*=.72;l+=exp(-dot(d,d)/(uP[i].w*uP[i].w));}
vec2 e=min(m,uS-m);float o=1.-exp(-min(e.x,e.y)*uAO)*.62;gl_FragColor=vec4(fogged(c*(uA+l*uL*uG)*o,vD),1.);}` }));
}
const leafDraw = (x, X, Y, s, r, f, v) => { x.save(); x.translate(X, Y); x.rotate(r); x.scale(s, -s); const o = outline(); x.beginPath(); x.moveTo(...o[0][0]); for (const [, a, b, c] of o) x.bezierCurveTo(...a, ...b, ...c); x.closePath(); if (f) { x.fillStyle = f; x.fill(); } if (v) { x.fillStyle = v; const a = allVeins(); for (const p of [...a.main.map(p => blade(p, 2.4, .4)), ...a.side.map(p => blade(p, 1.2, .2)), blade(stem, 2.4, 3.6)]) { x.beginPath(); p.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.fill(); } } x.restore(); };

function charcoalWall(w, h, big) { // loose charcoal marks drawn straight on the plaster
  return canvasTex(1024, Math.round(1024 * h / w), (x, W, H) => {
    x.lineCap = 'round'; const line = (a, b, c, d, lw, al) => { for (let k = 0; k < 7; k++) { x.globalAlpha = al * rr(.25, .8); x.strokeStyle = '#16100c'; x.lineWidth = lw * rr(.2, .8); x.beginPath(); x.moveTo(a + rr(-lw, lw), b + rr(-lw, lw)); x.quadraticCurveTo((a + c) / 2 + rr(-18, 18), (b + d) / 2 + rr(-18, 18), c + rr(-lw, lw), d + rr(-lw, lw)); x.stroke(); } };
    if (big) { const s = H / 190; x.save(); x.translate(W / 2, H * .7); x.scale(s, -s); const o = outline(); for (let k = 0; k < 16; k++) { x.globalAlpha = rr(.12, .5); x.strokeStyle = '#140e0a'; x.lineWidth = rr(.4, 1.8); x.beginPath(); const j = () => rr(-1.1, 1.1); x.moveTo(o[0][0][0], o[0][0][1]); for (const [, a, b, c] of o) x.bezierCurveTo(a[0] + j(), a[1] + j(), b[0] + j(), b[1] + j(), c[0] + j(), c[1] + j()); x.stroke(); } x.restore();
      const pt = ([a, b]) => [W / 2 + a * s, H * .7 - b * s]; for (const v of allVeins().main) line(...pt(v[0]), ...pt(v.at(-1)), 9, .7); for (const v of allVeins().side) line(...pt(v[0]), ...pt(v.at(-1)), 4, .6); line(...pt([0, 0]), ...pt([-10, -42]), 10, .7);
      for (let i = 0; i < 420; i++) { const X = W / 2 + rr(0, 62) * s, Y = H * .7 - rr(6, 84) * s; line(X, Y, X + rr(20, 60), Y - rr(20, 60), 3, .11); } }
    else for (let k = 0; k < 9; k++) { const X = R() * W, Y = rr(.1, .9) * H, n = 26, a = rr(-1, 1), t = R(); if (t < .4) for (let i = 0; i < n; i++) line(X + i * 5, Y, X + i * 5 + Math.cos(a) * 90, Y - 90, 3, .13); else if (t < .75) leafDrawLines(x, X, Y, rr(.6, 1.3), a); else { x.globalAlpha = .35; x.strokeStyle = '#16100c'; for (let i = 0; i < 6; i++) { x.lineWidth = rr(1, 4); x.beginPath(); x.ellipse(X, Y, 60 + rr(-6, 6), 60 + rr(-6, 6), 0, rr(0, 3), rr(4, 9)); x.stroke(); } } }
  });
}
function leafDrawLines(x, X, Y, s, r) { x.save(); x.translate(X, Y); x.rotate(r); x.scale(s, -s); const o = outline(); for (let k = 0; k < 5; k++) { x.globalAlpha = rr(.15, .4); x.strokeStyle = '#16100c'; x.lineWidth = rr(.8, 2.4); x.beginPath(); x.moveTo(...o[0][0]); for (const [, a, b, c] of o) x.bezierCurveTo(a[0] + rr(-1, 1), a[1], b[0], b[1] + rr(-1, 1), ...c); x.stroke(); } x.restore(); }

export class Room {
  constructor(i, data, q, gold) {
    this.i = i; this.data = data; this.q = q; this.gold = gold; this.works = []; this.hits = []; this.tick = []; srand(100 + i * 7);
    const g = this.group = new THREE.Group(); g.rotation.y = SLOT[i]; g.position.set(Math.sin(SLOT[i]) * (RAD + .7), 0, Math.cos(SLOT[i]) * (RAD + .7)); g.updateMatrixWorld(true); g.visible = false;
    const n = this.n = data.works.length; this.pools = Array.from({ length: MAXP }, () => new THREE.Vector4(0, 0, 0, 0));
    this.sizes = data.works.map(w => { const r = (w.w || 1) / (w.h || 1), mh = [2.5, 3, 2.7, 2.3][i], mw = [3, 3.8, 3.1, 2.8][i]; let h = mh, W = h * r; if (W > mw) { W = mw; h = W / r; } return [W, h]; });
    [this.charcoal, this.dreams, this.illustrations, this.schools][i].call(this);
    if (!n) { const t = textPlane('Nothing hangs here yet', .5, { color: '#c98f38' }); t.position.set(0, 2.3, 7); t.rotation.y = Math.PI; g.add(t); }
  }
  pool(k, x, y, z, r) { const v = this.group.localToWorld(new THREE.Vector3(x, y, z)); if (k < MAXP) this.pools[k].set(v.x, v.y, v.z, r); }
  add(m, x, y, z, ry = 0, rx = 0) { m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); this.group.add(m); return m; }
  box(L, W, H, o) { // floor, ceiling, two walls, end wall; interior faces
    const p = { pools: this.pools, ...o }; const s = { ...p, ...o.wall };
    this.add(surface(L, H, { ...s, map: o.sideMap }), W / 2, H / 2, L / 2, -Math.PI / 2); this.add(surface(L, H, { ...s, map: o.sideMap }), -W / 2, H / 2, L / 2, Math.PI / 2);
    this.add(surface(W, H, { ...s, map: o.endMap }), 0, H / 2, L, Math.PI); this.add(surface(W, L, { ...p, ...o.ceil }), 0, H, L / 2, 0, Math.PI / 2); if (o.floor) this.add(surface(W, L, { ...p, ...o.floor }), 0, 0, L / 2, 0, -Math.PI / 2);
    const side = (W - 3.6) / 2; for (const k of [-1, 1]) this.add(surface(side, H, s), k * (1.8 + side / 2), H / 2, .01); this.add(surface(3.6, Math.max(.1, H - 6.4), s), 0, 6.4 + (H - 6.4) / 2, .01);
  }
  art(k, holder, z = 0, mat) { // the picture itself, loaded when the visitor gets near
    const [w, h] = this.sizes[k], m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, mat ? 24 : 1, mat ? 24 : 1), mat || new THREE.MeshBasicMaterial({ color: '#2a1a10', fog: false })); m.position.z = z; m.userData.work = k; holder.add(m); this.hits.push(m); this.works[k] = { holder, m, hover: 0, w, h, custom: !!mat }; return m;
  }
  frame(k, holder, t, d, mat, inset = 0, matte = null) {
    const [w, h] = this.sizes[k], W = w / 2 + inset, H = h / 2 + inset, s = new THREE.Shape(), o = new THREE.Path(); s.moveTo(-W - t, -H - t); s.lineTo(W + t, -H - t); s.lineTo(W + t, H + t); s.lineTo(-W - t, H + t); s.closePath(); o.moveTo(-W, -H); o.lineTo(-W, H); o.lineTo(W, H); o.lineTo(W, -H); o.closePath(); s.holes.push(o);
    const f = new THREE.Mesh(extrude(s, d, .012, 2), mat); holder.add(f); if (matte) { const b = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, H * 2), new THREE.MeshBasicMaterial({ color: matte, fog: false })); b.position.z = .008; holder.add(b); } return f;
  }
  station(k, holder) { this.works[k].normal = new THREE.Vector3(0, 0, 1).applyQuaternion(holder.getWorldQuaternion(new THREE.Quaternion())); this.works[k].center = holder.getWorldPosition(new THREE.Vector3()); }
  // --- I. charcoal: a pale plaster room, black dust
  charcoal() {
    const n = this.n, step = 3.3, L = Math.max(13, 6 + n * step + 3), W = 9, H = 6.6; this.L = L; this.env = { fog: '#c4a486', dens: .012, hx: 4, hy: 5.5, hz: 9, amb: 1.6, light: .5, exp: 1, lamp: '#ffe2b4' };
    this.box(L, W, H, { color: '#d8bb9c', amb: .4, lamp: '#ffe3cb', gain: .82, wall: { mapAmt: .8 }, ceil: { color: '#85664c', amb: .5 }, floor: { color: '#6e4d36', amb: .5, kind: 'wood', gain: .4 }, sideMap: charcoalWall(L, H), endMap: charcoalWall(W, H, true) });
    const blk = new THREE.MeshStandardMaterial({ color: '#14100d', roughness: .5 });
    for (let i = 0; i < Math.floor(L / 3); i++) this.add(new THREE.Mesh(new THREE.BoxGeometry(W, .34, .3), blk), 0, H - .17, 2 + i * 3); this.add(new THREE.Mesh(new THREE.BoxGeometry(.05, .5, L), blk), W / 2 - .02, .25, L / 2); this.add(new THREE.Mesh(new THREE.BoxGeometry(.05, .5, L), blk), -W / 2 + .02, .25, L / 2);
    for (let k = 0; k < n; k++) { const s = k % 2 ? -1 : 1, h = new THREE.Group(); this.add(h, s * (W / 2 - .06), 2.45, 5 + k * step, -s * Math.PI / 2); this.art(k, h, .05); this.frame(k, h, .06, .09, blk, .16, '#efe4cc'); h.updateMatrixWorld(true); this.station(k, h); this.pool(k, s * W / 2, 2.6, 5 + k * step, 2.1); const l = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .5), blk); l.rotation.z = Math.PI / 2; l.position.set(0, this.sizes[k][1] / 2 + .52, .3); h.add(l); }
    this.pool(n, 0, 3, L, 3.2); this.motes('#1a110b', 500, W, H, L, 1);
  }
  // --- II. dreams: no walls, only water, a moon, and works adrift
  dreams() {
    const n = this.n, step = 6.4; this.L = 12 + n * step; this.env = { fog: '#1a0b05', dens: .014, hx: 9, hy: 8, hz: 16, amb: .9, light: .9, exp: 1.05, lamp: '#ffb35a' };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(120, 48, 24, 0, Math.PI * 2, 0, Math.PI * .56), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, uDir: { value: new THREE.Vector3(Math.sin(SLOT[1]), .3, Math.cos(SLOT[1])).normalize() } }, vertexShader: 'varying vec3 d;void main(){d=normalize(mat3(modelMatrix)*position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform vec3 uDir;uniform float uTime;${NOISE}void main(){vec3 n=normalize(d);vec2 p=vec2(atan(n.x,n.z)*2.2,n.y*4.2);float c=fbm(p*1.2+fbm(p*1.6+uTime*.012)*1.6);float c2=fbm(p*2.6-uTime*.01+4.);vec3 k=mix(vec3(.018,.008,.006),vec3(.34,.13,.045),smoothstep(.4,.95,c));k+=vec3(.85,.4,.12)*pow(smoothstep(.5,.92,c*.6+c2*.45),2.)*.7;k+=vec3(.8,.36,.1)*exp(-abs(n.y+.01)*9.)*.55;float m=dot(n,uDir);k+=vec3(1.,.55,.2)*pow(max(m,0.),24.)*.55;
vec2 g=p*26.;vec2 id=floor(g);float s=step(.968,h21(id));float r=length(fract(g)-.5);k+=s*smoothstep(.22,0.,r)*(.6+.4*sin(uTime*2.+h21(id)*40.))*vec3(2.2,1.6,.9)*smoothstep(.02,.3,n.y);gl_FragColor=vec4(k,1.);}` })); sky.position.z = 10; this.group.add(sky);
    const moon = new THREE.Mesh(new THREE.CircleGeometry(15, 64), new THREE.ShaderMaterial({ transparent: true, uniforms: U, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;${NOISE}void main(){float r=length(u);float n=fbm(u*2.6+3.)*.65+fbm(u*7.)*.35;vec3 c=mix(vec3(1.9,1.35,.7),vec3(.75,.38,.12),smoothstep(.36,.66,n));c*=1.-.45*r*r;gl_FragColor=vec4(c,smoothstep(1.,.985,r));}` })); this.add(moon, 0, 22, this.L + 60, Math.PI);
    const wg = new THREE.PlaneGeometry(200, 170); const w = this.water = mirrorFloor(wg, { res: this.q.mirror, water: true, tint: '#1c0b05', strength: this.q.mirror ? 1 : 0 }); this.add(w, 0, -.03, 85.7, Math.PI, -Math.PI / 2);
    this.add(new THREE.Mesh(new THREE.BoxGeometry(3.4, .16, 2.4), new THREE.MeshStandardMaterial({ color: '#4a2a18', roughness: .8 })), 0, -.02, 1);
    const stone = new THREE.MeshStandardMaterial({ color: '#5a3520', roughness: .9, bumpMap: stucco(), bumpScale: 4, flatShading: true }), rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 1), stone, 46), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
    for (let i = 0; i < 46; i++) { const s = i % 2 ? -1 : 1, z = rr(4, this.L + 30), x = s * rr(6, 22), k = rr(.3, 1.7); M.compose(new THREE.Vector3(x, i % 3 ? rr(1.5, 11) : 0, z), Q.setFromEuler(E.set(R() * 6, R() * 6, R() * 6)), new THREE.Vector3(k, k * rr(.4, .8), k)); rocks.setMatrixAt(i, M); } this.group.add(rocks);
    for (let k = 0; k < n; k++) { // floating picture with a burning edge
      const s = k % 2 ? 1 : -1, h = new THREE.Group(), y = 2.35 + (k % 3) * .18, z = 8.5 + k * step; this.add(h, s * 2.75, y, z, Math.PI + s * .5); this.art(k, h, .06); const e = this.frame(k, h, .03, .07, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.1, 1.05, .32) }), .02, '#120804'); h.updateMatrixWorld(true); this.station(k, h);
      this.tick.push(t => { h.position.y = y + Math.sin(t * .6 + k * 1.9) * .09; h.rotation.z = Math.sin(t * .43 + k) * .012; }); this.halo(h, this.sizes[k][0] * 2.5, this.sizes[k][1] * 2.3, '#ff9b3a', .3);
      const arch = new THREE.Mesh(extrude((() => { const o = archShape(4.4, 7.4), i = archShape(3.9, 7.15); o.holes.push(i); return o; })(), .3, 0, 24), stone); this.add(arch, -s * 7.5, 0, z + 2, Math.PI - s * .4); }
    this.motes('#ffb95e', 700, 24, 12, this.L + 10, 0);
  }
  // --- III. illustrations: printed sheets drying on strings
  illustrations() {
    const n = this.n, step = 3.7, L = Math.max(15, 8 + n * step + 3), W = 10.5, H = 6.8; this.L = L; this.env = { fog: '#2e140b', dens: .016, hx: 4.6, hy: 5.8, hz: 9, amb: 1.1, light: .8, exp: 1, lamp: '#ffb775' };
    const paper = (w, h) => canvasTex(1024, Math.round(1024 * h / w), (x, A, B) => { const s = 1024 / w * 1.05; x.globalAlpha = .5; for (let j = 0; j * s * .87 < B + s; j++) for (let i = -1; i * s < A + s; i++) leafDraw(x, (i + (j % 2) / 2) * s, j * s * .87, s / 230, j % 2 ? 3.14 : 0, 'rgba(217,152,58,.34)', '#c98a3a'); });
    this.box(L, W, H, { color: '#5e2d18', amb: .3, lamp: '#ffc793', gain: .95, wall: { mapAmt: .6 }, ceil: { color: '#2a0f07', amb: .4 }, floor: { color: '#5a2c14', kind: 'wood', amb: .34, gain: .8 }, sideMap: paper(L, H), endMap: paper(W, H) });
    const rope = new THREE.MeshStandardMaterial({ color: '#c79a5c', roughness: 1 }), peg = new THREE.MeshStandardMaterial({ color: '#e2bd80', roughness: .7 });
    for (let k = 0; k < n; k++) {
      const s = k % 2 ? 1 : -1, [w, h] = this.sizes[k], z = 6.8 + k * step, y = 2.5, g = new THREE.Group(); this.add(g, s * 2.35, y, z, Math.PI + s * .42);
      const uP = { ...U, map: { value: null }, uOn: { value: 0 }, uPh: { value: k * 2.1 }, uHv: { value: 0 }, uSz: { value: new THREE.Vector2(w, h) } };
      const mt = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: uP, vertexShader: 'uniform float uTime,uPh,uHv,uGust;uniform vec2 uSz;varying vec2 u;varying float s;void main(){u=uv;vec3 p=position;float k=pow(1.-uv.y,1.4);float a=uTime*1.1+uPh;float am=.05+uHv*.1;p.z+=k*(sin(a+uv.x*2.6)*am+sin(a*2.3+uv.x*6.)*am*.35)+k*k*.14*(1.-pow(abs(uv.x-.5)*2.,2.));s=cos(a+uv.x*2.6)*k*(.35+uHv);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'uniform sampler2D map;uniform float uOn;uniform vec2 uSz;varying vec2 u;varying float s;void main(){vec2 b=vec2(.045)/uSz;vec2 q=(u-b)/(1.-2.*b);vec3 pa=vec3(.86,.74,.52);vec3 c=pa;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)c=mix(vec3(.16,.08,.04),texture2D(map,gl_FrontFacing?q:vec2(1.-q.x,q.y)).rgb,uOn);if(!gl_FrontFacing)c=mix(c,pa,.86)*.55;gl_FragColor=vec4(c*(1.+s*.13),1.);}' });
      this.art(k, g, .02, mt); for (const a of [-.36, .36]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.05, .2, .06), peg); p.position.set(a * w, h / 2 + .02, .03); g.add(p); }
      const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-W * .75, h / 2 + .75, 0), new THREE.Vector3(0, h / 2 - .55, 0), new THREE.Vector3(W * .75, h / 2 + .75, 0)); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 30, .014, 5), rope)); g.updateMatrixWorld(true); this.station(k, g); this.tick.push(t => { uP.uHv.value = this.works[k].hover; });
      this.pool(k * 2, s * 4.6, 2.7, z + 1.6, 2.9); this.pool(k * 2 + 1, s * 2, 0, z, 2.2); if (k % 2 === 0) { const b = new THREE.Mesh(new THREE.SphereGeometry(.11, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 1) })); this.add(b, -s * 1.9, 4.9, z + 1.5); const cd = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, H - 4.9), rope); this.add(cd, -s * 1.9, (H + 4.9) / 2, z + 1.5); this.halo(b, 2.6, 2.6, '#ff9040', .5, true); }
    }
    this.pool(n * 2, 0, 3, L, 3.4); this.motes('#ffb070', 260, W, H, L, 0);
  }
  // --- IV. schools: a painter's atelier with tall windows
  schools() {
    const n = this.n, step = 3.6, L = Math.max(16, 8 + n * step + 3), W = 12.5, H = 7.6; this.L = L; this.env = { fog: '#7d5a3c', dens: .013, hx: 5.4, hy: 6.4, hz: 10, amb: 1.3, light: .9, exp: 1, lamp: '#ffdfa4' };
    this.box(L, W, H, { color: '#a07a58', amb: .4, lamp: '#ffe0bb', gain: .6, ceil: { color: '#4f3322', amb: .5 }, floor: { color: '#6e4522', kind: 'wood', amb: .42, gain: .7 } });
    const win = new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float uTime;${NOISE}void main(){vec2 p=u;float b=step(.045,abs(fract(p.x*1.6/ .8)-.5)*.8+.0)*step(.02,abs(fract(p.y/1.05)-.5)*1.05);vec3 c=mix(vec3(2.1,1.2,.45),vec3(2.6,2.,1.1),smoothstep(0.,5.,p.y));c*=.75+.5*fbm(p*1.6+uTime*.05);gl_FragColor=vec4(c*mix(.05,1.,b),1.);}` });
    const beam = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float uTime;${NOISE}void main(){float s=.5+.5*vn(vec2(u.x*7.,uTime*.1));gl_FragColor=vec4(vec3(1.,.66,.28)*s*smoothstep(0.,.25,u.x)*smoothstep(1.,.75,u.x)*pow(u.y,1.3)*.17,1.);}` });
    const wd = new THREE.MeshStandardMaterial({ color: '#7a4b26', roughness: .75, bumpMap: wood(), bumpScale: 1 }), gd = this.gold, m2 = Math.floor((L - 3) / 4.2);
    for (let i = 0; i < m2; i++) for (const s of [1, -1]) { const z = 3.4 + i * 4.2, a = new THREE.Mesh(new THREE.ShapeGeometry(archShape(1.9, 4.9), 24), win); this.add(a, s * (W / 2 - .02), 1.5, z, -s * Math.PI / 2); const o = archShape(2.3, 5.1); o.holes.push(archShape(1.9, 4.9)); this.add(new THREE.Mesh(extrude(o, .12, 0, 24), wd), s * (W / 2 - .0), 1.5, z, -s * Math.PI / 2);
      if (s > 0) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 6.2, -.9, 0, 6.2, .9, -9, 0, -.4, -9, 0, 1.7], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2)); g.setIndex([0, 1, 2, 2, 1, 3]); this.add(new THREE.Mesh(g, beam), W / 2 - .1, 0, z); this.pool(MAXP - 1 - i, W / 2 - 5.4, 0, z + .5, 1.8); } }
    for (let k = 0; k < n; k++) {
      const s = k % 2 ? 1 : -1, [w, h] = this.sizes[k], z = 6.6 + k * step, e = new THREE.Group(), y = 1.05 + h / 2; this.add(e, s * 2.5, 0, z, Math.PI + s * .46);
      const g = new THREE.Group(); g.position.set(0, y, 0); g.rotation.x = -.07; e.add(g); this.art(k, g, .06); this.frame(k, g, .15, .1, gd, .01); const f2 = this.frame(k, g, .04, .14, new THREE.MeshStandardMaterial({ color: '#2a1509', roughness: .6 }), .05);
      const leg = (x0, y0, z0, x1, y1, z1, t = .07) => { const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1), m = new THREE.Mesh(new THREE.BoxGeometry(t, a.distanceTo(b), t), wd); m.position.copy(a).lerp(b, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize()); e.add(m); }; const T = y + h / 2 + .55; leg(-.75, 0, .2, -.12, T, -.18); leg(.75, 0, .2, .12, T, -.18); leg(0, 0, -1.1, 0, T - .1, -.24); leg(-w * .42, .84, .12, w * .42, .84, .12, .1); leg(-.5, .5, .1, .5, .5, .1, .05);
      e.updateMatrixWorld(true); this.station(k, g); this.pool(k * 2, s * 2.6, 0, z, 2.3); this.pool(k * 2 + 1, s * W / 2, 2.6, z, 2.4);
    }
    this.motes('#ffd48a', 300, W, H, L, 0);
  }
  halo(p, w, h, c, a, bill) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(c) }, a: { value: a } }, vertexShader: bill ? 'varying vec2 u;void main(){u=uv*2.-1.;vec4 v=modelViewMatrix*vec4(0,0,0,1.);v.xy+=position.xy;gl_Position=projectionMatrix*v;}' : 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;uniform float a;void main(){float d=length(u);gl_FragColor=vec4(c*a*pow(max(0.,1.-d),2.2),1.);}' })); m.position.z = -.12; p.add(m); return m; }
  motes(c, n, W, H, L, dark) {
    const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = rr(-W / 2, W / 2); p[i * 3 + 1] = R() * H; p[i * 3 + 2] = rr(1, L); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: dark ? THREE.NormalBlending : THREE.AdditiveBlending, uniforms: { ...U, c: { value: new THREE.Color(c) }, H: { value: H } }, vertexShader: 'uniform float uTime,H;varying float a;void main(){vec3 p=position;p.y=mod(p.y+uTime*.1+sin(uTime*.3+p.z)*.3,H);p.x+=sin(uTime*.21+p.y*2.)*.4;vec4 v=modelViewMatrix*vec4(p,1.);a=.35+.65*sin(uTime+position.x*20.)*.5+.3;gl_PointSize=clamp(24./-v.z,1.,8.);gl_Position=projectionMatrix*v;}', fragmentShader: `uniform vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c,smoothstep(.5,0.,d)*a*${dark ? '.55' : '.8'});}` })); m.frustumCulled = false; this.group.add(m);
  }
  load(loader) { // fetch pictures once, on first approach
    if (this.loaded) return; this.loaded = true;
    this.works.forEach((w, k) => loader.load(this.data.works[k].src, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (w.custom) { w.m.material.uniforms.map.value = t; w.m.material.uniforms.uOn.value = 1; } else { w.m.material.map = t; w.m.material.color.set('#fff'); w.m.material.needsUpdate = true; } }));
  }
  update(t, dt, hov) { for (const f of this.tick) f(t); this.works.forEach((w, k) => { w.hover += ((hov === k ? 1 : 0) - w.hover) * (1 - Math.exp(-dt * 6)); if (!w.custom && w.m.material.map) w.m.material.color.setScalar(1 + w.hover * .12); }); }
  dispose() { this.group.parent?.remove(this.group); disposeTree(this.group); }
}
