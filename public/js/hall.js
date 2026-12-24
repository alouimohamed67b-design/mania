// The rotunda: twelve walls under a broken dome, four doors, a sunset window and the artist's oculus.
import * as THREE from 'three';
import { U, NOISE, FOG, stucco, wood, textPlane, archShape, extrude, canvasTex, rr, R, srand, isAr, lerp } from './kit.js';
import { outline, veins, sideVeins, blade, STROKES } from './leafshape.js';
import { buildTree } from './tree.js';
import { mirrorFloor } from './mirror.js';
import { leafGeometry, leafMaterial, setLeaf } from './leaves.js';

export const RAD = 15, H = 11, HALF = Math.PI / 12, FACE = 2 * RAD * Math.tan(HALF);
export const SLOT = [240, 300, 360, 420].map(d => d * Math.PI / 180), ARTIST = 480 * Math.PI / 180;
const DOORS = [ // wood, trim, light that spills out
  { wood: '#15100d', trim: '#c9b48c', glow: '#ffe9c4' }, { wood: '#0d0a0a', trim: '#e0a63c', glow: '#ffb347' },
  { wood: '#5a1f0e', trim: '#d9983a', glow: '#ff9a52' }, { wood: '#6a4322', trim: '#f0cd80', glow: '#ffd894' } ];

function halfLeaf(scale) { // right half of the MANIA leaf, cut along the central vein
  const o = outline(), n = o.length / 2, s = new THREE.Shape(); s.moveTo(0, 100 * scale);
  for (const [, a, b, c] of o.slice(0, Math.ceil(n))) s.bezierCurveTo(Math.max(0, a[0]) * scale, a[1] * scale, Math.max(0, b[0]) * scale, b[1] * scale, Math.max(0, c[0]) * scale, c[1] * scale);
  s.lineTo(0, 0); s.closePath(); return s;
}
const bladeShape = (p, a, b, k) => { const s = new THREE.Shape(); blade(p, a, b).forEach(([x, y], i) => i ? s.lineTo(x * k, y * k) : s.moveTo(x * k, y * k)); s.closePath(); return s; };

function doorLeaf(side, st, gold) { // side: +1 hinge at +x. Local origin is the hinge.
  const g = new THREE.Group(), w = 1.8, h = 6.4, s = new THREE.Shape();
  const X = x => side * (w - x); // x measured from the meeting line
  const pts = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; pts.push([Math.sin(a) * w, h - w + Math.cos(a) * w]); }
  s.moveTo(-X(0), 0); pts.forEach(([x, y]) => s.lineTo(-X(x), y)); s.lineTo(-X(w), 0); s.closePath();
  const wd = new THREE.MeshStandardMaterial({ color: st.wood, roughness: .62, metalness: .05, bumpMap: wood(), bumpScale: .5 });
  const panel = new THREE.Mesh(extrude(s, .14, .015, 6), wd); panel.position.z = 0; g.add(panel);
  const trim = new THREE.MeshStandardMaterial({ color: st.trim, metalness: 1, roughness: .34 });
  const box = (x0, x1, y0, y1) => { for (const [a, b, c, d] of [[x0, x1, y0, y0 + .035], [x0, x1, y1 - .035, y1], [x0, x0 + .035, y0, y1], [x1 - .035, x1, y0, y1]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(b - a, d - c, .04), trim); m.position.set(-X((a + b) / 2), (c + d) / 2, -.02); g.add(m); } };
  box(.16, 1.62, .25, 1.55); box(.16, 1.62, 1.75, 2.05); box(.3, 1.48, .42, 1.38);
  for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), trim); b.position.set(-X(.3 + i * .295), 1.9, -.03); g.add(b); }
  const arc = new THREE.Shape(), r0 = 1.62, r1 = 1.57; arc.moveTo(0, 0); // inner arch line
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: 16 }, (_, i) => { const a = i / 15 * Math.PI / 2; return new THREE.Vector3(-X(Math.sin(a) * 1.6), h - w + Math.cos(a) * 1.6, -.02); }).concat([new THREE.Vector3(-X(1.6), 3.4, -.02), new THREE.Vector3(-X(1.6), 2.25, -.02)]));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, .022, 6), trim));
  const k = .0158, em = new THREE.Group(), body = new THREE.Mesh(extrude(halfLeaf(k), .05, .012, 5), gold);
  const vm = new THREE.MeshStandardMaterial({ color: '#2a1208', roughness: .8 });
  em.add(body); [[veins[1], 2.4, .4], [veins[3], 2.4, .4], ...sideVeins.map(v => [v, 1.2, .25])].forEach(([v, a, b]) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(bladeShape(v, a, b, k)), vm); m.position.z = .066; em.add(m); });
  em.scale.set(side, 1, -1); em.position.set(-X(0), 2.95, -.02); em.traverse(m => { if (m.isMesh) m.material.side = THREE.DoubleSide; }); g.add(em);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.13, .02, 10, 28), trim); ring.position.set(-X(.18), 2.62, -.06); g.add(ring);
  g.traverse(m => { if (m.isMesh) m.castShadow = false; }); return g;
}

export class Hall {
  constructor(q) {
    this.emblem = new THREE.MeshStandardMaterial({ color: '#d08f2c', metalness: 1, roughness: .5, emissive: '#7a430f', emissiveIntensity: .3 });
    const G = this.group = new THREE.Group(); this.doors = []; this.hits = [];
    const gold = this.gold = new THREE.MeshStandardMaterial({ color: '#d79b3c', metalness: 1, roughness: .3 });
    const wall = new THREE.MeshStandardMaterial({ color: '#5c4433', roughness: .94, bumpMap: stucco(), bumpScale: 3.5 }); const st = stucco(); st.repeat.set(.22, .22);
    const dark = new THREE.MeshStandardMaterial({ color: '#1f130d', roughness: .8, bumpMap: st, bumpScale: 2 });
    // walls
    for (let i = 0; i < 12; i++) {
      const th = i * Math.PI / 6, s = new THREE.Shape(); s.moveTo(-FACE / 2 - .1, 0); s.lineTo(FACE / 2 + .1, 0); s.lineTo(FACE / 2 + .1, H); s.lineTo(-FACE / 2 - .1, H); s.closePath();
      const door = i % 2 === 0 && i !== 6 && i !== 4; let hole;
      if (door) hole = archShape(3.6, 6.4); else if (i === 6) hole = archShape(5, 9.4); else if (i === 4) { hole = new THREE.Path(); hole.absarc(0, 4.7, 2.75, 0, Math.PI * 2, true); }
      if (hole) s.holes.push(hole);
      const m = new THREE.Mesh(extrude(s, .7, 0, 32), wall), g = new THREE.Group(); g.rotation.y = th; m.position.z = RAD; m.receiveShadow = true; g.add(m); G.add(g);
      if (door || i === 6) { const w = door ? 3.6 : 5, h = door ? 6.4 : 9.4; for (const [a, d, mt] of [[.16, .16, gold], [.42, .1, dark], [.5, .14, gold]]) { const o = archShape(w + a * 2, h + a), hh = archShape(w + (a - (mt === dark ? .28 : .07)) * 2, h + a - (mt === dark ? .28 : .07)); o.holes.push(hh); const f = new THREE.Mesh(extrude(o, d, 0, 32), mt); f.position.z = RAD - d; g.add(f); } }
      if (i % 2) this.niche(g, gold, dark);
    }
    // columns
    const pr = []; for (let i = 0; i <= 26; i++) { const t = i / 26, y = t * (H - .6); pr.push(new THREE.Vector2(i < 1 ? .62 : i < 2 ? .6 : i < 3 ? .48 : i > 25 ? .66 : i > 24 ? .55 : i > 23 ? .44 : .44 - t * .06, y)); }
    const cg = new THREE.LatheGeometry(pr, 40), P = cg.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > 1.1 && y < H - 1.6) { const a = Math.atan2(P.getZ(i), P.getX(i)), k = 1 - .05 * Math.abs(Math.sin(a * 10)); P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); } } cg.computeVertexNormals();
    const col = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ color: '#a88d6c', roughness: .72, bumpMap: st, bumpScale: 1.6 }), 12), rg = new THREE.InstancedMesh(new THREE.TorusGeometry(.5, .05, 8, 32).rotateX(Math.PI / 2), gold, 24), M = new THREE.Matrix4();
    for (let i = 0; i < 12; i++) { const a = (i + .5) * Math.PI / 6, r = RAD / Math.cos(HALF) - .35, x = Math.sin(a) * r, z = Math.cos(a) * r; col.setMatrixAt(i, M.makeTranslation(x, 0, z)); rg.setMatrixAt(i * 2, M.makeTranslation(x, .92, z)); rg.setMatrixAt(i * 2 + 1, M.makeTranslation(x, H - 1.5, z)); } col.castShadow = true; G.add(col, rg);
    // entablature + dome (12-sided lathe)
    const lathe = (pts, mt, seg = 12, off = Math.PI / 12) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg), mt); m.rotation.y = off; G.add(m); return m; }, cR = RAD / Math.cos(HALF);
    const dm = m => { m = m.clone(); m.side = THREE.DoubleSide; m.flatShading = true; return m; };
    lathe([[cR - .1, H - .9], [cR - .7, H - .75], [cR - .7, H - .3], [cR - 1.05, H - .15], [cR - 1.05, H + .1]], dm(dark)); lathe([[cR - .72, H - .55], [cR - .78, H - .5], [cR - .72, H - .45]], dm(gold)); lathe([[cR - 1.06, H + .02], [cR - 1.14, H + .07], [cR - 1.06, H + .12]], dm(gold));
    const coffer = canvasTex(512, 512, (x, w) => { x.fillStyle = '#3a2214'; x.fillRect(0, 0, w, w); for (const [a, c] of [[34, '#c98f38'], [42, '#1c0e07'], [86, '#8a5a26'], [92, '#140a05'], [146, '#5a3216'], [150, '#0e0703']]) { x.fillStyle = c; x.fillRect(a, a, w - 2 * a, w - 2 * a); } x.translate(256, 300); x.scale(1, -1); x.fillStyle = '#c98f38'; const o = outline(); x.beginPath(); x.moveTo(...o[0][0]); for (const [, a, b, c] of o) x.bezierCurveTo(...a, ...b, ...c); x.fill(); });
    coffer.wrapS = coffer.wrapT = THREE.RepeatWrapping; coffer.repeat.set(24, 5); const dome = []; for (let i = 0; i <= 14; i++) { const a = Math.acos((3.7) / (cR - 1)) * i / 14; dome.push([Math.cos(a) * (cR - 1), H + .1 + Math.sin(a) * 9.6]); }
    lathe(dome, new THREE.MeshStandardMaterial({ map: coffer, roughness: .75, side: THREE.DoubleSide, emissive: '#fff', emissiveMap: coffer, emissiveIntensity: .1 }), 48, 0); const top = dome.at(-1);
    lathe([[top[0], top[1]], [top[0] - .12, top[1] - .16], [top[0] - .24, top[1]], [top[0] - .12, top[1] + .9]], dm(gold), 48, 0);
    // sky seen through the oculus
    const sky = this.sky = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float uTime;${NOISE}void main(){float n=fbm(u*5.+uTime*.02);gl_FragColor=vec4(mix(vec3(2.4,1.35,.5),vec3(3.6,2.7,1.6),n),1.);}` })); sky.rotation.x = Math.PI / 2; sky.position.y = top[1] + 2.4; G.add(sky);
    this.window(G); this.shafts(G, top[1]);
    // floor + planter + tree
    const fl = this.floor = mirrorFloor(new THREE.CircleGeometry(cR + .3, 48), { res: q.mirror, strength: q.mirror ? 1 : 0 }); fl.rotation.x = -Math.PI / 2; G.add(fl);
    this.tree = buildTree(q.crown, q.calm ? .15 : 1); G.add(this.tree);
    const pl = new THREE.Mesh(new THREE.LatheGeometry([[0, .06], [1.9, .1], [2.5, .12], [2.5, .34], [2.55, .4], [2.95, .4], [3, .34], [2.94, .05], [3.1, 0]].map(p => new THREE.Vector2(...p)), 64), new THREE.MeshStandardMaterial({ color: '#4a3020', roughness: .8, bumpMap: st, bumpScale: 2 })); pl.receiveShadow = true; G.add(pl); const pr2 = new THREE.Mesh(new THREE.TorusGeometry(2.99, .035, 8, 96), gold); pr2.rotation.x = Math.PI / 2; pr2.position.y = .37; G.add(pr2);
    this.letters(G); for (let i = 0; i < 4; i++) this.door(i); this.oculus(G);
  }
  niche(g, gold, dark) {
    const o = archShape(4.2, 7.6), i = archShape(4.05, 7.525); o.holes.push(i); const f = new THREE.Mesh(extrude(o, .08, 0, 32), gold); f.position.set(0, .8, RAD - .08); g.add(f);
    const p = new THREE.Mesh(new THREE.ShapeGeometry(archShape(4.05, 7.5), 32), dark); p.position.set(0, .8, RAD - .02); p.rotation.y = Math.PI; g.add(p);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.13, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.7, 1.4) })); lamp.position.set(0, 4.35, RAD - .5); g.add(lamp); const arm = new THREE.Mesh(new THREE.TorusGeometry(.3, .025, 8, 24, Math.PI), gold); arm.rotation.set(0, Math.PI / 2, Math.PI); arm.position.set(0, 4.22, RAD - .25); g.add(arm);
    const cup = new THREE.Mesh(new THREE.ConeGeometry(.17, .22, 20, 1, true), gold); cup.rotation.x = Math.PI; cup.position.set(0, 4.2, RAD - .5); g.add(cup);
    const h = new THREE.Mesh(new THREE.PlaneGeometry(6, 8), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float uTime;void main(){vec2 p=(u-vec2(.5,.52))*vec2(1.,1.3);float d=length(p);float a=.022/(d*d*9.+.05)*smoothstep(.5,.12,d);gl_FragColor=vec4(vec3(1.,.62,.3)*a*(1.+.05*sin(uTime*7.)),1.);}' })); h.position.set(0, 4.2, RAD - .06); h.rotation.y = Math.PI; g.add(h);
  }
  window(G) { // slot 180: a tall window full of evening sun
    const m = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 9.6), new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float uTime;${NOISE}void main(){vec2 p=u*vec2(5.2,9.6);vec3 c=mix(vec3(2.1,1.15,.42),vec3(1.25,.72,.34),smoothstep(.2,1.,u.y));float s=length(p-vec2(2.6,3.4));c+=vec3(3.4,2.2,.9)*exp(-s*s*.5)+vec3(1.2,.5,.12)*exp(-s*.5);
float hill=2.1+.7*fbm(vec2(p.x*.7,3.));float hill2=1.4+.6*fbm(vec2(p.x*1.1+4.,8.));c=mix(c,vec3(.95,.34,.08),smoothstep(.03,-.03,p.y-hill));c=mix(c,vec3(.32,.1,.03),smoothstep(.03,-.03,p.y-hill2));
c+=smoothstep(.55,.8,fbm(p*vec2(.5,1.2)+uTime*.03))*vec3(.8,.4,.12);gl_FragColor=vec4(c*.82,1.);}` })); m.position.set(0, 4.7, -RAD - .66); G.add(m);
    const bar = new THREE.MeshStandardMaterial({ color: '#120a06', roughness: .6 }), add = (w, h, x, y) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, .1), bar); b.position.set(x, y, -RAD - .3); G.add(b); };
    for (const x of [-1.25, 0, 1.25]) add(x ? .07 : .12, 9.2, x, 4.6); for (let y = 1.3; y < 9; y += 1.3) add(5, .06, 0, y);
    const pts = blade(veins[1], 1, 1); for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 6.2 + i * .5, 0), new THREE.Vector3(s * 1, 7.2 + i * .5, 0), new THREE.Vector3(s * (2.4 - i * .5), 7.6 + i * .6, 0)); const t = new THREE.Mesh(new THREE.TubeGeometry(c, 16, .035, 6), bar); t.position.z = -RAD - .3; G.add(t); }
  }
  shafts(G, top) {
    const vs = 'varying vec2 u;varying vec3 vW,vN;void main(){u=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}';
    const o = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: U, vertexShader: vs };
    const c = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5.2, top, 48, 1, true), new THREE.ShaderMaterial({ ...o, fragmentShader: `varying vec2 u;varying vec3 vW,vN;uniform float uTime;${NOISE}void main(){float a=u.x*6.2832;float s=vn(vec2(sin(a)*3.+uTime*.05,cos(a)*3.))*vn(vec2(sin(a)*8.-uTime*.07,cos(a)*8.+4.));vec3 V=normalize(cameraPosition-vW);float e=pow(abs(dot(V,normalize(vN))),1.6);float f=smoothstep(0.,.35,u.y)*smoothstep(1.,.8,u.y);gl_FragColor=vec4(vec3(1.,.62,.26)*s*e*f*.42,1.);}` })); c.position.set(.6, top / 2, .2); c.rotation.z = .05; G.add(c);
    const pm = new THREE.ShaderMaterial({ ...o, fragmentShader: `varying vec2 u;varying vec3 vW,vN;uniform float uTime;${NOISE}void main(){float s=.35+.65*vn(vec2(u.x*9.,uTime*.08));float f=smoothstep(0.,.5,u.y)*smoothstep(0.,.18,u.x)*smoothstep(1.,.82,u.x);vec3 V=normalize(cameraPosition-vW);float e=smoothstep(.02,.4,abs(dot(V,normalize(vN))));gl_FragColor=vec4(vec3(1.,.6,.28)*s*f*e*.17*u.y,1.);}` });
    for (const x of [-1.6, -.5, .6, 1.7]) { const g = new THREE.BufferGeometry(), z0 = -RAD, z1 = -2.5; g.setAttribute('position', new THREE.Float32BufferAttribute([x, 9, z0, x, 2.2, z0, x * 1.8, 2.8, z1, x * 1.8, -2.4, z1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([1, 1, 0, 1, 1, 0, 0, 0], 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); G.add(new THREE.Mesh(g, pm)); }
    const n = 420, p = new Float32Array(n * 3); srand(3); for (let i = 0; i < n; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * 12; p[i * 3] = Math.sin(a) * r; p[i * 3 + 1] = R() * 14; p[i * 3 + 2] = Math.cos(a) * r; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.dust = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: 'uniform float uTime;varying float a;void main(){vec3 p=position;p.y=mod(p.y-uTime*.12+sin(uTime*.2+p.x)*.4,14.);p.x+=sin(uTime*.17+p.y)*.6;vec4 v=modelViewMatrix*vec4(p,1.);a=(.5+.5*sin(uTime*1.4+position.x*9.))*exp(-dot(p.xz,p.xz)*.012);gl_PointSize=min(26./-v.z,9.);gl_Position=projectionMatrix*v;}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.4,.8,.32)*smoothstep(.5,0.,d)*a,1.);}' })); this.dust.frustumCulled = false; G.add(this.dust);
  }
  letters(G) { // M A N I A, every stroke a leaf blade
    const L = this.mania = new THREE.Group(), mt = this.gold.clone(); mt.color.set('#e2a34f'); mt.roughness = .32;
    const HT = 2.7;
    for (const [a, b, c, d, w] of STROKES) {
      const p = [a, b * HT], q = [c, d * HT], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy), nx = -dy / l * w / 2, ny = dx / l * w / 2, s = new THREE.Shape(), at = (t, k) => [p[0] + dx * t + nx * k, p[1] + dy * t + ny * k];
      s.moveTo(...p); s.bezierCurveTo(...at(.1, 1.05), ...at(.35, 1.25), ...at(.55, 1)); s.bezierCurveTo(...at(.75, .78), ...at(.92, .4), ...q); s.bezierCurveTo(...at(.92, -.4), ...at(.75, -.78), ...at(.55, -1)); s.bezierCurveTo(...at(.35, -1.25), ...at(.1, -1.05), ...p);
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .2, bevelEnabled: true, bevelSize: .035, bevelThickness: .09, bevelSegments: 3, curveSegments: 14 }), mt); m.castShadow = true; m.userData.y = Math.random(); L.add(m);
    }
    L.children.forEach(m => { m.position.x = -5.02; }); L.position.set(0, .12, 4.9); G.add(L);
  }
  door(i) {
    const th = SLOT[i], st = DOORS[i], g = new THREE.Group(); g.rotation.y = th; const f = new THREE.Group(); f.position.z = RAD + .3; g.add(f);
    const a = doorLeaf(-1, st, this.emblem), b = doorLeaf(1, st, this.emblem); a.position.x = -1.8; b.position.x = 1.8; f.add(a, b);
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 6.8), new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })); hit.position.set(0, 3.4, RAD - .1); hit.userData.door = i; g.add(hit); this.hits.push(hit);
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uO: { value: 0 }, uC: { value: new THREE.Color(st.glow) } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float uO;uniform vec3 uC;void main(){float y=1.-u.y;float w=mix(.03,.2,uO)*(1.+y*2.2);float a=smoothstep(w,w*.35,abs(u.x-.5))*pow(1.-y,1.6)*min(uO*5.,1.);gl_FragColor=vec4(uC*a*1.5,1.);}' })); spill.rotation.set(-Math.PI / 2, 0, Math.PI); spill.rotation.order = 'YXZ'; spill.rotation.set(-Math.PI / 2, Math.PI, 0); spill.position.set(0, .03, RAD - 4.4); g.add(spill);
    this.group.add(g); this.doors.push({ g, a, b, spill, open: 0, want: 0, title: null, sub: null });
  }
  setTitles(rooms) {
    const NUM = ['I', 'II', 'III', 'IV'];
    rooms.slice(0, 4).forEach((r, i) => { const d = this.doors[i]; if (d.title) { d.g.remove(d.title); d.title.traverse(m => { m.geometry?.dispose(); m.material?.map?.dispose(); m.material?.dispose(); }); }
      const t = d.title = new THREE.Group(), long = r.title.length > 22, a = textPlane(r.title, long ? .86 : 1.1, { maxW: 7, lines: long ? 2 : 1 }); a.position.y = long ? 8.3 : 8.1; t.add(a);
      if (r.subtitle) { const b = textPlane(r.subtitle, .5, { color: '#d9b98a', glow: '#3a1a0a', maxW: 6 }); b.position.y = 7.2; t.add(b); }
      const n = textPlane(NUM[i], .5, { color: '#1c0e07', glow: '#1c0e07' }), pl = new THREE.Mesh(new THREE.CircleGeometry(.3, 4), this.gold); pl.scale.set(1, 1.25, 1); n.position.set(0, 6.72, .03); pl.position.set(0, 6.72, .02); t.add(pl, n);
      t.rotation.y = Math.PI; t.position.z = RAD - .22; d.g.add(t); });
  }
  oculus(G) { // the artist's portrait inside a ring of leaves
    const g = this.ocu = new THREE.Group(); g.rotation.y = ARTIST; const f = this.ocuF = new THREE.Group(); f.position.set(0, 4.7, RAD); f.rotation.y = Math.PI; g.add(f);
    for (const [r, t, z] of [[2.78, .075, .06], [3.02, .03, .05], [3.42, .05, .05]]) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 12, 128), this.gold); m.position.z = z; f.add(m); }
    const n = 150, lg = leafGeometry(n, 3); srand(8); const cells = [0, 1, 3, 5, 0, 1, 6, 2]; for (let i = 0; i < n; i++) { const a = i / n * 6.2832 * 1 + rr(-.03, .03), r = 3.2 + rr(-.17, .2); setLeaf(lg, i, Math.cos(a) * r, Math.sin(a) * r, rr(.08, .34), rr(.5, .95), rr(-.5, .5), rr(-.5, .5), a - .35 + rr(-.35, .35) + (i % 2 ? .5 : -1.2), cells[i % 8], R()); }
    this.wreath = new THREE.Mesh(lg, leafMaterial({ sway: .5, light: 1.5 })); this.wreath.frustumCulled = false; f.add(this.wreath);
    const back = new THREE.Mesh(new THREE.CircleGeometry(3.6, 64), new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float uTime;${NOISE}void main(){float d=length(u-vec2(.25,.2));vec3 c=mix(vec3(.95,.44,.13),vec3(.09,.03,.012),smoothstep(0.,1.05,d));for(int i=0;i<16;i++){float f=float(i);vec2 p=vec2(h21(vec2(f,1.)),h21(vec2(f,7.)))*2.2-1.1;p.y=mod(p.y+1.1-uTime*.02*(1.+h21(vec2(f,3.))),2.2)-1.1;float r=.07+.13*h21(vec2(f,5.));float q=length(u-p);c+=vec3(.95,.5,.14)*(.1+.18*smoothstep(r*.7,r,q))*smoothstep(r,r*.92,q)*h21(vec2(f,9.));}gl_FragColor=vec4(c,1.);}` })); back.position.z = -.95; f.add(back);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(2.76, 2.76, .95, 64, 1, true), new THREE.MeshStandardMaterial({ color: '#7a4a20', side: THREE.BackSide, roughness: .6, metalness: .4 })); tube.rotation.x = Math.PI / 2; tube.position.z = -.48; f.add(tube);
    const halo = leafGeometry(46, 3); srand(21); for (let i = 0; i < 46; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * 2.5; setLeaf(halo, i, Math.cos(a) * r, Math.sin(a) * r, rr(-.8, -.4), rr(.35, .75), rr(-.7, .7), rr(-.7, .7), R() * 6.28, cells[i % 8], R()); } this.halo = new THREE.Mesh(halo, leafMaterial({ sway: 1, light: 1.2 })); this.halo.frustumCulled = false; f.add(this.halo);
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: true, alphaTest: .02 })); this.face.renderOrder = 1; f.add(this.face); G.add(g);
    const hit = new THREE.Mesh(new THREE.CircleGeometry(3, 24), new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })); hit.userData.artist = 1; f.add(hit); this.hits.push(hit);
  }
  setArtist(a, loader) {
    const cut = !!a.cutout, m = this.face, D = 2.76 * 2 * (cut ? 696 / 690 : 1); m.scale.set(D, D, 1); m.position.z = cut ? .02 : -.05; this.halo.visible = cut;
    loader.load(a.cutout || a.portrait, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const im = t.image, r = im.width / im.height; if (!cut) { if (r > 1) { t.repeat.x = 1 / r; t.offset.x = (1 - 1 / r) / 2; } else { t.repeat.y = r; t.offset.y = (1 - r) * .75; } m.geometry.dispose(); m.geometry = new THREE.CircleGeometry(.5, 64); } else { m.geometry.dispose(); m.geometry = new THREE.PlaneGeometry(1, 1); } m.material.map?.dispose(); m.material.map = t; m.material.needsUpdate = true; });
  }
  update(dt, t, mx, my) {
    for (const d of this.doors) { d.open += (d.want - d.open) * (1 - Math.exp(-dt * (d.want > .5 ? 2.4 : 4))); if (Math.abs(d.want - d.open) < .0005) d.open = d.want; const a = d.open * 1.92; d.a.rotation.y = -a; d.b.rotation.y = a; d.spill.material.uniforms.uO.value = d.open; }
    this.wreath.rotation.z = t * .035; this.face.position.x = -mx * .05; this.face.position.y = -my * .035; this.halo.position.x = mx * .1; this.halo.position.y = my * .08;
  }
}
