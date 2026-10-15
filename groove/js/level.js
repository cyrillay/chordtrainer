// Groove Quest: the worlds, and the level generator. Pure logic, no DOM and
// no audio, so it can be unit tested.
//
// A level is a song built from a seed: a chord loop, a list of sections
// (intro, play, echo, solo, play, outro) and the notes you have to hit.
// Times are in beats from the top of the song (bar 0, beat 0); four beats
// to a bar. The engine and the judge turn them into seconds.
//
// Sections:
//   intro  the band alone, with a count-in on the last bar
//   play   written notes scroll in: hit each one on time, with the right key
//   echo   call and response: the band plays a short phrase (bar k), you
//          play it back by ear (bar k + 1); you only see the rhythm
//   solo   no notes: improvise in the key, chord tones on the beat score most
//   outro  the band lands the tune

import { CHORD_FORMULAS, NOTE_NAMES, NOTE_DISPLAY } from '../../js/core/theory.js';

export const BEATS_PER_BAR = 4;

// Each world teaches one notion; its stages get faster and busier.
// rhythm: how rich the written rhythms are (0 quarters, 1 eighths,
// 2 syncopation). echoLen: notes per call. density: chance an optional
// note is kept.
export const WORLDS = [
  {
    id: 'w1', name: 'Five Finger Funk', notion: 'Five notes under one hand',
    blurb: 'Thumb on C, one finger per key, up to G. No need to move your hand.',
    hand: 'Right hand', key: 'C', pool: [60, 62, 64, 65, 67],
    stages: [
      { id: '1-1', name: 'Wake the Groove', tempo: 92, rhythm: 0, density: 0.55, echoLen: 2, loop: [['C', 'maj'], ['F', 'maj']], seed: 11 },
      { id: '1-2', name: 'Lava Lamp Shuffle', tempo: 100, rhythm: 1, density: 0.6, echoLen: 3, loop: [['C', 'maj'], ['A', 'min'], ['F', 'maj'], ['G', 'maj']], seed: 23 },
      { id: '1-3', name: 'Prism Boogie', tempo: 108, rhythm: 2, density: 0.7, echoLen: 3, loop: [['A', 'min'], ['F', 'maj'], ['C', 'maj'], ['G', 'maj']], seed: 37 },
    ],
  },
  { id: 'w2', name: 'Pentatonic Planet', notion: 'The pentatonic scale', hand: 'Right hand', soon: true, stages: [] },
  { id: 'w3', name: 'Chord Canyon', notion: 'Triads in the left hand', hand: 'Left hand', soon: true, stages: [] },
  { id: 'w4', name: 'Two-Hand Temple', notion: 'Bass and melody together', hand: 'Both hands', soon: true, stages: [] },
];

export function findStage(id) {
  for (const world of WORLDS) {
    const stage = world.stages.find((s) => s.id === id);
    if (stage) return { world, stage };
  }
  return null;
}

// The song's form, in bars.
export const FORM = [
  ['intro', 2],
  ['play', 8],
  ['echo', 8],
  ['solo', 8],
  ['play', 8],
  ['outro', 2],
];

// Rhythm vocabulary: onsets within one bar, in beats. A '?' onset is
// optional and kept with the stage's density.
const RHYTHMS = [
  [[0, 1, 2, 3], [0, 2], [0, 1, 2], [0, 2, 3], [0, '?1', 2, '?3']],
  [[0, 1, 1.5, 2, 3], [0, 0.5, 1, 2], [0, 1, 2, 2.5, 3], [0, '?0.5', 1, 2, '?3.5']],
  [[0, 1.5, 2, 3], [0, 0.5, 1.5, 3], [0, 0.75, 1.5, 2.5, 3], [0.5, 1, 2, 2.5, 3.5], [0, 1.5, '?2.5', 3, '?3.5']],
];
const ECHO_RHYTHMS = [
  [[0, 2], [0, 1], [1, 2], [0, 3]],
  [[0, 1, 2], [0, 0.5, 1], [0, 2, 2.5], [0, 1, 1.5]],
  [[0, 1.5, 2], [0, 0.5, 1.5], [0, 1, 2.5], [0.5, 1, 2]],
];

// Small seeded RNG (mulberry32), so a stage is the same song every time.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (r, list) => list[Math.floor(r() * list.length)];

export function makeChord([root, quality]) {
  const rootPc = NOTE_NAMES.indexOf(root);
  const f = CHORD_FORMULAS[quality];
  return {
    root: rootPc, quality,
    name: `${NOTE_DISPLAY[root]}${f.suffix}`,
    pcs: f.intervals.map((i) => (rootPc + i) % 12),
  };
}

// Major scale pitch classes of a key.
export function scalePcs(key) {
  const t = NOTE_NAMES.indexOf(key);
  return [0, 2, 4, 5, 7, 9, 11].map((i) => (t + i) % 12);
}

function onsets(r, pattern, density) {
  const out = [];
  for (const o of pattern) {
    if (typeof o === 'string') { if (r() < density) out.push(Number(o.slice(1))); } else out.push(o);
  }
  return out;
}

// Next pitch for a melody: chord tones on strong beats, otherwise mostly
// steps from the last note, always inside the pool.
function nextPitch(r, pool, last, chord, strong) {
  const idx = last == null ? Math.floor(pool.length / 2) : pool.indexOf(last);
  if (strong) {
    const tones = pool.filter((m) => chord.pcs.includes(m % 12));
    if (tones.length) {
      // The chord tone closest to where we are, with a little leap now and then.
      tones.sort((a, b) => Math.abs(a - (last ?? a)) - Math.abs(b - (last ?? b)));
      return r() < 0.75 ? tones[0] : pick(r, tones);
    }
  }
  const moves = [-1, 1, -1, 1, 0, -2, 2];
  let j = idx + pick(r, moves);
  if (j < 0) j = 1;
  if (j >= pool.length) j = pool.length - 2;
  return pool[Math.max(0, j)];
}

// One bar of melody: [{ beat, midi }] with beat relative to the bar.
function melodyBar(r, { pool, chord, rhythm, density, last }) {
  const pattern = pick(r, RHYTHMS[rhythm]);
  const out = [];
  let prev = last;
  for (const b of onsets(r, pattern, density)) {
    const midi = nextPitch(r, pool, prev, chord, b === 0 || b === 2);
    out.push({ beat: b, midi });
    prev = midi;
  }
  return out;
}

// Build the whole song for a stage.
export function buildLevel(stageId, { seed } = {}) {
  const found = findStage(stageId);
  if (!found) throw new Error(`Unknown stage ${stageId}`);
  const { world, stage } = found;
  const r = rng(seed ?? stage.seed);
  const loop = stage.loop.map(makeChord);
  const pool = [...world.pool].sort((a, b) => a - b);

  const bars = [];
  const sections = [];
  for (const [type, len] of FORM) {
    const from = bars.length;
    for (let i = 0; i < len; i++) {
      const index = bars.length;
      // The loop starts on the first bar after the intro.
      const chord = loop[(Math.max(0, index - FORM[0][1]) + loop.length) % loop.length];
      bars.push({ index, type, chord, inSection: i });
    }
    sections.push({ type, from, to: bars.length });
  }

  const notes = [];
  let id = 0;
  const add = (bar, beat, midi, kind, extra = {}) => notes.push({ id: id++, beat: bar * BEATS_PER_BAR + beat, bar, midi, kind, ...extra });

  for (const sec of sections) {
    if (sec.type === 'play') {
      // Two-bar phrases: A, A', B, A'' so the tune sticks, as a hook would.
      const second = sections.filter((s) => s.type === 'play').indexOf(sec) === 1;
      const rhythm = Math.min(2, stage.rhythm + (second ? 1 : 0));
      const density = Math.min(1, stage.density + (second ? 0.15 : 0));
      let last = null;
      const phraseA = [];
      for (let k = 0; k < 2; k++) {
        const m = melodyBar(r, { pool, chord: bars[sec.from + k].chord, rhythm, density, last });
        phraseA.push(m);
        last = m.at(-1)?.midi ?? last;
      }
      const plan = ['A', 'A', 'B', 'A'];
      for (let p = 0; p < plan.length; p++) {
        for (let k = 0; k < 2; k++) {
          const barIdx = sec.from + p * 2 + k;
          if (barIdx >= sec.to) break;
          const chord = bars[barIdx].chord;
          let m;
          if (plan[p] === 'A') {
            // Same rhythm and contour, last note of the phrase bent to the chord.
            m = phraseA[k].map((n) => ({ ...n }));
            const lastNote = m.at(-1);
            if (lastNote && p > 0 && k === 1) lastNote.midi = nextPitch(r, pool, lastNote.midi, chord, true);
          } else {
            m = melodyBar(r, { pool, chord, rhythm, density, last });
          }
          for (const n of m) add(barIdx, n.beat, n.midi, 'play');
          last = m.at(-1)?.midi ?? last;
        }
      }
    } else if (sec.type === 'echo') {
      let phrase = 0;
      for (let b = sec.from; b + 1 < sec.to; b += 2) {
        const rhythm = pick(r, ECHO_RHYTHMS[stage.rhythm]).slice(0, Math.max(2, stage.echoLen));
        let prev = null;
        for (const beat of rhythm) {
          const midi = nextPitch(r, pool, prev, bars[b].chord, beat === 0);
          add(b, beat, midi, 'call', { phrase });
          add(b + 1, beat, midi, 'echo', { phrase });
          prev = midi;
        }
        phrase++;
      }
    }
  }
  notes.sort((a, b) => a.beat - b.beat || a.id - b.id);

  return {
    stageId, worldId: world.id,
    name: stage.name, worldName: world.name,
    key: world.key, keyName: `${NOTE_DISPLAY[world.key]} major`,
    tempo: stage.tempo,
    beatSec: 60 / stage.tempo,
    pool, lanes: pool,
    scale: scalePcs(world.key),
    bars, sections, notes,
    totalBars: bars.length,
  };
}

// Where a note sits on the treble staff, in steps (a line or a space each)
// above the bottom line, E4. C4 is -2 (its ledger line), D4 -1 (just under
// the staff), G4 2 (second line). A sharp sits with the letter below it.
const LETTER = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
export function staffStep(midi) {
  const octave = Math.floor(midi / 12) - 1;
  return (octave - 4) * 7 + LETTER[midi % 12] - 2;
}

export const sectionAt = (level, bar) => level.bars[Math.max(0, Math.min(level.bars.length - 1, bar))];
