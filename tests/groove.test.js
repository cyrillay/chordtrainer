import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORLDS, FORM, buildLevel, findStage, rng, makeChord, scalePcs, staffStep, BEATS_PER_BAR } from '../groove/js/level.js';
import { Run, WINDOWS, LIFE, LIFE_MAX, grooveLevel, multiplier, gradeFor, rating, FEVER } from '../groove/js/judge.js';
import { barEvents, stabVoicing, bassNote, STEPS } from '../groove/js/music.js';

const stageIds = WORLDS.flatMap((w) => w.stages.map((s) => s.id));
const formBars = FORM.reduce((s, [, n]) => s + n, 0);

test('every playable stage builds a song with the full form', () => {
  assert.ok(stageIds.length >= 3);
  for (const id of stageIds) {
    const l = buildLevel(id);
    assert.equal(l.totalBars, formBars);
    assert.deepEqual(l.sections.map((s) => s.type), FORM.map(([t]) => t));
    assert.ok(l.notes.length > 20, id);
  }
});

test('levels are the same song every time (seeded)', () => {
  assert.deepEqual(buildLevel('1-2').notes, buildLevel('1-2').notes);
  assert.notDeepEqual(buildLevel('1-2').notes, buildLevel('1-2', { seed: 999 }).notes);
});

test('notes stay in the pool, in their section, on a sixteenth grid', () => {
  for (const id of stageIds) {
    const l = buildLevel(id);
    const { world } = findStage(id);
    for (const n of l.notes) {
      assert.ok(world.pool.includes(n.midi), `${id} ${n.midi}`);
      assert.equal(Math.floor(n.beat / BEATS_PER_BAR), n.bar);
      assert.equal(n.beat * 4, Math.round(n.beat * 4));
      const type = l.bars[n.bar].type;
      if (n.kind === 'play') assert.equal(type, 'play');
      else assert.equal(type, 'echo');
    }
    // Nothing to play in the intro, the solo or the outro.
    for (const s of l.sections.filter((x) => ['intro', 'solo', 'outro'].includes(x.type))) {
      assert.equal(l.notes.filter((n) => n.bar >= s.from && n.bar < s.to).length, 0);
    }
  }
});

test('echo: each response repeats its call one bar later', () => {
  const l = buildLevel('1-3');
  const calls = l.notes.filter((n) => n.kind === 'call');
  const echoes = l.notes.filter((n) => n.kind === 'echo');
  assert.equal(calls.length, echoes.length);
  assert.ok(calls.length > 0);
  calls.forEach((c, i) => {
    assert.equal(echoes[i].midi, c.midi);
    assert.equal(echoes[i].beat, c.beat + BEATS_PER_BAR);
  });
});

test('strong beats in play sections land on chord tones', () => {
  const l = buildLevel('1-2');
  const strong = l.notes.filter((n) => n.kind === 'play' && n.beat % 4 === 0);
  const fit = strong.filter((n) => l.bars[n.bar].chord.pcs.includes(n.midi % 12));
  // The repeated hook can carry a note over a new chord; most still fit.
  assert.ok(fit.length / strong.length >= 0.6, `${fit.length}/${strong.length}`);
});

test('helpers: chords, scales, rng', () => {
  assert.deepEqual(makeChord(['A', 'min']).pcs, [9, 0, 4]);
  assert.equal(makeChord(['A', 'min']).name, 'Am');
  assert.deepEqual(scalePcs('C'), [0, 2, 4, 5, 7, 9, 11]);
  const a = rng(5);
  const b = rng(5);
  for (let i = 0; i < 5; i++) assert.equal(a(), b());
});

test('notes sit on the treble staff as on a score', () => {
  assert.equal(staffStep(64), 0);    // E4, bottom line
  assert.equal(staffStep(65), 1);    // F4, first space
  assert.equal(staffStep(62), -1);   // D4, just under the staff
  assert.equal(staffStep(60), -2);   // C4, ledger line
  assert.equal(staffStep(67), 2);    // G4, second line
  assert.equal(staffStep(77), 8);    // F5, top line
  assert.equal(staffStep(61), -2);   // C♯4 sits with C
});

// ---- Judge ----

const level = buildLevel('1-1');
const beat = level.beatSec;
const firstPlay = () => level.notes.find((n) => n.kind === 'play');

test('timing windows grade perfect, great, good', () => {
  assert.equal(gradeFor(0.01), 'perfect');
  assert.equal(gradeFor(-0.08), 'great');
  assert.equal(gradeFor(0.13), 'good');
  assert.equal(gradeFor(0.2), null);
});

test('a hit on time scores and builds the combo', () => {
  const run = new Run(level);
  const n = firstPlay();
  const res = run.noteOn(n.midi, n.beat * beat + 0.01);
  assert.equal(res.type, 'hit');
  assert.equal(res.grade, 'perfect');
  assert.equal(run.combo, 1);
  assert.equal(run.score, 300);
});

test('octave does not matter, the key name does', () => {
  const run = new Run(level);
  const n = firstPlay();
  assert.equal(run.noteOn(n.midi + 12, n.beat * beat).type, 'hit');
});

test('a wrong key while a note is due costs life and the combo, the note stays', () => {
  const run = new Run(level);
  const n = firstPlay();
  run.combo = 5;
  const wrongMidi = level.pool.find((m) => m % 12 !== n.midi % 12);
  const res = run.noteOn(wrongMidi, n.beat * beat);
  assert.equal(res.type, 'wrong');
  assert.equal(run.combo, 0);
  assert.equal(run.life, LIFE_MAX + LIFE.wrong);
  assert.equal(run.noteOn(n.midi, n.beat * beat + 0.02).type, 'hit');
});

test('a note that goes by is a miss', () => {
  const run = new Run(level);
  const n = firstPlay();
  assert.deepEqual(run.update(n.beat * beat), []);
  const missed = run.update(n.beat * beat + WINDOWS.good + 0.001);
  assert.equal(missed[0].id, n.id);
  assert.equal(run.counts.miss, 1);
  assert.equal(run.life, LIFE_MAX + LIFE.miss);
});

test('notes when nothing is due outside a solo are harmless', () => {
  const run = new Run(level);
  assert.equal(run.noteOn(61, 0.5).type, 'stray');
  assert.equal(run.life, LIFE_MAX);
});

test('solo: chord tones on the grid are sweet, outside the key sour, mashing scores once', () => {
  const run = new Run(level);
  const solo = level.sections.find((s) => s.type === 'solo');
  const t = solo.from * BEATS_PER_BAR * beat;
  const chord = level.bars[solo.from].chord;
  const tone = 60 + chord.pcs[0];
  assert.equal(run.noteOn(tone, t).grade, 'sweet');
  assert.equal(run.noteOn(tone, t + 0.01).points, 0);          // same eighth
  assert.equal(run.noteOn(61, t + beat).grade, 'sour');         // C♯ in C major
  const offTone = level.scale.map((pc) => 60 + pc).find((m) => !chord.pcs.includes(m % 12));
  assert.equal(run.noteOn(offTone, t + 2 * beat).grade, 'ok');
});

test('echo notes are judged and worth more, calls are not judged', () => {
  const run = new Run(level);
  assert.ok(!run.targets.some((n) => n.kind === 'call'));
  const e = run.targets.find((n) => n.kind === 'echo');
  const res = run.noteOn(e.midi, e.time);
  assert.equal(res.points, 450);
});

test('running out of life ends the run', () => {
  const run = new Run(level);
  run.update(1e9);
  assert.equal(run.dead, true);
  assert.equal(run.summary().alive, false);
  assert.equal(run.summary().stars, 0);
});

test('a perfect run gets three stars and an S', () => {
  const run = new Run(level);
  for (const n of run.targets) run.noteOn(n.midi, n.time);
  run.update(1e9);
  const s = run.summary();
  assert.equal(s.accuracy, 1);
  assert.equal(s.stars, 3);
  assert.equal(s.rank, 'S');
  assert.equal(s.maxCombo, run.targets.length);
});

test('groove levels and multiplier follow the combo', () => {
  assert.equal(grooveLevel(0), 0);
  assert.equal(grooveLevel(4), 1);
  assert.equal(grooveLevel(23), 3);
  assert.equal(grooveLevel(24), FEVER);
  assert.equal(multiplier(0), 1);
  assert.equal(multiplier(9), 2);
  assert.equal(multiplier(40), 8);
  assert.deepEqual(rating(0.95), { stars: 3, rank: 'A' });
  assert.deepEqual(rating(0.5), { stars: 0, rank: 'D' });
});

// ---- Band ----

test('the band gets fuller with the groove', () => {
  const chord = makeChord(['C', 'maj']);
  const count = (g) => {
    const e = barEvents({ chord, groove: g, section: 'play', bar: 1 });
    return e.drums.length + e.bass.length + e.stabs.length + e.arp.length;
  };
  for (let g = 1; g <= FEVER; g++) assert.ok(count(g) > count(g - 1), `groove ${g}`);
  const base = barEvents({ chord, groove: 0, section: 'play' });
  assert.equal(base.drums.filter((d) => d.voice === 'kick').length, 4);
  assert.equal(base.stabs.length, 0);
  for (const e of [...base.drums, ...base.bass]) assert.ok(e.step >= 0 && e.step < STEPS);
});

test('the band leaves room for its call and for your solo', () => {
  const chord = makeChord(['F', 'maj']);
  const call = barEvents({ chord, groove: 3, section: 'echo', call: true });
  assert.equal(call.stabs.length + call.arp.length, 0);
  const solo = barEvents({ chord, groove: 3, section: 'solo' });
  assert.equal(solo.arp.length, 0);
});

test('bass walks to the next root, stabs sit under the lead', () => {
  const c = makeChord(['C', 'maj']);
  const f = makeChord(['F', 'maj']);
  const e = barEvents({ chord: c, next: f, groove: 0, section: 'play', bar: 0 });
  assert.equal(e.bass[0].midi, bassNote(0));
  assert.equal(e.bass.at(-1).midi, bassNote(5) - 1);
  for (const m of stabVoicing(makeChord(['A', 'min']))) assert.ok(m >= 48 && m < 60 + 12);
  assert.ok(stabVoicing(c).every((m) => m < 60));
});
