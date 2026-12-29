// The beat every rhythm game shares. The game owns the clock; notes are sent a
// little ahead of time with the exact delay, so the band never wobbles.
import { pc } from './util.js';

const AHEAD = 0.14;

export class Beat {
  // onStep(k, delay) runs once per step, `div` steps to the beat.
  constructor({ bpm, bar = 4, div = 4, count = 0, onStep }) { Object.assign(this, { bpm, bar, div, onStep }); this.beat = -count; this.next = Math.ceil(-count * div); }
  get spb() { return 60 / this.bpm; }
  get phase() { return this.beat - Math.floor(this.beat); }
  update(dt) {
    this.beat += dt / this.spb;
    while (this.next / this.div <= this.beat + AHEAD / this.spb) { const k = this.next++; this.onStep?.(k, Math.max(0, (k / this.div - this.beat) * this.spb)); }
  }
  // Seconds from `at` (in beats) to now, for a note played `skew` seconds after the last frame.
  off(at, skew = 0) { return (this.beat - at) * this.spb + skew; }
}

export const QUALITY = { '': [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6], '+': [0, 4, 8], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 'm7♭5': [0, 3, 6, 10] };
const ROOTS = { C: 0, 'C♯': 1, 'D♭': 1, D: 2, 'D♯': 3, 'E♭': 3, E: 4, F: 5, 'F♯': 6, 'G♭': 6, G: 7, 'G♯': 8, 'A♭': 8, A: 9, 'A♯': 10, 'B♭': 10, B: 11 };
export function chord(name) { const m = name.match(/^([A-G][♭♯]?)(.*)$/), root = ROOTS[m[1]], iv = QUALITY[m[2]]; return { name, root, q: m[2], iv, pcs: iv.map((i) => (root + i) % 12) }; }

// The chord tone nearest to a note, for parts that must always fit.
export function near(c, n) { for (let d = 0; d < 7; d++) for (const s of [d, -d]) if (c.pcs.includes(pc(n + s))) return n + s; return n; }
// A close voicing around a centre note.
export const voicing = (c, centre) => c.pcs.map((p) => { let n = p; while (n < centre - 5) n += 12; return n; }).sort((a, b) => a - b);
