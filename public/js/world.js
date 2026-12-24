// Camera work, input and the render loop.
import * as THREE from 'three';
import { U, ease, lerp, clamp } from './kit.js';
import { Post } from './post.js';
import { Hall, SLOT, ARTIST, RAD } from './hall.js';
import { Room } from './rooms.js';
import { Leaves } from './leaves.js';

const D = Math.PI / 180;
// Stops along the walk round the tree: angle, radius, height, yaw, pitch, lens, picture shift (wide / tall screens)
const STOPS = [
  { a: 0, r: 13.6, y: 2.0, yaw: 180, p: 6.6, f: 45, s: [0, -.02], m: [0, -.02] },
  { a: -12, r: 7.6, y: 3.5, yaw: 168, p: 25, f: 52, s: [.2, 0], m: [0, .16] },
  { a: -120, r: 3.5, y: 2.7, yaw: 240, p: 8.8, f: 47, s: [.13, 0], m: [0, .115] },
  { a: -60, r: 3.5, y: 2.7, yaw: 300, p: 8.8, f: 47, s: [.13, 0], m: [0, .115] },
  { a: 0, r: 3.5, y: 2.7, yaw: 360, p: 8.8, f: 47, s: [.13, 0], m: [0, .115] },
  { a: 60, r: 3.5, y: 2.7, yaw: 420, p: 8.8, f: 47, s: [.13, 0], m: [0, .115] },
  { a: 120, r: 4.6, y: 4.5, yaw: 480, p: 0, f: 42, s: [.2, 0], m: [0, .2] },
  { a: 188, r: 2.9, y: 1.6, yaw: 538, p: 15, f: 54, s: [.17, 0], m: [0, .15] } ];
export const LAST = STOPS.length - 1;

export class World extends EventTarget {
  constructor(canvas, content, calm) {
    super(); this.calm = calm; const touch = matchMedia('(pointer:coarse)').matches, small = Math.min(innerWidth, innerHeight) < 600, force = new URLSearchParams(location.search).get('q'), low = force !== 'high' && (touch || small || (navigator.hardwareConcurrency || 8) <= 4);
    this.q = { crown: low ? 4200 : 9000, loose: low ? 520 : 1300, mirror: low ? 384 : 768, samples: low ? 2 : 4, dpr: low ? 1.4 : 1.75, shadow: low ? 1024 : 2048, calm }; if (force === 'low') Object.assign(this.q, { crown: 2600, loose: 320, mirror: 256, samples: 0, dpr: 1 });
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = true;
    this.scale = Math.min(devicePixelRatio || 1, this.q.dpr); this.post = new Post(r, this.q.samples); const sc = this.scene = new THREE.Scene(); sc.background = new THREE.Color('#0d0603'); sc.fog = new THREE.FogExp2('#170d08', .018);
    this.cam = new THREE.PerspectiveCamera(45, 1, .08, 260); this.loader = new THREE.TextureLoader(); this.hall = new Hall(this.q); sc.add(this.hall.group); this.env(); this.lights();
    this.leaves = new Leaves(this.q.loose, calm); sc.add(this.leaves.mesh); this.rooms = []; this.setContent(content);
    this.pos = 0; this.target = 0; this.mode = 'hall'; this.room = null; this.rp = 0; this.rt = 0; this.mx = this.my = this.smx = this.smy = 0; this.ray = new THREE.Raycaster(); this.ndc = new THREE.Vector2(9, 9); this.pv = new THREE.Vector3(); this.lastP = null; this.idle = 0; this.t = 0; this.warp = 0; this.fade = 1; this.fadeTo = 0; this.hover = null; this.pose = this.newPose(); this.active = true; this.intro = 0;
    addEventListener('resize', () => this.resize()); this.resize(); this.input(canvas); this.frames = []; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true;
  }
  newPose() { return { p: new THREE.Vector3(), yaw: 0, pitch: 0, f: 45, sx: 0, sy: 0 }; }
  env() { // tiny lit set used for gold reflections
    const s = new THREE.Scene(), add = (c, k, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }; s.background = new THREE.Color('#20100a');
    add('#ffcf87', 14, 0, 9, 0, 5, 5); add('#ff9a3c', 9, 0, 2, -10, 5, 9); add('#ffd9a0', 5, 8, 3, 8, 2, 6); add('#ffb060', 4, -9, 2, 5, 2, 6); add('#3a1a0c', 1, 0, -6, 0, 20, 20); add('#ffe6bf', 6, -6, 6, 7, 6, .7); add('#ffdca6', 1.5, 0, 2.5, 10, 14, 5); add('#fff0d2', 5, 0, 5.4, 9, 10, .5);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .3; add('#ffc98a', 3.4, Math.sin(a) * 9, 1.6, Math.cos(a) * 9, 1.3, 7); }
    const p = new THREE.PMREMGenerator(this.r); this.scene.environment = p.fromScene(s, .03).texture; this.scene.environmentIntensity = .62; p.dispose();
  }
  lights() {
    const s = this.scene; this.hemi = new THREE.HemisphereLight('#a58d76', '#2a1a11', .7); s.add(this.hemi);
    const k = this.key = new THREE.SpotLight('#ffdcae', 2000, 46, .46, .75, 2); k.position.set(2.2, 23, 2.5); k.target.position.set(.4, 0, 1.6); k.castShadow = true; k.shadow.mapSize.setScalar(this.q.shadow); k.shadow.camera.near = 5; k.shadow.camera.far = 30; k.shadow.bias = -.0006; k.shadow.normalBias = .03; s.add(k, k.target);
    const b = this.back = new THREE.DirectionalLight('#ffb877', .7); this.backI = .95; b.position.set(0, 5, -14); s.add(b); const fr = this.front = new THREE.SpotLight('#ffe0bb', 62, 18, .8, 1, 1.5); fr.position.set(0, 3.4, 13.5); fr.target.position.set(0, 1.1, 4.9); s.add(fr, fr.target);
    this.lamps = [0, 1].map(() => { const l = new THREE.PointLight('#ffd0a0', 80, 17, 1.8); s.add(l); return l; });
  }
  setContent(c) {
    this.content = c; this.rooms.forEach(r => r.dispose()); this.rooms = c.rooms.slice(0, 4).map((d, i) => { const r = new Room(i, d, this.q, this.hall.gold); this.scene.add(r.group); return r; }); this.hall.setTitles(c.rooms); this.hall.setArtist(c.artist, this.loader);
    if (this.mode === 'room') { this.room = this.rooms[this.room.i]; this.room.group.visible = true; this.room.load(this.loader); this.rt = this.rp = Math.min(this.rt, this.room.n); }
  }
  resize() { const w = innerWidth, h = innerHeight; this.w = w; this.h = h; this.r.setPixelRatio(1); this.r.setSize(Math.round(w * this.scale), Math.round(h * this.scale), false); this.post.setSize(Math.round(w * this.scale), Math.round(h * this.scale)); this.cam.aspect = w / h; this.tall = w / h < .86; this.wide = clamp((w / h - .86) / .7); const L = this.hall.mania, k = clamp((w / h) * .56, .37, .86); L.scale.setScalar(k); L.position.y = this.tall ? 1.1 : .12; L.position.z = this.tall ? 4.2 : 4.9; }
  // ---- poses
  hallPose(x, o) {
    const i = Math.min(LAST - 1, Math.floor(x)), t = ease(x - i), A = STOPS[i], B = STOPS[i + 1], a = lerp(A.a, B.a, t) * D, far = i === 1 ? Math.sin(t * Math.PI) * 2.2 : i > 1 && i < 5 ? Math.sin(t * Math.PI) * .9 : i === 0 ? 0 : Math.sin(t * Math.PI) * .7, r = lerp(A.r, B.r, t) + far, sh = k => this.tall ? lerp(A.m[k], B.m[k], t) : lerp(A.s[k], B.s[k], t) * (k ? 1 : lerp(.55, 1, this.wide));
    o.p.set(Math.sin(a) * r, lerp(A.y, B.y, t), Math.cos(a) * r); o.yaw = lerp(A.yaw, B.yaw, t) * D; o.pitch = lerp(A.p, B.p, t) * D; o.f = lerp(A.f, B.f, t) + (this.tall ? 17 : lerp(8, 0, this.wide)); o.sx = sh(0); o.sy = sh(1); return o;
  }
  workPose(room, k, o) { // k = -1 is the threshold
    const base = SLOT[room.i]; if (k < 0 || !room.n) { o.p.set(0, 2.05, 1.5); room.group.localToWorld(o.p); o.yaw = base; o.pitch = 3 * D; o.f = this.tall ? 68 : 56; o.sx = 0; o.sy = this.tall ? .06 : 0; return o; }
    const w = room.works[k], f = this.tall ? 56 : 46, th = Math.tan(f * D / 2), fr = room.i === 0 ? .5 : .4, d = Math.max((w.h + fr) / (2 * th) / (this.tall ? .62 : .74), (w.w + fr) / (2 * th * this.cam.aspect) / (this.tall ? .9 : .7)), max = room.i === 0 ? 7.4 : 9; o.p.copy(w.center).addScaledVector(w.normal, Math.min(d, max)); o.p.y = Math.max(.7, w.center.y + (w.normal.y * d)); let y = Math.atan2(-w.normal.x, -w.normal.z); while (y - base > Math.PI) y -= Math.PI * 2; while (y - base < -Math.PI) y += Math.PI * 2; o.yaw = y; o.pitch = Math.asin(clamp(-w.normal.y, -1, 1)); o.f = f; o.sx = this.tall ? 0 : .06; o.sy = this.tall ? .07 : .015; return o;
  }
  mixPose(a, b, t, o) { o.p.lerpVectors(a.p, b.p, t); for (const k of ['yaw', 'pitch', 'f', 'sx', 'sy']) o[k] = lerp(a[k], b[k], t); return o; }
  roomPose(x, o) { const i = Math.floor(x), t = ease(x - i), a = this.workPose(this.room, i - 1, this._a ||= this.newPose()); if (t <= 0) return this.mixPose(a, a, 0, o); const b = this.workPose(this.room, i, this._b ||= this.newPose()); this.mixPose(a, b, t, o); if (i > 0 && this.room.i) { const c = SLOT[this.room.i]; o.yaw = lerp(o.yaw, c, Math.sin(t * Math.PI) * .5); const l = this.room.group.worldToLocal(this._v ||= new THREE.Vector3(), this._v.copy(o.p)); l.x *= 1 - Math.sin(t * Math.PI) * .75; o.p.copy(this.room.group.localToWorld(l)); } return o; }
  // ---- commands
  go(i) { if (this.mode !== 'hall') return; this.target = clamp(i, 0, LAST); this.idle = 0; this.jump = true; }
  goWork(k) { if (this.mode === 'room') { this.rt = clamp(k + 1, 0, this.room.n); this.jump = true; } }
  step(n) { if (this.mode === 'hall') { this.target = clamp(Math.round(this.target) + n, 0, LAST); this.jump = true; } else if (this.mode === 'room') { this.rt = clamp(Math.round(this.rt) + n, 0, this.room.n); this.jump = true; } }
  emit(n, d) { this.dispatchEvent(new CustomEvent(n, { detail: d })); }
  enter(i, quick) {
    if (this.mode === 'enter' || this.mode === 'leave' || !this.rooms[i]) return; const from = this.mode;
    this.next = this.rooms[i]; this.next.load(this.loader); this.next.group.visible = true; this.emit('entering', i);
    if (from === 'room' || quick || this.calm) { this.mode = 'enter'; this.fadeTo = 1; this.after(from === 'room' || !quick ? 520 : 0, () => { if (from === 'room') { this.room.group.visible = this.room === this.next; this.hall.doors[this.room.i].want = 0; } this.arrive(true); }); return; }
    this.mode = 'enter'; this.from = this.mixPose(this.pose, this.pose, 0, this.newPose()); const base = SLOT[i]; while (this.from.yaw - base > Math.PI) this.from.yaw -= Math.PI * 2; while (this.from.yaw - base < -Math.PI) this.from.yaw += Math.PI * 2; this.k = 0; this.hall.doors[i].want = 1; this.mid = { ...this.newPose(), p: new THREE.Vector3(Math.sin(base) * 9.4, 2.3, Math.cos(base) * 9.4), yaw: base, pitch: 4 * D, f: this.tall ? 62 : 52 }; this.end = null;
  }
  after(ms, f) { this.queue = { at: performance.now() + ms, f }; }
  arrive(cut) {
    const R0 = this.room = this.next, e = R0.env, b = SLOT[R0.i]; this.mode = 'room'; this.rp = this.rt = 0; if (this.wantWork != null) { this.rp = this.rt = clamp(this.wantWork + 1, 0, R0.n); this.wantWork = null; } this.pos = this.target = 2 + R0.i; this.hall.group.visible = false; R0.group.visible = true; this.rooms.forEach(r => { if (r !== R0) r.group.visible = false; }); this.fadeTo = 0; if (cut) this.fade = 1;
    this.atmos(1, e); this.leaves.setRegion({ hall: false, c: this.roomPose(this.rp, this.newPose()).p, fx: Math.sin(b), fz: Math.cos(b), rx: Math.cos(b), rz: -Math.sin(b), hx: e.hx, hy: e.hy, hz: e.hz, floor: 0 }); this.emit('room', R0.i);
  }
  leave() {
    if (this.mode !== 'room') return; this.mode = 'leave'; this.fadeTo = 1; this.emit('leaving');
    this.after(this.calm ? 200 : 520, () => { const i = this.room.i, d = this.hall.doors[i]; this.hall.group.visible = true; this.room.group.visible = true; d.open = 1; d.want = 0; const old = this.room; this.room = null; this.mode = 'hall'; this.pos = 2 + i; this.target = 2 + i; this.fadeTo = 0; this.atmos(0); this.leaves.setRegion({ hall: true, floor: 0 }); this.closing = old; this.emit('hall'); });
  }
  atmos(k, e) { // blend hall air into room air
    const c = this._c ||= new THREE.Color(), H = '#170d08'; c.set(H); if (e) c.lerp(this._d ||= new THREE.Color(), 0).lerp(this._d.set(e.fog), k); U.uFogC.value.copy(c); this.scene.fog.color.copy(c); this.scene.background.copy(c).multiplyScalar(e && this.next?.i === 1 ? .3 : .6); U.uFogD.value = this.scene.fog.density = e ? lerp(.018, e.dens, k) : .018; U.uAmb.value = e ? lerp(1, e.amb * 1.5, k) : 1; this.hemi.intensity = e ? lerp(.7, e.amb * 1.6, k) : .7; this.key.visible = true; this.back.intensity = e ? lerp(.95, .2, k) : .95; this.post.u.uExp.value = e ? lerp(1, e.exp, k) : 1; this.leaves.mesh.material.uniforms.uLight.value = e ? lerp(1, e.light, k) : 1; const pool = this.leaves.mesh.material; if (e && k === 1) pool.uniforms.uOcu.value.set(this.next.group.position.x * 1.5, 14, this.next.group.position.z * 1.5); else pool.uniforms.uOcu.value.set(1.5, 20, -1);
  }
  // ---- input
  input(el) {
    let acc = 0, last = 0; const nudge = d => { if (this.lock) return; this.idle = 0; this.jump = false; if (this.mode === 'hall') this.target = clamp(this.target + d, 0, LAST); else if (this.mode === 'room') this.rt = clamp(this.rt + d, 0, this.room.n); };
    el.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey) return; const d = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode ? 28 : 1); nudge(clamp(d, -160, 160) * .0021); }, { passive: false });
    let down = null; el.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now(), sx: e.clientX, sy: e.clientY, touch: e.pointerType !== 'mouse', moved: 0 }; this.point(e); el.setPointerCapture?.(e.pointerId); });
    addEventListener('pointermove', e => { this.point(e); if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; down.moved += Math.abs(dx) + Math.abs(dy); down.x = e.clientX; down.y = e.clientY; if (down.touch && down.moved > 8) nudge(-(Math.abs(e.clientY - down.sy) > Math.abs(e.clientX - down.sx) ? dy : dx) / this.h * 1.9); });
    const up = e => { if (!down) return; const d = down; down = null; if (this.leaves.hold > .05) this.leaves.burst(); this.leaves.hold = 0; if (e.type === 'pointerup' && d.moved < 9 && performance.now() - d.t < 420) this.click(e); if (d.touch) this.ndc.set(9, 9); }; addEventListener('pointerup', up); addEventListener('pointercancel', up); this.held = () => down && down.moved < (down.touch ? 14 : 1e9) && performance.now() - down.t > 260;
  }
  point(e) { this.ndc.set(e.clientX / this.w * 2 - 1, 1 - e.clientY / this.h * 2); if (e.pointerType === 'mouse') { this.mx = this.ndc.x; this.my = this.ndc.y; } }
  pick() {
    if (this.ndc.x > 1) return null; this.ray.setFromCamera(this.ndc, this.cam); const h = this.mode === 'hall' ? this.hall.hits : this.mode === 'room' ? this.room.hits : []; const r = this.ray.intersectObjects(h, false)[0]; return r ? r.object.userData : null;
  }
  click(e) { const h = this.pick(); if (!h) return; if (h.door != null) { const s = 2 + h.door; if (Math.abs(this.pos - s) < .35) this.enter(h.door); else this.go(s); } else if (h.artist) this.go(6); else if (h.work != null) { if (Math.abs(this.rp - h.work - 1) < .25) this.emit('open', h.work); else this.goWork(h.work); } }
  // ---- frame
  start() { let prev = performance.now(); const loop = now => { this.raf = requestAnimationFrame(loop); if (!this.active || document.hidden) { prev = now; return; } const raw = (now - prev) / 1000; prev = now; this.frame(Math.min(raw, .05)); this.adapt(raw); }; this.raf = requestAnimationFrame(loop); }
  adapt(dt) { if (dt > .25) return; const f = this.frames; f.push(dt); if (f.length < 70) return; const a = f.reduce((x, y) => x + y) / f.length; f.length = 0; if (a > .027 && this.scale > .62) { this.scale = Math.max(.6, this.scale * .82); this.resize(); } }
  frame(dt) {
    this.t += dt; const t = this.t, s = 1 - Math.exp(-dt * 3.4); U.uTime.value = this.calm ? t * .25 : t; if (this.queue && performance.now() >= this.queue.at) { const q = this.queue; this.queue = null; q.f(); }
    this.smx += (this.mx - this.smx) * s; this.smy += (this.my - this.smy) * s; this.idle += dt; const P = this.pose;
    const glide = (cur, tg) => { const d = tg - cur, m = dt * (this.jump ? Math.max(.85, Math.abs(d) * 1.5) : 2.4); return Math.abs(d) < .0004 ? tg : cur + clamp(d * (1 - Math.exp(-dt * 3.6)), -m, m); };
    if (this.mode === 'hall') {
      if (this.idle > .16 && !this.jump) { const n = Math.round(this.target); this.target += (n - this.target) * (1 - Math.exp(-dt * 5)); } this.pos = this.calm && this.jump ? this.target : glide(this.pos, this.target); this.hallPose(this.pos, P);
      if (this.intro < 1) { this.intro = Math.min(1, this.intro + dt / (this.calm ? .1 : 4.2)); const k = 1 - ease(this.intro); P.p.y += k * 6.5; P.pitch += k * 24 * D; P.p.z -= k * 3; P.yaw += k * .5; }
      const st = Math.round(this.pos), at = st >= 2 && st <= 5 && Math.abs(this.pos - st) < .3 ? st - 2 : -1; this.hall.doors.forEach((d, i) => { const hv = this.hover?.door === i; d.want = i === at ? hv || this.peek ? .24 : .07 : 0; if (d.open > .002) { this.rooms[i].group.visible = true; } else if (this.rooms[i].group.visible) this.rooms[i].group.visible = false; if (Math.abs(this.pos - 2 - i) < 1.2) this.rooms[i].load(this.loader); });
    } else if (this.mode === 'enter' && this.from) {
      this.k += dt / 3.3; const k = this.k, d = this.next; this.leaves.wind.set(Math.sin(SLOT[d.i]), .35, Math.cos(SLOT[d.i])).multiplyScalar(5.5 * Math.sin(clamp(k * 1.1) * Math.PI)); const e = this.workPose(d, -1, this._b ||= this.newPose());
      if (k < .5) this.mixPose(this.from, this.mid, ease(k / .5), P); else this.mixPose(this.mid, e, ease((k - .5) / .5), P); this.warp = Math.pow(Math.sin(clamp((k - .3) / .7) * Math.PI), 2) * .9; this.atmos(ease((k - .45) / .5), d.env); if (k >= 1) { this.from = null; this.leaves.wind.set(0, 0, 0); this.warp = 0; this.arrive(false); }
    } else if (this.room) {
      if (this.mode === 'room') { if (this.idle > .16 && !this.jump) { const n = Math.round(this.rt); this.rt += (n - this.rt) * (1 - Math.exp(-dt * 5)); } this.rp = this.calm && this.jump ? this.rt : glide(this.rp, this.rt); } this.roomPose(this.rp, P); if (this.mode === 'leave') { P.p.addScaledVector(this._v2 ||= new THREE.Vector3(), 0); }
    }
    if (Math.abs(this.pos - this.target) < .002 && Math.abs(this.rp - this.rt) < .002) this.jump = false;
    // camera
    const c = this.cam, yaw = P.yaw - this.smx * .055, pitch = P.pitch + this.smy * .035, br = this.calm ? 0 : 1; c.position.copy(P.p); const rx = -Math.cos(P.yaw), rz = Math.sin(P.yaw); c.position.x += rx * this.smx * .22; c.position.z += rz * this.smx * .22; c.position.y += this.smy * .12 + Math.sin(t * .5) * .025 * br;
    const cp = Math.cos(pitch); c.lookAt(c.position.x + Math.sin(yaw) * cp, c.position.y + Math.sin(pitch), c.position.z + Math.cos(yaw) * cp); c.fov = P.f; c.setViewOffset(1000 * c.aspect, 1000, -P.sx * 1000 * c.aspect, P.sy * 1000, 1000 * c.aspect, 1000); c.updateMatrixWorld();
    // pointer in the world
    const on = this.ndc.x <= 1; if (on) this.ray.setFromCamera(this.ndc, c); const o = this.ray.ray, pt = this._p ||= new THREE.Vector3(); pt.copy(c.position).addScaledVector(o.direction, 1); if (on && this.lastN) { const fx = (this.ndc.x - this.lastN.x) * Math.tan(c.fov * D / 2) * c.aspect, fy = (this.ndc.y - this.lastN.y) * Math.tan(c.fov * D / 2), n = Math.max(dt, .008); this.pv.lerp(this._q ||= new THREE.Vector3(), .35); this.pv.x += rx * fx / n * .65; this.pv.z += rz * fx / n * .65; this.pv.y += fy / n * .65; } else this.pv.multiplyScalar(.8); if (on) (this.lastN ||= new THREE.Vector2()).copy(this.ndc); else this.lastN = null;
    const sp = Math.min(this.pv.length(), 8); U.uGust.value += (Math.min(1.4, sp * .5) - U.uGust.value) * (1 - Math.exp(-dt * (sp > .4 ? 9 : 1.6))); U.uRayO.value.copy(o.origin); U.uRayD.value.copy(o.direction); this.speed = sp;
    if (this.held?.()) this.leaves.hold = Math.min(1, this.leaves.hold + dt * 2.5); if (this.room) { this.leaves.region.c.copy(c.position); } else this.leaves.region.c.copy(c.position); this.leaves.update(dt, t, o, this.pv);
    if ((this._h = (this._h || 0) + 1) % 4 === 0) { const h = this.pick(), a = JSON.stringify(h), b = JSON.stringify(this.hover); if (a !== b) { this.hover = h; this.emit('hover', h); } }
    if (this.hall.group.visible) this.hall.update(this.calm ? 1 : dt, this.calm ? 0 : t, this.smx, this.smy); for (const r of this.rooms) if (r.group.visible) r.update(this.calm ? 0 : t, dt, this.mode === 'room' && r === this.room ? this.hover?.work : -1);
    // two lamps follow the visitor
    const [A, B] = this.lamps; if (this.room) { const d = this.room.i, f = 3; A.color.set(this.room.env.lamp); A.position.set(c.position.x + Math.sin(P.yaw) * f * .4, 4.6, c.position.z + Math.cos(P.yaw) * f * .4); A.intensity = d === 3 ? 15 : 34; B.position.set(c.position.x + Math.sin(SLOT[d]) * 7, 4.4, c.position.z + Math.cos(SLOT[d]) * 7); B.intensity = d === 3 ? 12 : 28; } else { const th = P.yaw, s1 = Math.round((th / D - 30) / 60) * 60 + 30, s2 = s1 + (th / D > s1 ? 60 : -60); A.color.set('#ffd0a0'); [[A, s1], [B, s2]].forEach(([l, a]) => { l.position.set(Math.sin(a * D) * 13.4, 4.7, Math.cos(a * D) * 13.4); l.intensity = 96; }); }
    const F = this.front, hp = this.pos; this.hall.mania.visible = hp < 1.6 || hp > 6.6; if (!this.room && hp > 1.4 && hp < 6.6) { const dx = Math.sin(P.yaw), dz = Math.cos(P.yaw); F.position.set(P.p.x + dx * 2 - dz * 3.4, P.p.y + 4.4, P.p.z + dz * 2 + dx * 3.4); F.target.position.set(P.p.x + dx * 11.5, 3.6, P.p.z + dz * 11.5); F.angle = .36; const at = clamp((hp - 1.4) * 3) * clamp((6.6 - hp) * 3); F.intensity = 135 * at; this.back.intensity = this.backI * (1 - .85 * at); } else { F.position.set(0, 3.4, 13.5); F.target.position.set(0, 1.1, 4.9); F.angle = .8; F.intensity = this.room ? 0 : 62; if (!this.room) this.back.intensity = this.backI; }
    const face = this.mode === 'hall' ? clamp(1.4 - Math.abs(hp - 4) * 1.4) : 0; this.scene.environmentIntensity += (.62 - .47 * face - this.scene.environmentIntensity) * (1 - Math.exp(-dt * 5)); // door III faces the sunset window: calm its reflection
    this.fade += (this.fadeTo - this.fade) * (1 - Math.exp(-dt * 6.5)); const u = this.post.u; u.uFade.value = this.fade < .004 ? 0 : this.fade; u.uWarp.value = this.warp; this.post.render(this.scene, c, t); this.emit('tick', { t, dt });
  }
}
