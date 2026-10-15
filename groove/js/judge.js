// Groove Quest: the referee. Matches your notes to the level's notes, keeps
// the score, the combo, the groove level and the life bar. Pure logic, no
// DOM and no audio, so it can be unit tested.
//
// Times are in seconds on the song clock (0 = top of bar 0). The caller
// converts MIDI and audio times to it.

import { BEATS_PER_BAR } from './level.js';

// Half-widths of the timing windows, in seconds.
export const WINDOWS = { perfect: 0.05, great: 0.095, good: 0.145 };

export const POINTS = { perfect: 300, great: 200, good: 100, sweet: 120, ok: 40 };

// What each grade is called on screen.
export const GRADE_LABEL = { perfect: 'FUNKY!', great: 'GROOVY', good: 'OK', miss: 'MISS', wrong: 'SOUR', sweet: 'SWEET', ok: 'NICE', sour: 'OUCH' };

export const LIFE_MAX = 100;
export const LIFE = { miss: -10, wrong: -7, sour: -4, hit: 2, sweet: 1 };

// The band gets fuller as your combo grows: each level adds a layer.
export const GROOVE_STEPS = [0, 4, 10, 20, 32];
export const FEVER = GROOVE_STEPS.length - 1;

export function grooveLevel(combo) {
  let g = 0;
  for (let i = 0; i < GROOVE_STEPS.length; i++) if (combo >= GROOVE_STEPS[i]) g = i;
  return g;
}

// Score multiplier: x1 to x4 with the groove, x8 in fever.
export function multiplier(combo) {
  const g = grooveLevel(combo);
  return g >= FEVER ? 8 : Math.max(1, g);
}

export function gradeFor(dt) {
  const a = Math.abs(dt);
  if (a <= WINDOWS.perfect) return 'perfect';
  if (a <= WINDOWS.great) return 'great';
  if (a <= WINDOWS.good) return 'good';
  return null;
}

// Stars and a letter, from accuracy (0..1) and whether you made it.
export function rating(accuracy, alive = true) {
  if (!alive) return { stars: 0, rank: 'F' };
  const stars = accuracy >= 0.93 ? 3 : accuracy >= 0.8 ? 2 : accuracy >= 0.55 ? 1 : 0;
  const rank = accuracy >= 0.97 ? 'S' : accuracy >= 0.9 ? 'A' : accuracy >= 0.8 ? 'B' : accuracy >= 0.65 ? 'C' : 'D';
  return { stars, rank };
}

export class Run {
  constructor(level) {
    this.level = level;
    this.beatSec = level.beatSec;
    this.barSec = level.beatSec * BEATS_PER_BAR;
    // Only 'play' and 'echo' notes are judged; 'call' notes are the band's.
    this.targets = level.notes
      .filter((n) => n.kind !== 'call')
      .map((n) => ({ ...n, time: n.beat * level.beatSec, state: 'pending', grade: null }));
    this.byId = new Map(this.targets.map((n) => [n.id, n]));
    this.cursor = 0;          // first target that may still be pending
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.life = LIFE_MAX;
    this.dead = false;
    this.counts = { perfect: 0, great: 0, good: 0, miss: 0, wrong: 0, sweet: 0, ok: 0, sour: 0 };
    this.soloSlots = new Set();
  }

  get groove() { return grooveLevel(this.combo); }

  barAt(t) { return Math.floor(t / this.barSec); }

  sectionAt(t) {
    const bar = this.barAt(t);
    return this.level.bars[Math.max(0, Math.min(this.level.bars.length - 1, bar))].type;
  }

  addLife(d) {
    if (this.dead) return;
    this.life = Math.max(0, Math.min(LIFE_MAX, this.life + d));
    if (this.life <= 0) this.dead = true;
  }

  bump(points) {
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    const gained = points * multiplier(this.combo);
    this.score += gained;
    return gained;
  }

  breakCombo() { this.combo = 0; }

  // You played `midi` at song time `t`. Returns what happened:
  //   { type: 'hit', grade, target, points }
  //   { type: 'wrong', target }        a wrong key while a note was due
  //   { type: 'solo', grade, points }  sweet / ok / sour, in a solo
  //   { type: 'stray' }                nothing due, not a solo: harmless
  noteOn(midi, t) {
    if (this.dead) return { type: 'stray' };
    const pc = midi % 12;
    const due = [];
    for (let i = this.cursor; i < this.targets.length; i++) {
      const n = this.targets[i];
      if (n.time - t > WINDOWS.good) break;
      if (n.state === 'pending' && Math.abs(n.time - t) <= WINDOWS.good) due.push(n);
    }
    if (due.length) {
      const right = due.filter((n) => n.midi % 12 === pc)
        .sort((a, b) => Math.abs(a.time - t) - Math.abs(b.time - t))[0];
      if (right) {
        const grade = gradeFor(right.time - t);
        right.state = 'hit';
        right.grade = grade;
        right.hitAt = t;
        this.counts[grade]++;
        const points = this.bump(Math.round(POINTS[grade] * (right.kind === 'echo' ? 1.5 : 1)));
        this.addLife(LIFE.hit);
        return { type: 'hit', grade, target: right, points, dt: t - right.time };
      }
      const target = due.sort((a, b) => Math.abs(a.time - t) - Math.abs(b.time - t))[0];
      this.counts.wrong++;
      this.breakCombo();
      this.addLife(LIFE.wrong);
      return { type: 'wrong', target };
    }
    if (this.sectionAt(t) === 'solo') return this.solo(midi, t);
    return { type: 'stray' };
  }

  // Improvising: notes in the key are good, chord tones on an eighth note
  // are sweet, notes outside the key sour. Each eighth note scores once,
  // so mashing does not pay.
  solo(midi, t) {
    const pc = midi % 12;
    const bar = this.level.bars[this.barAt(t)];
    if (!this.level.scale.includes(pc)) {
      this.counts.sour++;
      this.breakCombo();
      this.addLife(LIFE.sour);
      return { type: 'solo', grade: 'sour', points: 0 };
    }
    const eighth = this.beatSec / 2;
    const slot = Math.round(t / eighth);
    if (this.soloSlots.has(slot)) return { type: 'solo', grade: 'ok', points: 0 };
    this.soloSlots.add(slot);
    const onGrid = Math.abs(t - slot * eighth) <= WINDOWS.great;
    const grade = onGrid && bar.chord.pcs.includes(pc) ? 'sweet' : 'ok';
    this.counts[grade]++;
    const points = this.bump(POINTS[grade]);
    this.addLife(grade === 'sweet' ? LIFE.sweet : 0);
    return { type: 'solo', grade, points };
  }

  // Time moves on: every note now out of reach is a miss.
  update(t) {
    const missed = [];
    while (this.cursor < this.targets.length) {
      const n = this.targets[this.cursor];
      if (n.state === 'pending') {
        if (t - n.time <= WINDOWS.good) break;
        n.state = 'miss';
        n.grade = 'miss';
        this.counts.miss++;
        this.breakCombo();
        this.addLife(LIFE.miss);
        missed.push(n);
      }
      this.cursor++;
    }
    return missed;
  }

  get judged() { return this.counts.perfect + this.counts.great + this.counts.good + this.counts.miss; }

  // 0..1. Wrong keys count against you too.
  get accuracy() {
    const c = this.counts;
    const total = c.perfect + c.great + c.good + c.miss + c.wrong * 0.5;
    if (!total) return 1;
    return Math.min(1, (c.perfect + c.great * 0.85 + c.good * 0.55) / total);
  }

  summary() {
    return {
      score: this.score, accuracy: this.accuracy, maxCombo: this.maxCombo,
      counts: { ...this.counts }, alive: !this.dead,
      notes: this.targets.length,
      ...rating(this.accuracy, !this.dead),
    };
  }
}
