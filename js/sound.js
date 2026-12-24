// Wind, a low drone and a few scattered notes, all synthesised. Off until the visitor asks for it.
export class Sound {
  constructor() { this.on = false; }
  init() {
    const c = this.c = new (window.AudioContext || window.webkitAudioContext)(), out = this.out = c.createGain(); out.gain.value = 0; out.connect(c.destination);
    const n = c.sampleRate * 4, b = this.buf = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.4; } for (let i = 0; i < 9000; i++) { const k = i / 9000; d[i] = d[i] * k + d[n - 9000 + i] * (1 - k); }
    const src = c.createBufferSource(); src.buffer = b; src.loop = true; src.loopEnd = 4 - 9000 / c.sampleRate; const f = this.wf = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = .7; const g = this.wg = c.createGain(); g.gain.value = .22; src.connect(f).connect(g).connect(out); src.start();
    const lf = c.createOscillator(), lg = c.createGain(); lf.frequency.value = .07; lg.gain.value = 170; lf.connect(lg).connect(f.frequency); lf.start();
    const dl = this.dl = c.createDelay(2), fb = c.createGain(), lp = c.createBiquadFilter(); dl.delayTime.value = .47; fb.gain.value = .52; lp.type = 'lowpass'; lp.frequency.value = 1700; dl.connect(lp).connect(fb).connect(dl); lp.connect(out);
    for (const [q, v] of [[73.42, .05], [110, .035], [146.83, .022], [174.61, .014]]) { const o = c.createOscillator(), a = c.createGain(), m = c.createOscillator(), mg = c.createGain(); o.type = 'triangle'; o.frequency.value = q; a.gain.value = v; m.frequency.value = .03 + Math.random() * .06; mg.gain.value = v * .7; m.connect(mg).connect(a.gain); o.connect(a).connect(out); o.start(); m.start(); }
    const play = () => { if (this.on) this.note(); this.tm = setTimeout(play, 1800 + Math.random() * 4600); }; play();
  }
  note(q, v = .055) { const c = this.c, t = c.currentTime, S = [293.66, 349.23, 440, 523.25, 587.33, 698.46, 880]; q ||= S[Math.floor(Math.random() * S.length)]; for (const [m, a] of [[1, 1], [2.01, .28], [3.98, .1]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = q * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + 2.6 / m); o.connect(g); g.connect(this.out); g.connect(this.dl); o.start(t); o.stop(t + 2.8); } }
  door() { if (!this.on) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.buf; f.type = 'bandpass'; f.Q.value = 9; f.frequency.setValueAtTime(90, t); f.frequency.linearRampToValueAtTime(210, t + 1.3); f.frequency.linearRampToValueAtTime(120, t + 2); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.9, t + .3); g.gain.linearRampToValueAtTime(0, t + 2.1); s.connect(f).connect(g).connect(this.out); s.start(t); s.stop(t + 2.2); [146.83, 220, 293.66, 440].forEach((q, i) => setTimeout(() => this.on && this.note(q, .05), 700 + i * 170)); }
  set(on) { if (on && !this.c) this.init(); this.on = on; if (this.c) { this.c.resume(); this.out.gain.linearRampToValueAtTime(on ? .8 : 0, this.c.currentTime + .8); } }
  wind(sp) { if (this.on) { const t = this.c.currentTime; this.wg.gain.setTargetAtTime(.2 + Math.min(1, sp * .16), t, .18); } }
}
