// Shared 3D helpers: noise textures, text planes, GLSL chunks, shared uniforms.
import * as THREE from 'three';

export const U = { // uniforms shared by every custom shader
  uTime: { value: 0 }, uFogC: { value: new THREE.Color('#170d08') }, uFogD: { value: .018 },
  uRayO: { value: new THREE.Vector3() }, uRayD: { value: new THREE.Vector3(0, 0, -1) }, uGust: { value: 0 }, uAmb: { value: 1 }
};
export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.3;a*=.5;}return s;}`;
export const FOG = `uniform vec3 uFogC;uniform float uFogD;vec3 fogged(vec3 c,float d){float f=1.-exp(-uFogD*uFogD*d*d);return mix(c,uFogC,f);}`;

let s = 11; export const srand = n => { s = (n * 9301 + 49297) % 233280 || 1; };
export const R = () => (s = (s * 48271) % 2147483647) / 2147483647;
export const rr = (a, b) => a + (b - a) * R();
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => (t = clamp(t), t * t * t * (t * (6 * t - 15) + 10));
export const isAr = t => /[\u0600-\u06FF]/.test(t || '');

function noiseTex(w, h, fx, fy, oct, shape) {
  const tab = new Float32Array(65536); srand(fx * 31 + fy); for (let i = 0; i < 65536; i++) tab[i] = R();
  const d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0, a = .5, n = 0, px = fx, py = fy;
    for (let o = 0; o < oct; o++) {
      const X = x / w * px, Y = y / h * py, i = Math.floor(X), j = Math.floor(Y), f = X - i, g = Y - j, u = f * f * (3 - 2 * f), q = g * g * (3 - 2 * g);
      const T = (p, r) => tab[(((p % px) + o * 37) & 255) << 8 | (((r % py) + o * 91) & 255)];
      v += a * ((T(i, j) * (1 - u) + T(i + 1, j) * u) * (1 - q) + (T(i, j + 1) * (1 - u) + T(i + 1, j + 1) * u) * q); n += a; a *= .55; px *= 2; py *= 2;
    }
    v = shape ? shape(v / n, x / w, y / h) : v / n;
    const k = (y * w + x) * 4; d[k] = d[k + 1] = d[k + 2] = clamp(v) * 255; d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, w, h); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
let _st, _wd;
export const stucco = () => _st ||= noiseTex(512, 512, 6, 9, 6, v => Math.pow(clamp((v - .28) * 1.9), 1.15));
export const wood = () => _wd ||= noiseTex(256, 512, 14, 2, 5, (v, x) => clamp((v - .25) * 1.7) * (.75 + .25 * Math.sin(v * 60)));

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export const fontFor = (t, size, bold = 1) => isAr(t) ? `${bold ? 700 : 400} ${size * .86}px "Aref Ruqaa", serif` : `${bold ? 500 : 400} ${size}px "Grenze Gotisch", "Grenze", serif`;
export function textPlane(text, height, { color = '#f1cf85', maxW = 7, glow = '#d98a2e', lines = 1 } = {}) {
  const S = 150, probe = document.createElement('canvas').getContext('2d'); probe.font = fontFor(text, S);
  let rows = [text];
  if (lines > 1) { const w = text.split(' '); let best = 1e9; for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(' '), b = w.slice(i).join(' '), m = Math.max(probe.measureText(a).width, probe.measureText(b).width); if (m < best) { best = m; rows = [a, b]; } } }
  const tw = Math.max(...rows.map(r => probe.measureText(r).width)) + 90, ar = isAr(text), th = S * ((ar ? 2.5 : 1.55) + (rows.length - 1) * 1.22), k = Math.min(1, 2048 / tw);
  const tex = canvasTex(Math.ceil(tw * k), Math.ceil(th * k), (x, w, h) => {
    x.scale(k, k); x.font = fontFor(text, S); x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = isAr(text) ? 'rtl' : 'ltr';
    rows.forEach((r, i) => { const y = th / 2 + (i - (rows.length - 1) / 2) * S * 1.2; x.shadowColor = glow; x.shadowBlur = 22; x.fillStyle = color; x.fillText(r, tw / 2, y); x.shadowBlur = 0; x.fillText(r, tw / 2, y); });
  });
  let H = height * (ar ? 1.62 : 1) * (rows.length > 1 ? (ar ? 1.5 : 1.8) : 1), W = H * tw / th; if (W > maxW) { H *= maxW / W; W = maxW; }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  m.userData = { W, H }; return m;
}
export function archShape(w, h, x0 = 0) { // arch with its base centre at x0
  const r = w / 2, s = new THREE.Shape(); s.moveTo(x0 - r, 0); s.lineTo(x0 - r, h - r); s.absarc(x0, h - r, r, Math.PI, 0, true); s.lineTo(x0 + r, 0); s.closePath(); return s;
}
export const extrude = (shape, depth, bevel = 0, seg = 20) => new THREE.ExtrudeGeometry(shape, { depth, curveSegments: seg, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
export function disposeTree(o) { o.traverse(m => { m.geometry?.dispose?.(); for (const k of [].concat(m.material || [])) { for (const p of ['map', 'bumpMap']) if (k[p] && !k[p].userData.keep && p === 'map') k[p].dispose(); k.dispose(); } m.getRenderTarget?.().dispose?.(); }); }
