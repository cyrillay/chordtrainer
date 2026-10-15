// Groove Quest: the band's parts, bar by bar, as note events. Electro funk:
// four on the floor, a slap-synth bass, offbeat chord stabs, an arpeggiator
// and open hats once you are in fever. Pure logic, so it can be tested; the
// engine (synth.js) turns events into sound.
//
// A bar is 16 steps (sixteenth notes). groove: 0..4, from the judge.
//   0  kick, offbeat hats, bass
//   1  + claps on 2 and 4
//   2  + sixteenth hats, chord stabs
//   3  + arpeggiator
//   4  fever: + open hats, crash, octave pops in the bass

export const STEPS = 16;

const BASS_LOW = 36; // C2

export function bassNote(pc, octave = 0) {
  return BASS_LOW + pc + 12 * octave;
}

// Bass riffs: [step, degree, length in steps]. 'R' root, 'O' octave,
// '5' fifth, '7' flat seventh, 'A' approach to the next root.
const RIFFS = [
  [[0, 'R', 2], [3, 'O', 1], [6, 'R', 1], [8, 'R', 2], [10, '7', 1], [11, 'O', 1], [14, 'A', 2]],
  [[0, 'R', 3], [4, 'R', 1], [6, '5', 1], [7, 'O', 1], [10, 'R', 2], [12, '5', 1], [14, 'A', 1], [15, 'A', 1]],
];

function degree(chord, next, d) {
  const r = chord.root;
  switch (d) {
    case 'O': return bassNote(r, 1);
    case '5': return bassNote((r + 7) % 12);
    case '7': return bassNote((r + 10) % 12);
    case 'A': {
      // A half step under the next root, or the fifth when it stays put.
      const target = bassNote(next.root);
      return next.root === r ? bassNote((r + 7) % 12) : target - 1;
    }
    default: return bassNote(r);
  }
}

// Chord stabs, voiced close from the root up in the octave under middle C,
// so they do not clash with the lead, which lives around C4..G4.
export function stabVoicing(chord) {
  const base = 48 + chord.root;
  const notes = chord.pcs.map((pc) => {
    let m = 48 + pc;
    if (m < base) m += 12;
    return m;
  });
  return notes.sort((a, b) => a - b);
}

export function barEvents({ chord, next = chord, groove = 0, section = 'play', bar = 0, call = false }) {
  const drums = [];
  const bass = [];
  const stabs = [];
  const arp = [];
  const g = section === 'intro' ? Math.min(groove, 1) : groove;

  // Count-in on the last intro bar: four sticks.
  const countIn = section === 'intro' && bar % 2 === 1;

  for (let s = 0; s < STEPS; s += 4) drums.push({ step: s, voice: 'kick', vel: s === 0 ? 1 : 0.85 });
  for (let s = 2; s < STEPS; s += 4) drums.push({ step: s, voice: 'hat', vel: 0.55 });
  if (countIn) for (let s = 0; s < STEPS; s += 4) drums.push({ step: s, voice: 'sticks', vel: 0.9 });
  if (g >= 1) for (const s of [4, 12]) drums.push({ step: s, voice: 'clap', vel: 0.9 });
  if (g >= 2) for (let s = 1; s < STEPS; s += 2) drums.push({ step: s, voice: 'hat', vel: s % 4 === 3 ? 0.35 : 0.2 });
  if (g >= 4) {
    for (const s of [6, 14]) drums.push({ step: s, voice: 'openhat', vel: 0.5 });
    if (bar % 4 === 0) drums.push({ step: 0, voice: 'crash', vel: 0.7 });
  }

  if (section !== 'intro' || bar % 2 === 1) {
    const riff = RIFFS[bar % RIFFS.length];
    for (const [step, d, len] of riff) bass.push({ step, midi: degree(chord, next, d), dur: len, vel: step === 0 ? 1 : 0.8 });
    if (g >= 4) bass.push({ step: 13, midi: bassNote(chord.root, 2), dur: 1, vel: 0.7 });
  }

  // Leave room for the call in echo bars, and for you in a solo.
  const quiet = section === 'echo' && call;
  if (g >= 2 && !quiet) {
    const v = stabVoicing(chord);
    for (const s of section === 'solo' ? [6, 14] : [2, 6, 10, 14]) stabs.push({ step: s, notes: v, dur: 1, vel: 0.7 });
  }
  if (g >= 3 && !quiet && section !== 'solo') {
    const v = stabVoicing(chord).map((m) => m + 24);
    const order = [0, 1, 2, 1];
    for (let s = 0; s < STEPS; s++) arp.push({ step: s, midi: v[order[s % order.length] % v.length], dur: 1, vel: s % 4 === 0 ? 0.8 : 0.5 });
  }
  return { drums, bass, stabs, arp };
}
