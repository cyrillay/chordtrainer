// Groove Quest: the sound. A Web Audio look-ahead scheduler plays the band
// one sixteenth at a time from music.js, every voice synthesized on the fly.
// Your notes go through the lead synth; the band's calls (echo sections)
// through a wah square, so you can tell them apart.
//
// Master chain: band bus + lead bus -> low-pass (closes as you lose life)
// -> compressor -> speakers. The pad ducks under the kick, electro style.

import { barEvents, STEPS } from './music.js';
import { BEATS_PER_BAR } from './level.js';
import { NOTE_NAMES } from '../../js/core/theory.js';

const LOOKAHEAD = 0.2;
const TICK_MS = 25;
const TOO_LATE = 0.005;

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class Engine {
  constructor() {
    this.ctx = null;
    this.timer = null;
    this.groove = 0;
    this.level = null;
  }

  audio() {
    if (!this.ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctor({ latencyHint: 'interactive' });
      this.noise = this.makeNoise();
      this.buildMaster();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  get outputLatency() {
    const c = this.ctx;
    return c ? (c.outputLatency || c.baseLatency || 0) : 0;
  }

  buildMaster() {
    const c = this.ctx;
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -14;
    this.comp.ratio.value = 4;
    this.comp.attack.value = 0.004;
    this.comp.release.value = 0.15;
    this.master = c.createGain();
    this.master.gain.value = 0.8;
    this.tone = c.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 18000;
    this.tone.Q.value = 0.7;
    this.tone.connect(this.comp).connect(this.master).connect(c.destination);

    this.band = c.createGain();
    this.band.gain.value = 0.85;
    this.band.connect(this.tone);
    this.padBus = c.createGain();
    this.padBus.connect(this.band);

    // Lead: a ping-pong-ish delay gives it the shine.
    this.lead = c.createGain();
    this.lead.gain.value = 0.9;
    this.lead.connect(this.tone);
    const delay = c.createDelay(1);
    const fb = c.createGain();
    const wet = c.createGain();
    delay.delayTime.value = 0.18;
    fb.gain.value = 0.32;
    wet.gain.value = 0.28;
    this.lead.connect(delay);
    delay.connect(fb).connect(delay);
    delay.connect(wet).connect(this.tone);
    this.leadDelay = delay;
  }

  makeNoise() {
    const c = this.ctx;
    const buf = c.createBuffer(1, c.sampleRate * 1.5, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  // ---- Session ----
  // opts: { level, onEnd() }
  start(level, opts = {}) {
    this.stop();
    const ctx = this.audio();
    this.level = level;
    this.opts = opts;
    this.beat = level.beatSec;
    this.step = this.beat / 4;
    this.barDur = this.beat * BEATS_PER_BAR;
    this.leadDelay.delayTime.setValueAtTime(this.beat * 0.75, ctx.currentTime);
    this.startAt = ctx.currentTime + 0.25;
    this.nextStep = 0;
    this.stepCount = level.totalBars * STEPS;
    this.calls = level.notes.filter((n) => n.kind === 'call');
    this.callIdx = 0;
    this.bars = new Map();
    this.ended = false;
    this.setLife(1, true);
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setValueAtTime(0.8, ctx.currentTime);
    this.timer = setInterval(() => this.tick(), TICK_MS);
    this.tick();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  get running() { return !!this.timer; }

  // Song time (seconds, 0 = top of bar 0) of what you hear right now.
  songTime() {
    if (!this.ctx) return 0;
    return this.ctx.currentTime - this.outputLatency - this.startAt;
  }

  // Song time of an input stamped with performance.now().
  inputTime(tPerf) {
    return this.ctx.currentTime + (tPerf - performance.now()) / 1000 - this.outputLatency - this.startAt;
  }

  tick() {
    const ctx = this.ctx;
    while (this.timer && this.startAt + this.nextStep * this.step < ctx.currentTime + LOOKAHEAD) {
      if (this.nextStep >= this.stepCount) {
        this.finale(this.startAt + this.nextStep * this.step);
        return;
      }
      this.scheduleStep(this.nextStep, this.startAt + this.nextStep * this.step);
      this.nextStep++;
    }
  }

  // The groove is read once per bar, on its first step.
  barPlan(bar) {
    let plan = this.bars.get(bar);
    if (!plan) {
      const b = this.level.bars[bar];
      const next = this.level.bars[bar + 1] || b;
      plan = barEvents({ chord: b.chord, next: next.chord, groove: this.groove, section: b.type, bar, call: b.type === 'echo' && b.inSection % 2 === 0 });
      this.bars.set(bar, plan);
      this.bars.delete(bar - 2);
    }
    return plan;
  }

  scheduleStep(n, t) {
    if (t < this.ctx.currentTime + TOO_LATE) return;
    const bar = Math.floor(n / STEPS);
    const s = n % STEPS;
    const plan = this.barPlan(bar);
    const swing = s % 2 === 1 ? this.step * 0.12 : 0;   // a hint of shuffle
    const at = t + swing;
    for (const d of plan.drums) if (d.step === s) this.drum(d.voice, at, d.vel);
    for (const b of plan.bass) if (b.step === s) this.bass(b.midi, at, b.dur * this.step * 0.9, b.vel);
    for (const k of plan.stabs) if (k.step === s) this.stab(k.notes, at, this.step * 1.6, k.vel);
    for (const a of plan.arp) if (a.step === s) this.pluck(a.midi, at, this.step * 0.8, a.vel);
    if (plan.drums.some((d) => d.step === s && d.voice === 'kick')) this.duck(t);
    // The band's calls in echo sections.
    const stepEnd = (n + 1) / 4;
    while (this.callIdx < this.calls.length && this.calls[this.callIdx].beat < stepEnd) {
      const c = this.calls[this.callIdx++];
      const ct = this.startAt + c.beat * this.beat;
      if (ct >= this.ctx.currentTime + TOO_LATE) this.call(c.midi, ct, this.beat * 0.45);
    }
  }

  // ---- Voices ----

  env(g, t, peak, a, d, sustain, rel, end) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * sustain), t + a + d);
    g.gain.setValueAtTime(Math.max(0.0001, peak * sustain), end);
    g.gain.exponentialRampToValueAtTime(0.0001, end + rel);
  }

  noiseSrc(t, dur) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.start(t, Math.random() * 0.5, dur);
    return src;
  }

  drum(voice, t, vel = 1) {
    const c = this.ctx;
    const out = this.band;
    if (voice === 'kick') {
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.setValueAtTime(160, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      g.gain.setValueAtTime(1.1 * vel, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 0.4);
      // A click on top so it cuts through on small speakers.
      const n = this.noiseSrc(t, 0.01);
      const hp = c.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3000;
      const ng = c.createGain();
      ng.gain.value = 0.12 * vel;
      n.connect(hp).connect(ng).connect(out);
      return;
    }
    if (voice === 'clap' || voice === 'sticks') {
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = voice === 'clap' ? 1300 : 2500;
      bp.Q.value = voice === 'clap' ? 1.2 : 4;
      const g = c.createGain();
      bp.connect(g).connect(out);
      if (voice === 'clap') {
        // Three quick slaps then the tail: the 808 clap.
        g.gain.setValueAtTime(0.0001, t);
        for (const k of [0, 0.011, 0.022]) {
          g.gain.setValueAtTime(0.7 * vel, t + k);
          g.gain.exponentialRampToValueAtTime(0.08, t + k + 0.009);
        }
        g.gain.setValueAtTime(0.55 * vel, t + 0.033);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        this.noiseSrc(t, 0.25).connect(bp);
      } else {
        g.gain.setValueAtTime(0.5 * vel, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
        this.noiseSrc(t, 0.06).connect(bp);
      }
      return;
    }
    if (voice === 'hat' || voice === 'openhat' || voice === 'crash') {
      const hp = c.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = voice === 'crash' ? 5000 : 7500;
      const g = c.createGain();
      const len = voice === 'hat' ? 0.045 : voice === 'openhat' ? 0.22 : 1.4;
      const peak = (voice === 'crash' ? 0.3 : 0.32) * vel;
      g.gain.setValueAtTime(peak, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      this.noiseSrc(t, len + 0.02).connect(hp).connect(g).connect(out);
    }
  }

  // Slap-synth bass: saw + square, a snappy filter envelope.
  bass(midi, t, dur, vel = 1) {
    const c = this.ctx;
    const f = hz(midi);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 7;
    lp.frequency.setValueAtTime(f * 14, t);
    lp.frequency.exponentialRampToValueAtTime(f * 2.5, t + 0.12);
    const g = c.createGain();
    this.env(g, t, 0.38 * vel, 0.004, 0.08, 0.6, 0.05, t + dur);
    lp.connect(g).connect(this.band);
    for (const [type, mul, det] of [['sawtooth', 1, -6], ['square', 1, 6], ['sine', 0.5, 0]]) {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = f * mul;
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.08);
    }
  }

  // Offbeat chord stab: detuned saws, bright then closing.
  stab(notes, t, dur, vel = 1) {
    const c = this.ctx;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 3;
    lp.frequency.setValueAtTime(4200, t);
    lp.frequency.exponentialRampToValueAtTime(900, t + dur);
    const g = c.createGain();
    this.env(g, t, 0.07 * vel, 0.005, 0.05, 0.5, 0.08, t + dur);
    lp.connect(g).connect(this.padBus);
    for (const m of notes) {
      for (const det of [-9, 9]) {
        const o = c.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = hz(m);
        o.detune.value = det;
        o.connect(lp);
        o.start(t);
        o.stop(t + dur + 0.12);
      }
    }
  }

  pluck(midi, t, dur, vel = 1) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = 'square';
    o.frequency.value = hz(midi);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(5000, t);
    lp.frequency.exponentialRampToValueAtTime(700, t + 0.09);
    const g = c.createGain();
    this.env(g, t, 0.05 * vel, 0.002, 0.05, 0.3, 0.04, t + dur);
    o.connect(lp).connect(g).connect(this.padBus);
    o.start(t);
    o.stop(t + dur + 0.06);
  }

  // Sidechain: the chords breathe with the kick.
  duck(t) {
    const g = this.padBus.gain;
    g.setValueAtTime(0.35, t);
    g.linearRampToValueAtTime(1, t + this.beat * 0.6);
  }

  // Your instrument. Bright, a little detuned, a quick filter blip.
  // sour: a wrong note is played as is, but duller.
  playLead(midi, { vel = 100, sour = false } = {}) {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const f = hz(midi);
    const v = 0.55 + 0.45 * Math.min(1, vel / 110);
    const dur = this.beat ? this.beat * 0.55 : 0.3;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 6;
    lp.frequency.setValueAtTime(sour ? 900 : f * 12, t);
    lp.frequency.exponentialRampToValueAtTime(sour ? 500 : f * 4, t + 0.18);
    const g = c.createGain();
    this.env(g, t, 0.16 * v, 0.004, 0.12, 0.55, 0.12, t + dur);
    lp.connect(g).connect(this.lead);
    const voices = sour ? [['sawtooth', 1, -30]] : [['sawtooth', 1, -8], ['square', 1, 8], ['triangle', 2, 0]];
    for (const [type, mul, det] of voices) {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = f * mul;
      o.detune.value = det;
      if (!sour) {
        // A little vibrato as the note rings.
        const lfo = c.createOscillator();
        const depth = c.createGain();
        lfo.frequency.value = 5.5;
        depth.gain.setValueAtTime(0, t);
        depth.gain.linearRampToValueAtTime(f * 0.006, t + 0.25);
        lfo.connect(depth).connect(o.frequency);
        lfo.start(t);
        lfo.stop(t + dur + 0.15);
      }
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.15);
    }
  }

  // The band's call: an auto-wah square, like a talkbox lick.
  call(midi, t, dur) {
    const c = this.ctx;
    const f = hz(midi);
    const o = c.createOscillator();
    o.type = 'square';
    o.frequency.value = f;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 5;
    bp.frequency.setValueAtTime(f * 1.5, t);
    bp.frequency.exponentialRampToValueAtTime(f * 6, t + dur * 0.5);
    bp.frequency.exponentialRampToValueAtTime(f * 2, t + dur);
    const g = c.createGain();
    this.env(g, t, 0.32, 0.01, 0.1, 0.7, 0.08, t + dur);
    o.connect(bp).connect(g).connect(this.band);
    o.start(t);
    o.stop(t + dur + 0.1);
  }

  // A sparkle on a perfect hit: two sine pings an octave and a fifth up.
  sparkle(midi) {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    [24, 31].forEach((iv, i) => {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = hz(midi + iv);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t + i * 0.04);
      g.gain.exponentialRampToValueAtTime(0.035, t + i * 0.04 + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.04 + 0.25);
      o.connect(g).connect(this.lead);
      o.start(t + i * 0.04);
      o.stop(t + i * 0.04 + 0.3);
    });
  }

  // A missed note: a muffled thump, like the needle skipping.
  thud() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(55, t + 0.15);
    const g = c.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g).connect(this.tone);
    o.start(t);
    o.stop(t + 0.22);
  }

  // Fever: a white-noise riser into the next bar.
  riser() {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2;
    bp.frequency.setValueAtTime(400, t);
    bp.frequency.exponentialRampToValueAtTime(9000, t + 0.9);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.85);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1);
    this.noiseSrc(t, 1.05).connect(bp).connect(g).connect(this.band);
  }

  // Life 0..1: the mix gets muffled as you run out.
  setLife(x, now = false) {
    if (!this.ctx) return;
    const f = x > 0.5 ? 18000 : 600 + (x / 0.5) * 6000;
    const t = this.ctx.currentTime;
    this.tone.frequency.cancelScheduledValues(t);
    if (now) this.tone.frequency.setValueAtTime(f, t);
    else this.tone.frequency.setTargetAtTime(f, t, 0.15);
  }

  // Out of life: the tape slows down and stops.
  tapeStop() {
    this.stop();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone.frequency.cancelScheduledValues(t);
    this.tone.frequency.setValueAtTime(this.tone.frequency.value, t);
    this.tone.frequency.exponentialRampToValueAtTime(120, t + 1.2);
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(0, t + 1.4);
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(30, t + 1.2);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
    o.connect(g).connect(this.tone);
    o.start(t);
    o.stop(t + 1.35);
  }

  // The tune lands: a big hit on the tonic and a cymbal.
  finale(t) {
    this.stop();
    // Home is the key's own chord when the loop has it.
    const tonic = NOTE_NAMES.indexOf(this.level.key);
    const home = this.level.bars.find((b) => b.chord.root === tonic)?.chord || this.level.bars.at(-1).chord;
    this.drum('kick', t, 1);
    this.drum('crash', t, 1);
    this.bass(36 + home.root, t, this.barDur * 0.8, 1);
    this.stab([48 + home.root, ...home.pcs.map((pc) => 60 + pc)], t, this.barDur, 1);
    const wait = (t - this.ctx.currentTime + this.barDur) * 1000;
    setTimeout(() => { this.ended = true; this.opts.onEnd?.(); }, Math.max(0, wait));
  }
}
