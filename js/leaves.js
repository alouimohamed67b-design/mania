// Autumn leaves: one shader for the tree's canopy and for the loose leaves, and the wind that moves them.
import * as THREE from 'three';
import { U, FOG, rr, R, clamp } from './kit.js';

export const leafTex = new THREE.TextureLoader().load('media/leaves.webp', t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.keep = 1; });
leafTex.colorSpace = THREE.SRGBColorSpace; leafTex.userData.keep = 1;

export function leafMaterial({ sway = 0, light = 1, depthTest = true } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uMap: { value: leafTex }, uSway: { value: sway }, uLight: { value: light }, uOcu: { value: new THREE.Vector3(1.5, 20, -1) } }, side: THREE.DoubleSide, depthTest,
    vertexShader: `attribute vec4 iPos,iQuat,iVar;uniform float uTime,uSway,uGust;uniform vec3 uRayO,uRayD;varying vec2 vUv;varying vec3 vN,vW;varying float vT,vD;
vec3 rot(vec4 q,vec3 p){return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);}
void main(){vec3 p=position;float cl=.35+iVar.w*.9;p.z+=cl*(p.x*p.x*1.3+(p.y-.1)*(p.y-.1)*.55)-abs(p.x)*.22;vec3 n=normalize(vec3(-cl*2.6*p.x+sign(p.x)*.22,-cl*1.1*(p.y-.1),1.));
vec4 q=iQuat;vec3 w=iPos.xyz;
if(uSway>0.){float a=uTime*(1.1+iVar.z)+iVar.z*40.;vec3 d=w-uRayO;float t=max(dot(d,uRayD),0.);float k=exp(-dot(d-uRayD*t,d-uRayD*t)*.35)*uGust;float s=(sin(a)*.22+sin(a*2.7+w.x)*.1)*(1.+k*5.)*uSway;
float c1=cos(s),s1=sin(s);p=vec3(p.x,c1*p.y-s1*p.z,s1*p.y+c1*p.z);n=vec3(n.x,c1*n.y-s1*n.z,s1*n.y+c1*n.z);w+=vec3(sin(uTime*.7+w.y*.6),cos(uTime*.9+w.x)*.5,cos(uTime*.6+w.z*.5))*.035*uSway*(1.+k*6.);}
p*=iPos.w;vN=rot(q,n);w+=rot(q,p);vec4 m=modelMatrix*vec4(w,1.);vW=m.xyz;vN=mat3(modelMatrix)*vN;vec4 v=viewMatrix*m;vD=-v.z;gl_Position=projectionMatrix*v;
float c=iVar.x;vUv=(uv+vec2(mod(c,4.),1.-floor(c/4.)))/vec2(4.,2.);vT=iVar.y;}`,
    fragmentShader: `uniform sampler2D uMap;uniform float uLight,uAmb;uniform vec3 uOcu;varying vec2 vUv;varying vec3 vN,vW;varying float vT,vD;${FOG}
void main(){vec4 t=texture2D(uMap,vUv);if(t.a<.5)discard;vec3 N=normalize(vN);vec3 V=normalize(cameraPosition-vW);if(dot(N,V)<0.)N=-N;vec3 L=normalize(uOcu-vW);
float pool=1./(1.+dot(vW.xz,vW.xz)*.012);float d=dot(N,L);float front=max(d,0.),back=max(-d,0.);vec3 B=normalize(vec3(0.,.25,-1.));float wb=pow(max(dot(-V,B),0.),3.)*abs(dot(N,B));
vec3 a=t.rgb*(.72+vT*.6);vec3 c=a*(vec3(.42,.36,.3)*uAmb+uLight*pool*(vec3(1.55,1.3,.95)*front+vec3(1.45,.95,.45)*back*.8)+uLight*wb*vec3(1.35,.85,.38));
float sp=pow(max(dot(N,normalize(L+V)),0.),26.);c+=sp*vec3(1.,.72,.36)*.35*uLight*pool;gl_FragColor=vec4(fogged(c,vD),1.);}`
  });
}
export function leafGeometry(n, seg = 3) {
  const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1, seg, seg); g.index = p.index; g.attributes.position = p.attributes.position; g.attributes.uv = p.attributes.uv;
  for (const k of ['iPos', 'iQuat', 'iVar']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.instanceCount = n; return g;
}
const q = new THREE.Quaternion(), e = new THREE.Euler();
export function setLeaf(g, i, x, y, z, s, rx, ry, rz, cell, tint = R()) {
  q.setFromEuler(e.set(rx, ry, rz)); g.attributes.iPos.setXYZW(i, x, y, z, s); g.attributes.iQuat.setXYZW(i, q.x, q.y, q.z, q.w); g.attributes.iVar.setXYZW(i, cell, tint, R(), R());
}

export class Leaves { // loose leaves: gravity, flutter, floor, and the visitor's hand
  constructor(n, calm) {
    this.n = n; this.calm = calm; const g = this.g = leafGeometry(n, 4); this.mesh = new THREE.Mesh(g, leafMaterial({})); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
    g.attributes.iPos.setUsage(THREE.DynamicDrawUsage); g.attributes.iQuat.setUsage(THREE.DynamicDrawUsage);
    this.v = new Float32Array(n * 3); this.w = new Float32Array(n * 3); this.st = new Uint8Array(n); this.sz = new Float32Array(n); this.life = new Float32Array(n); this.yaw = new Float32Array(n); this.grow = new Float32Array(n);
    this.wind = new THREE.Vector3(); this.pull = null; this.hold = 0; this.region = { hall: true, c: new THREE.Vector3(), hx: 7, hy: 9, hz: 7, floor: 0 };
    for (let i = 0; i < n; i++) { this.sz[i] = rr(.2, .42); g.attributes.iVar.setXYZW(i, Math.floor(R() * 8), R(), R(), R()); this.spawn(i, true); }
  }
  spawn(i, first) {
    const P = this.g.attributes.iPos.array, Q = this.g.attributes.iQuat.array, r = this.region, k = i * 4, rest = first && R() < (this.calm ? .97 : .68); let x, y, z;
    if (r.hall) {
      const a = R() * 6.283, d = rest ? 2.4 + Math.pow(R(), 1.6) * 11.4 : Math.sqrt(R()) * 7.5; x = Math.sin(a) * d; z = Math.cos(a) * d; y = rest ? .02 + R() * .05 : first ? rr(.5, 11) : rr(6.5, 12);
      if (!rest && R() < .4) { x = r.c.x + rr(-5, 5); z = r.c.z + rr(-5, 5); y = first ? rr(.5, 8) : rr(5, 9); }
    } else { const u = rr(-1, 1) * r.hx, f = rr(-.2, 1) * r.hz; x = r.c.x + r.rx * u + r.fx * f; z = r.c.z + r.rz * u + r.fz * f; y = rest ? .02 + R() * .04 : first ? rr(.2, r.hy) : r.hy * rr(.8, 1); }
    P[k] = x; P[k + 1] = y + r.floor; P[k + 2] = z; this.grow[i] = first ? 1 : 0; P[k + 3] = this.sz[i] * this.grow[i];
    this.yaw[i] = R() * 6.283; this.life[i] = rr(5, 40); this.st[i] = rest ? 1 : 0; const j = i * 3; this.v[j] = rr(-.3, .3); this.v[j + 1] = -.6; this.v[j + 2] = rr(-.3, .3); this.w[j] = rr(-2, 2); this.w[j + 1] = rr(-2, 2); this.w[j + 2] = rr(-2, 2);
    if (rest) q.setFromEuler(e.set(-Math.PI / 2 + rr(-.16, .16), rr(-.16, .16), this.yaw[i])); else q.setFromEuler(e.set(R() * 6, R() * 6, R() * 6)); Q[k] = q.x; Q[k + 1] = q.y; Q[k + 2] = q.z; Q[k + 3] = q.w;
  }
  setRegion(r) { Object.assign(this.region, r); for (let i = 0; i < this.n; i++) this.spawn(i, true); this.g.attributes.iPos.needsUpdate = this.g.attributes.iQuat.needsUpdate = true; }
  burst() { this.hold = 0; this.boom = 1; }
  update(dt, t, ray, pv) { // ray: pointer ray, pv: pointer velocity in world units at 1 m
    dt = Math.min(dt, .034); const P = this.g.attributes.iPos.array, Q = this.g.attributes.iQuat.array, V = this.v, W = this.w, r = this.region, ox = ray.origin.x, oy = ray.origin.y, oz = ray.origin.z, dx = ray.direction.x, dy = ray.direction.y, dz = ray.direction.z;
    const sp = Math.min(9, pv.length()), wx = this.wind.x + Math.sin(t * .31) * .28, wz = this.wind.z + Math.cos(t * .23) * .28, wy = this.wind.y, hx = ox + dx * 5.5, hy = Math.max(.9, oy + dy * 5.5), hz = oz + dz * 5.5, hold = this.hold, boom = this.boom || 0; this.boom = 0;
    const drag = 1 - Math.exp(-1.7 * dt);
    for (let i = 0; i < this.n; i++) {
      const k = i * 4, j = i * 3; let x = P[k], y = P[k + 1], z = P[k + 2];
      if (this.grow[i] < 1) { this.grow[i] = Math.min(1, this.grow[i] + dt * 1.6); P[k + 3] = this.sz[i] * this.grow[i]; }
      const ax = x - ox, ay = y - oy, az = z - oz, tt = ax * dx + ay * dy + az * dz; let push = 0;
      if (sp > .02 && tt > .3 && tt < 24) { const cx = ax - dx * tt, cy = ay - dy * tt, cz = az - dz * tt, d2 = cx * cx + cy * cy + cz * cz, rad = .35 + tt * .1; if (d2 < rad * rad * 5) { push = Math.exp(-d2 / (rad * rad)) * sp; const g = Math.min(tt, 9) * .16, il = 1 / (Math.sqrt(d2) + .15); if (push > .12) { this.st[i] = 0; const m = Math.exp(-d2 / (rad * rad)); V[j] += (pv.x * g + cx * il * sp * .12) * m; V[j + 1] += (pv.y * g + (cy * il * .1 + .2) * sp) * m; V[j + 2] += (pv.z * g + cz * il * sp * .12) * m; W[j] += rr(-1, 1) * push * 3; W[j + 1] += rr(-1, 1) * push * 3; W[j + 2] += rr(-1, 1) * push * 3; } } }
      if (hold > 0 || boom) { const gx = hx - x, gy = hy - y, gz = hz - z, l = Math.sqrt(gx * gx + gy * gy + gz * gz) + .01; if (l < 7.5) { const f = (1 - l / 7.5); this.st[i] = 0; if (boom) { const b = -f * f * 13 / l; V[j] += gx * b + rr(-1, 1); V[j + 1] += gy * b + f * 2.4; V[j + 2] += gz * b + rr(-1, 1); } else { const s = 15 * f * hold * dt; V[j] += (gx * 1.1 / Math.max(l, .9) + gz * 1.5 / l) * s; V[j + 1] += (gy * 1.5 / Math.max(l, .9) + .5) * s; V[j + 2] += (gz * 1.1 / Math.max(l, .9) - gx * 1.5 / l) * s; } } }
      if (this.st[i]) { // resting
        this.life[i] -= dt; if (this.life[i] < 0 && !this.calm) { this.grow[i] -= dt * 2.6; if (this.grow[i] <= 0) this.spawn(i, false); else P[k + 3] = this.sz[i] * this.grow[i]; }
        const s2 = Math.sin(this.yaw[i] / 2) * .7071, c2 = Math.cos(this.yaw[i] / 2) * .7071; const u = Math.min(1, dt * 7), fl = Q[k] * -c2 + Q[k + 1] * -s2 + Q[k + 2] * s2 + Q[k + 3] * c2 < 0 ? -1 : 1; Q[k] += (-c2 * fl - Q[k]) * u; Q[k + 1] += (-s2 * fl - Q[k + 1]) * u; Q[k + 2] += (s2 * fl - Q[k + 2]) * u; Q[k + 3] += (c2 * fl - Q[k + 3]) * u; continue;
      }
      const ph = i * 1.7 + t * (1.6 + (i % 7) * .16), fl = .9 + (i % 5) * .22;
      V[j] += ((wx + Math.sin(ph) * fl) - V[j]) * drag; V[j + 2] += ((wz + Math.cos(ph * .83) * fl) - V[j + 2]) * drag; V[j + 1] += ((-.95 + wy + Math.sin(ph * 2) * .45) - V[j + 1]) * drag;
      x += V[j] * dt; y += V[j + 1] * dt; z += V[j + 2] * dt; const f = r.floor + .02 + (i % 9) * .005;
      if (y < f) { y = f; if (this.wind.lengthSq() < 1) { this.st[i] = 1; this.life[i] = rr(4, 34); } else V[j + 1] = .4; }
      if (r.hall) { const d = Math.hypot(x, z); if (d > 14.2) { x *= 14.2 / d; z *= 14.2 / d; V[j] *= -.3; V[j + 2] *= -.3; } if (y > 16) V[j + 1] -= 3 * dt; }
      else { const ex = x - r.c.x, ez = z - r.c.z; if (Math.abs(ex * r.rx + ez * r.rz) > r.hx * 1.3 || ex * r.fx + ez * r.fz > r.hz * 1.2 || ex * r.fx + ez * r.fz < -5) { this.spawn(i, false); continue; } }
      P[k] = x; P[k + 1] = y; P[k + 2] = z;
      // integrate spin
      const damp = 1 - .9 * dt; const a = W[j] *= damp, b = W[j + 1] *= damp, c = W[j + 2] *= damp; W[j] += Math.sin(ph) * 2.4 * dt; W[j + 1] += Math.cos(ph * .7) * 2 * dt; W[j + 2] += Math.sin(ph * 1.3) * 2 * dt;
      const h = dt * .5, X = Q[k], Y = Q[k + 1], Z = Q[k + 2], S = Q[k + 3]; let nx = X + h * (a * S + b * Z - c * Y), ny = Y + h * (b * S + c * X - a * Z), nz = Z + h * (c * S + a * Y - b * X), ns = S - h * (a * X + b * Y + c * Z); const il = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + ns * ns); Q[k] = nx * il; Q[k + 1] = ny * il; Q[k + 2] = nz * il; Q[k + 3] = ns * il;
    }
    this.g.attributes.iPos.needsUpdate = this.g.attributes.iQuat.needsUpdate = true;
  }
}
