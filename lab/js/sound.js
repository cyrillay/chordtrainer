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
  fizz: [['noise', 3000, 1200, 0.15, 0.05]], kick: [['sine', 135, 42, 0.22, 0.5], ['noise', 1800, 400, 0.02, 0.1]], snare: [['noise', 1900, 1300, 0.14, 0.2], ['triangle', 210, 150, 0.09, 0.14]],
  brush: [['noise', 3600, 2600, 0.12, 0.05]], hat: [['noise', 8200, 7600, 0.045, 0.07]], openhat: [['noise', 8000, 6800, 0.2, 0.06]], rim: [['triangle', 1250, 900, 0.035, 0.12]],
  shaker: [['noise', 6200, 7000, 0.06, 0.05]], tambourine: [['noise', 7200, 9000, 0.1, 0.08]], timp: [['sine', 98, 82, 0.7, 0.4], ['noise', 300, 90, 0.1, 0.1]], clap: [['noise', 1500, 1200, 0.1, 0.16]],
  tock: [['square', 1050, 900, 0.03, 0.09], ['noise', 2600, 1800, 0.02, 0.1]], tick2: [['square', 1575, 1400, 0.035, 0.12], ['noise', 3200, 2200, 0.02, 0.12]],
  gem: [['sine', 2093, 2093, 0.3, 0.06], ['sine', 3136, 3136, 0.35, 0.05, 0.06]], splash: [['noise', 1200, 400, 0.35, 0.16]], cheer: [['noise', 1100, 1500, 1.3, 0.12], ['noise', 2300, 2000, 1.1, 0.06, 0.1]],
  growl: [['sawtooth', 70, 48, 0.9, 0.16], ['noise', 260, 120, 0.8, 0.14]], buzz: [['sawtooth', 160, 150, 0.16, 0.05]], cash: [['sine', 2637, 2637, 0.12, 0.09], ['sine', 3520, 3520, 0.4, 0.1, 0.07]], sizzle: [['noise', 5200, 4200, 0.5, 0.04]],
  win: [['sine', 784, 784, 0.3, 0.15], ['sine', 988, 988, 0.3, 0.15, 0.13], ['sine', 1175, 1175, 0.3, 0.15, 0.26], ['sine', 1568, 1568, 0.9, 0.18, 0.39]],
};

// [oscillators, brightness, attack, decay (0 = sustained), volume]
const VOICES = {
  bass: [[['triangle', 1, 0.9], ['sine', 2, 0.25]], 5, 0.008, 0.5, 0.3], pizz: [[['triangle', 1, 0.7], ['sawtooth', 1, 0.12]], 6, 0.004, 0.22, 0.24],
  strings: [[['sawtooth', 0.997, 0.3], ['sawtooth', 1.004, 0.3], ['triangle', 1, 0.3]], 3.2, 0.09, 0, 0.1], brass: [[['sawtooth', 1, 0.5], ['sawtooth', 1.003, 0.3]], 4.5, 0.03, 0, 0.12],
  bell: [[['sine', 1, 0.7], ['sine', 3.01, 0.22], ['sine', 5.4, 0.08]], 12, 0.003, 0.9, 0.17], epiano: [[['sine', 1, 0.8], ['sine', 2, 0.18], ['triangle', 1.002, 0.25]], 5, 0.006, 0.7, 0.17],
  accordion: [[['square', 1, 0.2], ['sawtooth', 1.006, 0.2], ['square', 2.004, 0.08]], 4, 0.04, 0, 0.1], flute: [[['sine', 1, 0.8], ['triangle', 2, 0.12]], 5, 0.05, 0, 0.13],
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
  // One backing note, fire and forget. The band and the garden use these.
  voice(inst, n, v, dur, t = this.ctx.currentTime) {
    const I = VOICES[inst]; if (!I) return;
    const { ctx } = this, [parts, bright, att, decay, vol] = I, f = 440 * 2 ** ((n - 69) / 12), g = ctx.createGain(), lp = ctx.createBiquadFilter(), peak = vol * (v / 100) ** 1.3, end = t + dur;
    lp.type = 'lowpass'; lp.frequency.value = Math.min(11000, f * bright + 200); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + att);
    if (decay) g.gain.setTargetAtTime(peak * 0.12, t + att, decay * 0.6); g.gain.setTargetAtTime(0, Math.max(t + att, end), inst === 'strings' ? 0.16 : 0.05);
    for (const [type, m, a] of parts) { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; o.frequency.value = f * m; og.gain.value = a; o.connect(og); og.connect(lp); o.start(t); o.stop(end + 0.9); }
    lp.connect(g); g.connect(this.out);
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
