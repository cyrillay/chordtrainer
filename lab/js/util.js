// Small drawing and maths helpers shared by the five prototypes.
// Every game draws on a 960 x 540 stage.
export const W = 960, H = 540, TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => 1 - (1 - clamp(t)) ** 3;
export const back = (t) => { t = clamp(t) - 1; return 1 + 2.7 * t ** 3 + 1.7 * t ** 2; };
export const pc = (n) => ((n % 12) + 12) % 12;

// Seeded random, so a demo or a poster always looks the same.
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export function mix(a, b, t, alpha = 1) {
  const A = hex(a), B = hex(b);
  return `rgba(${A.map((v, i) => Math.round(lerp(v, B[i], clamp(t)))).join(',')},${alpha})`;
}

function paint(g, fill, stroke, lw) {
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 2; g.stroke(); }
}
export function rect(g, x, y, w, h, r, fill, stroke, lw) { g.beginPath(); g.roundRect(x, y, w, h, r); paint(g, fill, stroke, lw); }
export function circ(g, x, y, r, fill, stroke, lw) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); paint(g, fill, stroke, lw); }
export function oval(g, x, y, rx, ry, fill, stroke, lw, rot = 0) { g.beginPath(); g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); paint(g, fill, stroke, lw); }
export function shape(g, d, fill, stroke, lw) { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 2; g.stroke(p); } }
export function line(g, pts, stroke, lw = 2) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
export function vgrad(g, y0, y1, ...cols) { const l = g.createLinearGradient(0, y0, 0, y1); cols.forEach((c, i) => l.addColorStop(i / (cols.length - 1), c)); return l; }
export function glow(g, x, y, r, color, a = 1) {
  const l = g.createRadialGradient(x, y, 0, x, y, r);
  l.addColorStop(0, mix(color, color, 0, a)); l.addColorStop(1, mix(color, color, 0, 0));
  g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2);
}

export const F = {
  diner: '"Lilita One", "Arial Rounded MT Bold", system-ui, sans-serif',
  serif: '"Cormorant Garamond", Georgia, serif',
  stage: 'Limelight, Georgia, serif',
  sans: '"Josefin Sans", "Avenir Next", system-ui, sans-serif',
};
export function text(g, s, x, y, size, color, { font = F.sans, align = 'center', weight = '', stroke, lw = 4 } = {}) {
  g.font = `${weight} ${size}px ${font}`; g.textAlign = align; g.textBaseline = 'middle';
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.lineJoin = 'round'; g.strokeText(s, x, y); }
  g.fillStyle = color; g.fillText(s, x, y);
}

// Particles and floating words.
export class Fx {
  constructor() { this.p = []; this.w = []; this.shake = 0; }
  burst(x, y, n, color, { speed = 160, grav = 300, size = 4, life = 0.7, up = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, s = speed * (0.3 + Math.random() * 0.7);
      this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - up, grav, size: size * (0.5 + Math.random()), life, t: 0, color: Array.isArray(color) ? color[i % color.length] : color });
    }
  }
  say(s, x, y, color, size = 24, opts = {}) { this.w = this.w.filter((o) => Math.abs(o.x - x) > 90 || Math.abs(o.y - y) > 20); this.w.push({ s, x, y, color, size, t: 0, life: 1.3, ...opts }); }
  update(dt) {
    for (const p of this.p) { p.t += dt; p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    for (const w of this.w) { w.t += dt; }
    this.p = this.p.filter((p) => p.t < p.life); this.w = this.w.filter((w) => w.t < w.life);
    this.shake = Math.max(0, this.shake - dt * 30);
  }
  draw(g) {
    for (const p of this.p) { g.globalAlpha = 1 - p.t / p.life; circ(g, p.x, p.y, p.size, p.color); }
    for (const w of this.w) {
      const k = w.t / w.life; g.globalAlpha = 1 - k ** 3;
      text(g, w.s, w.x, w.y - 34 * ease(k), w.size * back(Math.min(1, w.t * 6)), w.color, w);
    }
    g.globalAlpha = 1;
  }
}

// Timed actions for the demo players.
export class Script {
  constructor() { this.t = 0; this.q = []; }
  at(delay, fn) { this.q.push({ t: this.t + delay, fn }); }
  update(dt) { this.t += dt; const due = this.q.filter((a) => a.t <= this.t); this.q = this.q.filter((a) => a.t > this.t); due.sort((a, b) => a.t - b.t).forEach((a) => a.fn()); }
  get idle() { return !this.q.length; }
}

export const NOTE = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

// Where a key sits on the keyboard, as a fraction of its width.
const WHITE = [0, 0.6, 1, 1.6, 2, 3, 3.6, 4, 4.6, 5, 5.6, 6];
export const isBlack = (n) => [1, 3, 6, 8, 10].includes(pc(n));
export const whitePos = (n) => Math.floor(n / 12) * 7 + WHITE[pc(n)];
export function keyX(n, [lo, hi]) { const a = whitePos(lo), b = whitePos(hi) + 1; return clamp((whitePos(n) + (isBlack(n) ? 0.4 : 0.5) - a) / (b - a), 0.01, 0.99); }
