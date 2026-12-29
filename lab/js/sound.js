// A small synthesized piano plus sound effects. Everything is scheduled at an
// explicit time, so the same code plays live and renders offline.
const SFX = {
  // [kind, freq, to, duration, volume, delay]
  pop: [['sine', 260, 120, 0.09, 0.25]], burn: [['noise', 2400, 500, 0.45, 0.22]],
  ding: [['sine', 1568, 1568, 0.6, 0.16], ['sine', 2349, 2349, 0.7, 0.12, 0.09]],
  angry: [['sawtooth', 200, 90, 0.35, 0.12]], creak: [['sawtooth', 90, 150, 0.28, 0.07], ['noise', 700, 300, 0.2, 0.06]],
  hoot: [['sine', 392, 330, 0.28, 0.3], ['sine', 370, 294, 0.5, 0.3, 0.38]],
  caught: [['sawtooth', 330, 90, 0.6, 0.14], ['noise', 900, 200, 0.4, 0.14]],
  step: [['sine', 130, 80, 0.05, 0.12]], hide: [['noise', 900, 2600, 0.12, 0.07]],
  tick: [['sine', 1900, 1500, 0.025, 0.035]], lantern: [['sine', 1760, 1760, 0.35, 0.07], ['sine', 2637, 2637, 0.4, 0.05, 0.05]],
  gust: [['noise', 400, 1300, 0.9, 0.13]], crash: [['noise', 700, 120, 0.5, 0.4], ['sine', 90, 45, 0.4, 0.4]],
  thunder: [['noise', 220, 60, 1.6, 0.5]], bolt: [['sawtooth', 500, 1300, 0.16, 0.08], ['noise', 1500, 3000, 0.18, 0.08]],
  boom: [['noise', 900, 100, 0.45, 0.35], ['sine', 120, 40, 0.4, 0.4]], shield: [['triangle', 660, 990, 0.25, 0.12]],
  block: [['triangle', 1320, 880, 0.2, 0.18]], curse: [['sawtooth', 220, 104, 0.7, 0.1], ['sawtooth', 311, 147, 0.7, 0.08]],
  fizz: [['noise', 3000, 1200, 0.15, 0.05]], win: [['sine', 784, 784, 0.3, 0.15], ['sine', 988, 988, 0.3, 0.15, 0.13], ['sine', 1175, 1175, 0.3, 0.15, 0.26], ['sine', 1568, 1568, 0.9, 0.18, 0.39]],
};

export class Sound {
  constructor(ctx) {
    this.ctx = ctx; this.voices = new Map(); this.ringing = new Set(); this.down = false;
    this.out = ctx.createGain(); this.out.gain.value = 0.75;
    const comp = ctx.createDynamicsCompressor(); this.out.connect(comp); comp.connect(ctx.destination);
    const len = ctx.sampleRate * 2.2, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    const rev = ctx.createConvolver(); rev.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.16;
    this.out.connect(rev); rev.connect(wet); wet.connect(comp);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  on(n, v, t = this.ctx.currentTime) {
    this.kill(n, t);
    const { ctx } = this, f = 440 * 2 ** ((n - 69) / 12), k = v / 127, g = ctx.createGain(), lp = ctx.createBiquadFilter();
    const long = 3.6 * 2 ** ((60 - n) / 30);
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(12000, f * (2 + 9 * k)), t); lp.frequency.exponentialRampToValueAtTime(f * 1.6 + 60, t + long * 0.6);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05 + 0.3 * k ** 1.5, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0002, t + long);
    const osc = [['triangle', 1, 0.8], ['sine', 2.001, 0.3], ['sawtooth', 1.001, 0.14], ['sine', 3.004, 0.1]].map(([type, m, a]) => {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; o.frequency.value = f * m; og.gain.value = a; o.connect(og); og.connect(lp); o.start(t); o.stop(t + long + 0.1); return o;
    });
    lp.connect(g); g.connect(this.out); this.voices.set(n, { g, osc });
  }
  kill(n, t) { const v = this.voices.get(n); this.ringing.delete(n); if (!v) return; this.voices.delete(n); v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, 0.09); v.osc.forEach((o) => { try { o.stop(t + 0.8); } catch { /* already stopped */ } }); }
  off(n, t = this.ctx.currentTime) { if (this.down) this.ringing.add(n); else this.kill(n, t); }
  pedal(on, t = this.ctx.currentTime) { this.down = on; if (!on) for (const n of [...this.ringing]) this.kill(n, t); }
  sfx(name, t = this.ctx.currentTime) {
    for (const [kind, f0, f1, dur, vol, delay = 0] of SFX[name] || []) {
      const { ctx } = this, g = ctx.createGain(), s = t + delay; let src;
      if (kind === 'noise') {
        src = ctx.createBufferSource(); src.buffer = this.noise; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8;
        bp.frequency.setValueAtTime(f0, s); bp.frequency.exponentialRampToValueAtTime(f1, s + dur); src.connect(bp); bp.connect(g);
      } else { src = ctx.createOscillator(); src.type = kind; src.frequency.setValueAtTime(f0, s); src.frequency.exponentialRampToValueAtTime(f1, s + dur); src.connect(g); }
      g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(vol, s + 0.008); g.gain.exponentialRampToValueAtTime(0.0002, s + dur);
      g.connect(this.out); src.start(s); src.stop(s + dur + 0.05);
    }
  }
}
