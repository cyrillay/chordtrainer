// Groove Quest: the picture. One canvas, redrawn every frame from the song
// clock: a hypnotic tunnel that breathes with the beat, wavy hills, a
// striped floor, the lanes, the notes and Groovy, the hero, who jumps to
// every note you hit.
//
// The world scrolls right to left; the hit line is where Groovy stands.
// The notes sit on a treble staff, as on a score: E on the bottom line, F
// in the first space, C on a ledger line below.

import { BEATS_PER_BAR, staffStep } from './level.js';
import { NOTE_NAMES, NOTE_DISPLAY } from '../../js/core/theory.js';

// One colour per pitch class, the same on the keys under the stage.
export const PC_COLOURS = ['#ff3fa4', '#ff6a3d', '#ff9a1f', '#ffc21f', '#ffe83a', '#7dff4a', '#2fffa0', '#2ff3e0', '#2fb8ff', '#4c7dff', '#8c5cff', '#d04cff'];
export const noteLabel = (midi) => NOTE_DISPLAY[NOTE_NAMES[midi % 12]];

const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.level = null;
    this.particles = [];
    this.popups = [];
    this.rings = [];
    this.trail = [];
    this.soloMarks = [];
    this.reveals = new Map();   // echo note id -> { t, ok }
    this.hero = { y: 0, vy: 0, target: 0, squash: 0, mood: 0 };
    this.shake = 0;
    this.flash = 0;
    this.last = 0;
    this.resize();
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = Math.max(320, r.width);
    this.H = Math.max(240, r.height);
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.layout();
  }

  layout() {
    const { W, H } = this;
    this.heroX = Math.round(W * (W < 600 ? 0.2 : 0.22));
    this.pxPerBeat = clamp(W * 0.12, 70, 190);
    // Room for the HUD above the top lane.
    this.top = Math.max(H * 0.17, W < 600 ? 132 : 96);
    this.bottom = H * 0.7;
    this.floor = H * 0.8;
    // Steps shown: C4 (ledger line under the staff) up to F5 (top line).
    this.stepMin = -2;
    this.stepMax = 8;
    this.half = (this.bottom - this.top) / (this.stepMax - this.stepMin);
    this.gap = this.half * 2;            // between two staff lines
    this.R = clamp(this.half * 0.95, 10, 26);
  }

  setLevel(level) {
    this.level = level;
    this.particles = [];
    this.popups = [];
    this.rings = [];
    this.trail = [];
    this.soloMarks = [];
    this.reveals.clear();
    this.passed = null;
    this.layout();
    this.hero.y = this.hero.target = this.noteY(level.lanes[Math.floor(level.lanes.length / 2)]);
  }

  stepY(step) { return this.bottom - (step - this.stepMin) * this.half; }
  noteY(midi) { return this.stepY(staffStep(midi)); }
  // Echo notes float on the middle line (B4) until you find them.
  midY() { return this.stepY(4); }

  xAt(beat, t) { return this.heroX + (beat - t / this.level.beatSec) * this.pxPerBeat; }

  // ---- Events from the game ----

  hit(note, grade) {
    const y = this.noteY(note.midi);
    const colour = PC_COLOURS[note.midi % 12];
    this.jump(y);
    this.burst(this.heroX, y, colour, grade === 'perfect' ? 12 : 7, grade === 'perfect' ? 1.2 : 0.9);
    this.rings.push({ x: this.heroX, y, r: this.R, colour, born: this.now });
    if (note.kind === 'echo') this.reveals.set(note.id, { t: this.now, ok: true });
    if (grade === 'perfect') this.flash = Math.max(this.flash, 0.15);
  }

  miss(note) {
    if (note.kind === 'echo') this.reveals.set(note.id, { t: this.now, ok: false });
    this.shake = 0.25;
    this.hero.mood = -1;
    this.popup('MISS', this.heroX + 30, this.noteY(note.midi), '#ff4d6d', 0.9);
  }

  wrong(midi) {
    this.shake = 0.18;
    this.hero.mood = -1;
    const y = this.noteY(midi);
    this.burst(this.heroX, y, '#7a6a86', 8, 0.6);
  }

  solo(midi, grade, t) {
    const y = this.noteY(midi);
    const colour = grade === 'sour' ? '#7a6a86' : PC_COLOURS[midi % 12];
    this.soloMarks.push({ beat: t / this.level.beatSec, midi, y, colour, grade });
    if (this.soloMarks.length > 120) this.soloMarks.shift();
    if (grade !== 'sour') {
      this.jump(y);
      this.burst(this.heroX, y, colour, grade === 'sweet' ? 8 : 4, grade === 'sweet' ? 1 : 0.7);
    } else {
      this.shake = 0.12;
    }
  }

  jump(y) {
    this.hero.target = y;
    this.hero.vy = -220;
    this.hero.squash = 1;
    this.hero.mood = 1;
  }

  popup(text, x, y, colour, size = 1) {
    this.popups.push({ text, x, y, colour, size, born: this.now });
  }

  burst(x, y, colour, n, power = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const s = (80 + Math.random() * 260) * power;
      this.particles.push({ x, y, vx: Math.cos(a) * s - 160, vy: Math.sin(a) * s, life: 0.35 + Math.random() * 0.35, age: 0, colour, size: 2 + Math.random() * 3 * power, star: Math.random() < 0.35 });
    }
  }

  // ---- Frame ----
  // s: { t (song seconds), run, groove (0..4), life (0..1), section, bar,
  //      chord, paused }
  draw(s) {
    const g = this.g;
    const now = performance.now() / 1000;
    const dt = clamp(now - (this.last || now), 0, 0.05);
    this.last = now;
    this.now = now;
    const beatF = s.t / this.level.beatSec;
    const phase = ((beatF % 1) + 1) % 1;
    const pulse = Math.pow(1 - phase, 3);              // 1 on the beat, decays
    const fever = s.groove >= 4;

    g.save();
    if (this.shake > 0) {
      const k = this.shake * 14;
      g.translate((Math.random() - 0.5) * k, (Math.random() - 0.5) * k);
      this.shake = Math.max(0, this.shake - dt);
    }
    // The camera breathes with the kick once the band is in, and sways in
    // fever, Geometry Dash style.
    const zoom = 1 + (s.groove >= 1 ? 0.012 : 0.004) * pulse + (fever ? 0.015 : 0);
    g.translate(this.W / 2, this.H / 2);
    g.scale(zoom, zoom);
    if (fever) g.rotate(Math.sin(s.t * 1.7) * 0.018);
    g.translate(-this.W / 2, -this.H / 2);
    this.background(g, s, beatF, pulse, fever);
    this.hills(g, s, beatF, fever);
    this.floorStripes(g, s, beatF, pulse, fever);
    this.lanes(g, s, beatF, pulse);
    this.portals(g, s, beatF);
    this.notes(g, s, beatF, pulse);
    this.drawSoloMarks(g, s);
    this.effects(g, dt);
    this.heroDraw(g, s, dt, phase, fever);
    if (this.flash > 0) {
      g.fillStyle = `rgba(255,255,255,${this.flash * 0.25})`;
      g.fillRect(0, 0, this.W, this.H);
      this.flash = Math.max(0, this.flash - dt * 2.5);
    }
    // Low life: the edges bleed red.
    if (s.life < 0.35) {
      const a = (0.35 - s.life) * 1.6 * (0.7 + 0.3 * pulse);
      const v = g.createRadialGradient(this.W / 2, this.H / 2, this.H * 0.3, this.W / 2, this.H / 2, this.W * 0.7);
      v.addColorStop(0, 'rgba(255,0,60,0)');
      v.addColorStop(1, `rgba(255,0,60,${a})`);
      g.fillStyle = v;
      g.fillRect(0, 0, this.W, this.H);
    }
    g.restore();
  }

  background(g, s, beatF, pulse, fever) {
    const { W, H } = this;
    const hue = (s.t * (fever ? 45 : 7) + 270) % 360;
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, `hsl(${hue}, 75%, ${12 + pulse * 4}%)`);
    bg.addColorStop(0.6, `hsl(${(hue + 40) % 360}, 80%, 20%)`);
    bg.addColorStop(1, `hsl(${(hue + 80) % 360}, 85%, 28%)`);
    g.fillStyle = bg;
    g.fillRect(-20, -20, W + 40, H + 40);

    // The tunnel: wobbly rings that zoom out one step per beat.
    const cx = W * 0.7;
    const cy = H * 0.34;
    const maxR = Math.hypot(W, H) * 0.75;
    const N = 16;
    const wob = 0.04 + 0.03 * s.groove + (fever ? 0.08 : 0);
    g.save();
    for (let k = N; k >= 0; k--) {
      const f = (k + (beatF % 1)) / N;
      const r = f * f * maxR + 4;
      const h = (hue + k * 28 - beatF * 20) % 360;
      g.beginPath();
      const petals = 6 + (k % 3);
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * TAU;
        const rr = r * (1 + wob * Math.sin(a * petals + s.t * 1.3 + k));
        const x = cx + Math.cos(a + s.t * 0.05 * (k % 2 ? 1 : -1)) * rr;
        const y = cy + Math.sin(a + s.t * 0.05 * (k % 2 ? 1 : -1)) * rr * 0.82;
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.closePath();
      g.fillStyle = k % 2 ? `hsla(${h}, 90%, 55%, 0.16)` : `hsla(${(h + 180) % 360}, 90%, 20%, 0.22)`;
      g.fill();
    }
    // Sunburst rays.
    g.globalCompositeOperation = 'lighter';
    const rays = 12;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * TAU + s.t * 0.08;
      g.beginPath();
      g.moveTo(cx, cy);
      g.arc(cx, cy, maxR, a, a + TAU / rays / 2.4);
      g.closePath();
      g.fillStyle = `hsla(${(hue + i * 30) % 360}, 100%, 70%, ${0.03 + pulse * 0.03})`;
      g.fill();
    }
    // The eye of the tunnel.
    const eye = g.createRadialGradient(cx, cy, 0, cx, cy, 40 + pulse * 25);
    eye.addColorStop(0, `hsla(${(hue + 60) % 360}, 100%, 80%, 0.55)`);
    eye.addColorStop(1, 'hsla(0, 0%, 100%, 0)');
    g.fillStyle = eye;
    g.beginPath();
    g.arc(cx, cy, 65 + pulse * 25, 0, TAU);
    g.fill();
    // Lava lamp blobs.
    for (let i = 0; i < 4; i++) {
      const bx = W * (0.15 + 0.25 * i) + Math.sin(s.t * 0.3 + i * 2) * W * 0.06;
      const by = H * (0.3 + 0.12 * Math.sin(s.t * 0.4 + i)) ;
      const br = H * (0.18 + 0.05 * Math.sin(s.t * 0.7 + i * 3));
      const blob = g.createRadialGradient(bx, by, 0, bx, by, br);
      blob.addColorStop(0, `hsla(${(hue + 120 + i * 50) % 360}, 100%, 60%, 0.18)`);
      blob.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
      g.fillStyle = blob;
      g.fillRect(bx - br, by - br, br * 2, br * 2);
    }
    g.restore();
  }

  hills(g, s, beatF, fever) {
    const { W, floor } = this;
    const scroll = beatF * this.pxPerBeat;
    const layers = [
      { speed: 0.2, amp: 18, base: floor - 34, len: 260, fill: 'rgba(40, 6, 70, 0.7)', line: fever ? 'rgba(255,232,58,0.7)' : 'rgba(255,63,164,0.55)' },
      { speed: 0.45, amp: 10, base: floor - 12, len: 170, fill: 'rgba(20, 2, 40, 0.9)', line: fever ? 'rgba(47,243,224,0.7)' : 'rgba(140,92,255,0.6)' },
    ];
    for (const L of layers) {
      g.beginPath();
      g.moveTo(-10, floor + 2);
      for (let x = -10; x <= W + 10; x += 8) {
        const u = (x + scroll * L.speed) / L.len;
        g.lineTo(x, L.base - L.amp * (Math.sin(u * TAU) * 0.6 + Math.sin(u * TAU * 2.3 + 1) * 0.4));
      }
      g.lineTo(W + 10, floor + 2);
      g.closePath();
      g.fillStyle = L.fill;
      g.fill();
      g.strokeStyle = L.line;
      g.lineWidth = 2;
      g.shadowColor = L.line;
      g.shadowBlur = 10;
      g.stroke();
      g.shadowBlur = 0;
    }
  }

  floorStripes(g, s, beatF, pulse, fever) {
    const { W, H, floor } = this;
    const hue = (s.t * (fever ? 60 : 10) + 300) % 360;
    g.fillStyle = `hsl(${hue}, 70%, 10%)`;
    g.fillRect(-20, floor, W + 40, H - floor + 20);
    const step = this.pxPerBeat / 2;
    const off = -((beatF * this.pxPerBeat) % step);
    g.save();
    g.beginPath();
    g.rect(0, floor, W, H - floor);
    g.clip();
    for (let x = off - H; x < W + step; x += step) {
      const k = Math.round((x - off) / step);
      g.fillStyle = k % 2 ? `hsla(${(hue + 40) % 360}, 90%, 50%, 0.35)` : `hsla(${(hue + 200) % 360}, 90%, 45%, 0.18)`;
      g.beginPath();
      g.moveTo(x, floor);
      g.lineTo(x + step, floor);
      g.lineTo(x + step - (H - floor), H);
      g.lineTo(x - (H - floor), H);
      g.closePath();
      g.fill();
    }
    g.restore();
    g.strokeStyle = `hsl(${(hue + 60) % 360}, 100%, ${65 + pulse * 20}%)`;
    g.lineWidth = 3;
    g.shadowColor = g.strokeStyle;
    g.shadowBlur = 14;
    g.beginPath();
    g.moveTo(0, floor);
    g.lineTo(W, floor);
    g.stroke();
    g.shadowBlur = 0;
  }

  lanes(g, s, beatF, pulse) {
    const { W, level } = this;
    const solo = s.section === 'solo';
    // Bar lines, so you can feel the bar coming.
    const firstBeat = Math.floor(beatF - this.heroX / this.pxPerBeat);
    const lastBeat = Math.ceil(beatF + (W - this.heroX) / this.pxPerBeat);
    for (let b = firstBeat; b <= lastBeat; b++) {
      const x = this.xAt(b, s.t);
      const isBar = b % BEATS_PER_BAR === 0;
      g.strokeStyle = isBar ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.07)';
      g.lineWidth = isBar ? 2 : 1;
      g.beginPath();
      g.moveTo(x, this.top - this.gap * 0.5);
      g.lineTo(x, this.bottom + this.gap * 0.5);
      g.stroke();
    }
    // The staff: five neon lines, rainbow in a solo.
    for (let i = 0; i < 5; i++) {
      const y = this.stepY(i * 2);
      const c = solo ? `hsl(${(i * 60 + beatF * 40) % 360}, 100%, 65%)` : '#fff4e6';
      g.strokeStyle = c;
      g.globalAlpha = solo ? 0.9 : 0.55;
      g.lineWidth = solo ? 3 : 2;
      g.shadowColor = solo ? c : '#ff3fa4';
      g.shadowBlur = 8;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    g.shadowBlur = 0;
    g.globalAlpha = 1;
    this.clef(g, pulse);
    if (solo) this.soloHints(g, s);
    // The hit line.
    const glow = g.createLinearGradient(this.heroX - 14, 0, this.heroX + 14, 0);
    glow.addColorStop(0, 'rgba(255,255,255,0)');
    glow.addColorStop(0.5, `rgba(255,255,255,${0.25 + pulse * 0.3})`);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = glow;
    g.fillRect(this.heroX - 14, this.top - this.gap * 0.6, 28, this.bottom - this.top + this.gap * 1.2);
  }

  // In a solo, the chord tones glow faintly on every beat ahead: where the
  // sweet notes are.
  soloHints(g, s) {
    const beatF = s.t / this.level.beatSec;
    const end = Math.ceil(beatF + (this.W - this.heroX) / this.pxPerBeat);
    for (let b = Math.ceil(beatF); b <= end; b++) {
      const bar = this.level.bars[Math.floor(b / BEATS_PER_BAR)];
      if (!bar || bar.type !== 'solo') continue;
      const x = this.xAt(b, s.t);
      for (const pc of bar.chord.pcs) {
        for (const m of [60 + pc, 72 + pc]) {
          if (m > 77) continue;
          g.fillStyle = PC_COLOURS[pc];
          g.globalAlpha = 0.3;
          g.beginPath();
          g.arc(x, this.noteY(m), this.R * 0.32, 0, TAU);
          g.fill();
        }
      }
    }
    g.globalAlpha = 1;
  }

  // Ledger lines from the staff down (or up) to a note outside it.
  ledgers(g, x, midi, alpha = 0.8) {
    const st = staffStep(midi);
    for (let k = -2; k >= st; k -= 2) this.ledger(g, x, this.stepY(k), alpha);
    for (let k = 10; k <= st; k += 2) this.ledger(g, x, this.stepY(k), alpha);
  }

  ledger(g, x, y, alpha) {
    g.strokeStyle = `rgba(255, 244, 230, ${alpha})`;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x - this.R * 1.7, y);
    g.lineTo(x + this.R * 1.7, y);
    g.stroke();
  }

  // A treble clef at the left edge, curling round the G line.
  clef(g, pulse) {
    const size = this.gap * 5;
    const x = Math.max(4, this.heroX * 0.3 - size * 0.2);
    g.save();
    g.font = `${Math.round(size)}px "Noto Music", "Apple Symbols", "Segoe UI Symbol", serif`;
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#fff4e6';
    g.globalAlpha = (this.W < 600 ? 0.4 : 0.6) + pulse * 0.25;
    g.shadowColor = '#ff3fa4';
    g.shadowBlur = 12;
    g.fillText('\u{1D11E}', x, this.stepY(-2));
    g.restore();
  }

  // A neon gate at the top of each section: Groovy dives through it and the
  // world changes.
  portals(g, s, beatF) {
    const names = { play: 'PLAY', echo: 'ECHO', solo: 'SOLO', outro: 'FINALE' };
    for (const sec of this.level.sections) {
      const label = names[sec.type];
      if (!label) continue;
      const beat = sec.from * BEATS_PER_BAR;
      const x = this.xAt(beat, s.t) - this.R * 1.6;
      if (beatF >= beat && this.passed !== beat) {
        this.passed = beat;
        this.flash = 0.6;
        this.burst(this.heroX, this.hero.y, '#ffe83a', 14, 1.4);
        this.burst(this.heroX, this.hero.y, '#2ff3e0', 10, 1.2);
      }
      if (x < -80 || x > this.W + 80) continue;
      const cy = this.stepY(3);
      const ry = (this.bottom - this.top) / 2 + this.gap;
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 5; k++) {
        g.strokeStyle = `hsla(${(k * 60 + s.t * 200) % 360}, 100%, 60%, ${0.8 - k * 0.13})`;
        g.lineWidth = 5 - k * 0.6;
        g.beginPath();
        g.ellipse(x, cy, 22 + k * 7, ry + k * 6, 0, 0, TAU);
        g.stroke();
      }
      const swirl = g.createRadialGradient(x, cy, 0, x, cy, ry);
      swirl.addColorStop(0, 'rgba(255,255,255,0.35)');
      swirl.addColorStop(1, 'rgba(140,92,255,0)');
      g.fillStyle = swirl;
      g.beginPath();
      g.ellipse(x, cy, 22, ry, 0, 0, TAU);
      g.fill();
      g.restore();
      g.save();
      g.font = `${Math.round(this.R * 1.1)}px Shrikhand, Righteous, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.lineWidth = 5;
      g.strokeStyle = '#1a0630';
      g.strokeText(label, x, cy - ry - 8);
      g.fillStyle = '#ffe83a';
      g.fillText(label, x, cy - ry - 8);
      g.restore();
    }
  }

  notes(g, s, beatF, pulse) {
    const { W, level, R } = this;
    const minBeat = beatF - (this.heroX + 60) / this.pxPerBeat;
    const maxBeat = beatF + (W - this.heroX + 60) / this.pxPerBeat;
    const states = s.run ? s.run.byId : null;
    for (const n of level.notes) {
      if (n.beat < minBeat) continue;
      if (n.beat > maxBeat) break;
      const x = this.xAt(n.beat, s.t);
      const st = states?.get(n.id);
      if (n.kind === 'call') {
        const y = this.noteY(n.midi);
        const played = n.beat <= beatF;
        g.globalAlpha = played ? 0.35 : 0.8;
        this.ledgers(g, x, n.midi, 0.5);
        this.gem(g, x, y, R * 0.9, PC_COLOURS[n.midi % 12], noteLabel(n.midi), { ring: true });
        g.globalAlpha = 1;
        if (played && beatF - n.beat < 0.5) {
          g.strokeStyle = `rgba(255,255,255,${1 - (beatF - n.beat) * 2})`;
          g.lineWidth = 3;
          g.beginPath();
          g.arc(x, y, R * (1.2 + (beatF - n.beat) * 3), 0, TAU);
          g.stroke();
        }
        continue;
      }
      if (st?.state === 'hit') continue;
      if (n.kind === 'echo') {
        const rev = this.reveals.get(n.id);
        if (st?.state === 'miss' || rev) {
          const y = this.noteY(n.midi);
          g.globalAlpha = 0.6;
          this.gem(g, x, y, R, '#6a5a7a', noteLabel(n.midi), { cross: true });
          g.globalAlpha = 1;
          continue;
        }
        const y = this.midY() + Math.sin(n.beat * 2 + s.t * 3) * 4;
        this.mystery(g, x, y, R * (1 + pulse * 0.08));
        continue;
      }
      const y0 = this.noteY(n.midi);
      if (st?.state === 'miss') {
        const fall = Math.max(0, beatF - n.beat) * 40;
        g.globalAlpha = Math.max(0, 0.6 - fall / 200);
        this.gem(g, x, y0 + fall, R, '#6a5a7a', noteLabel(n.midi), { cross: true });
        g.globalAlpha = 1;
        continue;
      }
      this.ledgers(g, x, n.midi);
      this.gem(g, x, y0, R * (1 + pulse * 0.1), PC_COLOURS[n.midi % 12], noteLabel(n.midi), {});
    }
  }

  gem(g, x, y, r, colour, label, { ring = false, cross = false }) {
    g.save();
    g.translate(x, y);
    if (ring) {
      g.setLineDash([4, 4]);
      g.strokeStyle = colour;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(0, 0, r, 0, TAU);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = colour;
      g.font = `${Math.round(r * 0.95)}px Righteous, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, 0, 1);
      g.restore();
      return;
    }
    // A rounded star-diamond with a glossy core.
    g.shadowColor = colour;
    g.shadowBlur = 16;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU - Math.PI / 2;
      const rr = i % 2 ? r * 0.78 : r * 1.12;
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
    const grad = g.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.1);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, colour);
    grad.addColorStop(1, colour);
    g.fillStyle = grad;
    g.fill();
    g.shadowBlur = 0;
    g.lineWidth = 2.5;
    g.strokeStyle = '#1a0630';
    g.stroke();
    g.fillStyle = '#1a0630';
    g.font = `${Math.round(r * 0.95)}px Righteous, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, 0, 1);
    if (cross) {
      g.strokeStyle = '#ff4d6d';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(-r * 0.7, -r * 0.7); g.lineTo(r * 0.7, r * 0.7);
      g.moveTo(r * 0.7, -r * 0.7); g.lineTo(-r * 0.7, r * 0.7);
      g.stroke();
    }
    g.restore();
  }

  // An echo note: you hear it, you see when, not which.
  mystery(g, x, y, r) {
    g.save();
    g.translate(x, y);
    const grad = g.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.2);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.6, 'rgba(200,150,255,0.7)');
    grad.addColorStop(1, 'rgba(140,92,255,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, r * 1.2, 0, TAU);
    g.fill();
    g.strokeStyle = '#ffffff';
    g.setLineDash([5, 4]);
    g.lineWidth = 2;
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#3a0a6a';
    g.font = `${Math.round(r * 1.1)}px Shrikhand, Righteous, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('?', 0, 2);
    g.restore();
  }

  drawSoloMarks(g, s) {
    for (const m of this.soloMarks) {
      const x = this.xAt(m.beat, s.t);
      if (x < -20 || x > this.W + 20) continue;
      g.save();
      g.translate(x, m.y);
      g.rotate(s.t * 2 + m.beat);
      g.fillStyle = m.colour;
      g.shadowColor = m.colour;
      g.shadowBlur = m.grade === 'sweet' ? 18 : 6;
      const r = m.grade === 'sweet' ? this.R * 0.8 : this.R * 0.5;
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        const rr = i % 2 ? r * 0.45 : r;
        g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      g.closePath();
      g.fill();
      g.restore();
    }
  }

  // Groovy: a disco ball with an afro, shades and a grin.
  heroDraw(g, s, dt, phase, fever) {
    const h = this.hero;
    // Spring towards the lane of the last note.
    const k = 120;
    const d = 14;
    const a = k * (h.target - h.y) - d * h.vy;
    h.vy += a * dt;
    h.y += h.vy * dt;
    h.squash = Math.max(0, h.squash - dt * 4);
    h.mood *= Math.pow(0.2, dt);
    const bob = -Math.abs(Math.sin(phase * Math.PI)) * 6;
    const x = this.heroX;
    const y = h.y + bob;
    const r = this.R * 1.25;

    this.trail.push({ x, y, t: this.now });
    while (this.trail.length && this.now - this.trail[0].t > 0.35) this.trail.shift();
    this.trail.forEach((p, i) => {
      const age = this.now - p.t;
      const px = p.x - age * this.pxPerBeat / this.level.beatSec;
      g.fillStyle = fever ? `hsla(${(i * 25 + this.now * 400) % 360}, 100%, 60%, ${0.5 - age})` : `rgba(255, 220, 255, ${0.35 - age})`;
      g.beginPath();
      g.arc(px, p.y, r * (0.9 - age), 0, TAU);
      g.fill();
    });

    g.save();
    g.translate(x, y);
    const sq = h.squash * 0.25;
    g.scale(1 + sq, 1 - sq);
    // Afro.
    g.fillStyle = '#2a0a3a';
    for (let i = 0; i < 9; i++) {
      const ang = Math.PI + (i / 8) * Math.PI;
      g.beginPath();
      g.arc(Math.cos(ang) * r * 0.95, Math.sin(ang) * r * 0.85 - r * 0.25, r * 0.5, 0, TAU);
      g.fill();
    }
    // Disco ball body.
    const body = g.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.5, fever ? `hsl(${(this.now * 300) % 360}, 90%, 70%)` : '#d9c8ff');
    body.addColorStop(1, '#7a5cc0');
    g.fillStyle = body;
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fill();
    // Mirror tiles.
    g.save();
    g.clip();
    g.strokeStyle = 'rgba(60, 20, 110, 0.35)';
    g.lineWidth = 1;
    for (let i = -3; i <= 3; i++) {
      g.beginPath(); g.moveTo(-r, i * r / 3.5); g.lineTo(r, i * r / 3.5); g.stroke();
      g.beginPath(); g.moveTo(i * r / 3.5 + Math.sin(this.now * 2) * 3, -r); g.lineTo(i * r / 3.5 + Math.sin(this.now * 2) * 3, r); g.stroke();
    }
    g.restore();
    // Shades.
    g.fillStyle = '#12021f';
    g.beginPath();
    g.roundRect(-r * 0.78, -r * 0.3, r * 0.68, r * 0.38, r * 0.15);
    g.roundRect(r * 0.1, -r * 0.3, r * 0.68, r * 0.38, r * 0.15);
    g.fill();
    g.fillRect(-r * 0.15, -r * 0.22, r * 0.3, r * 0.07);
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.fillRect(-r * 0.66, -r * 0.24, r * 0.18, r * 0.06);
    g.fillRect(r * 0.22, -r * 0.24, r * 0.18, r * 0.06);
    // Grin or grimace.
    g.strokeStyle = '#12021f';
    g.lineWidth = 2.5;
    g.beginPath();
    if (h.mood < -0.3) {
      g.arc(0, r * 0.55, r * 0.25, Math.PI * 1.15, Math.PI * 1.85);
    } else {
      g.arc(0, r * 0.2, r * 0.32 + h.mood * r * 0.06, Math.PI * 0.15, Math.PI * 0.85);
    }
    g.stroke();
    g.restore();
  }

  effects(g, dt) {
    g.save();
    this.particles = this.particles.filter((p) => (p.age += dt) < p.life);
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
      const a = 1 - p.age / p.life;
      g.fillStyle = p.colour;
      g.globalAlpha = a;
      g.beginPath();
      if (p.star) {
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * TAU + p.age * 8;
          const rr = i % 2 ? p.size * 0.4 : p.size * 1.4;
          g.lineTo(p.x + Math.cos(ang) * rr, p.y + Math.sin(ang) * rr);
        }
      } else {
        g.arc(p.x, p.y, p.size * a, 0, TAU);
      }
      g.fill();
    }
    this.rings = this.rings.filter((r) => this.now - r.born < 0.45);
    for (const r of this.rings) {
      const age = (this.now - r.born) / 0.45;
      g.globalAlpha = 1 - age;
      g.strokeStyle = r.colour;
      g.lineWidth = 4 * (1 - age) + 1;
      g.beginPath();
      g.arc(r.x, r.y, r.r * (1 + age * 2.5), 0, TAU);
      g.stroke();
    }
    g.restore();
    this.popups = this.popups.filter((p) => this.now - p.born < 0.8);
    for (const p of this.popups) {
      const age = (this.now - p.born) / 0.8;
      g.save();
      g.globalAlpha = 1 - age * age;
      g.translate(p.x, p.y - age * 40);
      const sc = p.size * (1 + Math.max(0, 0.25 - age) * 2);
      g.scale(sc, sc);
      g.rotate(-0.08);
      g.font = '22px Shrikhand, Righteous, sans-serif';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.lineWidth = 5;
      g.strokeStyle = '#1a0630';
      g.strokeText(p.text, 0, 0);
      g.fillStyle = p.colour;
      g.fillText(p.text, 0, 0);
      g.restore();
    }
  }
}
