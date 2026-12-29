import test from 'node:test';
import assert from 'node:assert/strict';
import { burger } from '../lab/js/burger.js';
import { pianissimo } from '../lab/js/pianissimo.js';
import { sail } from '../lab/js/sail.js';
import { duel } from '../lab/js/duel.js';
import { garden } from '../lab/js/garden.js';
import { chord, voicing } from '../lab/js/band.js';
import { guessLayout, keyLabels, layoutFromKey, setLayout } from '../lab/js/input.js';

function start(game, { demo = false, level = 0, midi = false, save = { stars: {}, bank: 0, own: [] } } = {}) {
  const pend = [], log = []; let t = 0, g;
  const env = { demo, level, midi, save, hints: true, click: true, skew: 0, learn() {}, keep() {}, sfx: (n, d = 0) => { assert.ok(d >= 0); log.push(n); }, voice: (i, n, v, d, w = 0) => { assert.ok(n > 20 && n < 115 && v > 0 && d > 0 && w >= 0, `${i} ${n} ${v} ${d}`); },
    keyX: (n) => (n - 36) / 60, pedal: (on) => g.pedal(on), release() {}, press: (n, v, d) => { g.noteOn(n, v, 'bot'); pend.push([t + d, n]); } };
  g = game.create(env);
  const run = (sec, until = () => false) => { const end = t + sec; while (t < end && !until()) { t += 1 / 120; for (let i = pend.length - 1; i >= 0; i--) if (pend[i][0] <= t) g.noteOff(pend.splice(i, 1)[0][1]); if (demo) g.bot(1 / 120); g.update(1 / 120); } };
  return { g, s: g.s, run, log, save, play: (...ns) => ns.forEach((n) => g.noteOn(n, 60, 'midi')), lift: (...ns) => ns.forEach((n) => g.noteOff(n)) };
}
const chordOf = (c, centre = 50) => voicing(chord(c), centre);

test('burger: root, third and fifth serve the order, in any octave', () => {
  const { s, run, play } = start(burger); run(1.2); play(48); run(0.2); assert.equal(s.lock.o.label, 'C'); play(76); run(0.2); play(67); run(1.2); assert.equal(s.served, 1); assert.ok(s.tips > 40);
});
test('burger: a wrong note burns, and a third alone does not start an order', () => {
  const { s, run, play } = start(burger); run(1.2); play(64); run(0.2); assert.equal(s.lock, null); play(60); run(0.2); const left = s.lock.left; play(61); assert.ok(s.lock.left < left - 2); assert.equal(s.burnt, 1);
});
test('burger: an inverted order wants its bass note first', () => {
  const { s, run, play } = start(burger, { level: 4 }); run(1.2); play(60, 64, 67); run(1.2); assert.equal(s.served, 1); run(3, () => s.folk.some((c) => c?.state === 'wait' && c.in > 0.6)); assert.equal(s.folk.find((c) => c?.state === 'wait').o.label, 'C/E');
  play(60, 64, 67); run(0.2); assert.equal(s.lock, null); play(64, 67, 72); run(0.2); assert.equal(s.lock.o.label, 'C/E'); run(1); assert.equal(s.served, 2);
});
test('pianissimo: a MIDI player sets their own softest touch first', () => {
  const { g, s, save } = start(pianissimo, { midi: true }); [20, 24, 21].forEach((v) => g.noteOn(60, v, 'midi')); assert.equal(s.base, 21); assert.equal(save.base, 21); assert.equal(s.step, -1);
});
test('pianissimo: loud notes wake the owl, the pedal hides the cat', () => {
  const { g, s, run } = start(pianissimo); g.noteOn(65, 40); assert.equal(s.step, 0); assert.ok(s.noise < 0.05); g.noteOn(65, 127); g.noteOn(65, 127); run(0.1); assert.equal(s.owl, 'stir'); g.pedal(true); run(3); assert.equal(s.seen, 0); run(1.5); assert.equal(s.owl, 'sleep');
});
test('pianissimo: standing in the light sends you back to the door', () => {
  const { g, s, run } = start(pianissimo); g.noteOn(65, 127); g.noteOn(65, 127); run(2); assert.equal(s.seen, 1); assert.equal(s.step, -1);
});
test('pianissimo: a forte board needs a loud note, legato wants joined notes, staccato short ones', () => {
  const f = start(pianissimo, { level: 4 }); f.g.noteOn(67, 30); assert.equal(f.s.step, -1); f.g.noteOn(67, 100); assert.equal(f.s.step, 0); assert.ok(f.s.noise < 0.05);
  const l = start(pianissimo, { level: 2 }); l.g.noteOn(74, 40); l.g.noteOff(74); l.run(0.5); l.g.noteOn(67, 40); assert.equal(l.s.clean[0].size, 1); l.g.noteOn(69, 40); assert.equal(l.s.clean[0].size, 2);
  const k = start(pianissimo, { level: 3 }); k.g.noteOn(67, 30); k.run(0.8); assert.equal(k.s.clean[0].size, 0);
});
test('sail: notes in time turn gold, the flag chord fills the sail', () => {
  const { s, run, play, lift } = start(sail, { level: 1 }), spb = 60 / 144; run(spb * 5); play(67); assert.equal(s.gold, 1); lift(67); s.wind = 0.2; play(...chordOf('C')); run(0.1); assert.ok(s.wind > 0.95); assert.equal(s.full, 1);
});
test('sail: with no wind the kraken catches up', () => { const { s, run } = start(sail, { level: 1 }); run(20, () => s.hull < 4); assert.equal(s.hull, 3); });
test('duel: the two rhythms never fall on the same beat', () => {
  for (let level = 0; level < 4; level++) { const { s, run } = start(duel, { demo: true, level }); run(4); const at = [0, 1].map((i) => new Set(s.marks.filter((m) => m.i === i).map((m) => m.b.toFixed(2)))); assert.ok(at[0].size > 2 && at[1].size > 2); for (const b of at[0]) assert.ok(!at[1].has(b), `level ${level} beat ${b}`); }
});
test('duel: a fifth on the pulse is a fireball, off the pulse it is nothing', () => {
  const { s, run, play, lift } = start(duel); play(72); play(48); lift(72, 48); run(30, () => s.beat.beat >= 0); assert.ok(s.p[0].human && s.p[1].human); play(48, 55); run(0.08); assert.equal(s.b[0].kind, 'fire'); assert.equal(s.b[0].fit, 2); lift(48, 55);
  run(5, () => s.beat.beat >= 1.5); const n = s.b.length; play(50, 57); run(0.08); assert.equal(s.b.length, n); assert.equal(s.p[0].streak, 0);
});
test('duel: notes outside the chord hit softer', () => {
  const hit = (a, b) => { const { s, run, play, lift } = start(duel); play(72); play(48); lift(72, 48); run(30, () => s.beat.beat >= 0); play(a, b); run(0.08); return s.b[0].dmg; }; assert.ok(hit(48, 55) > hit(50, 57)); assert.ok(hit(50, 57) > hit(49, 56));
});
test('garden: register picks the plant, a held semitone grows brambles, a joined one does not', () => {
  const { s, play, lift, run } = start(garden); play(40, 60, 72); assert.deepEqual(s.plants.map((p) => p.kind).sort(), ['bush', 'flower', 'tree']); lift(60); play(73); lift(72); run(0.4); assert.ok(!s.plants.some((p) => p.kind === 'thorn')); play(74); run(0.4); assert.ok(s.plants.some((p) => p.kind === 'thorn'));
});
test('garden: a rising scale brings songbirds, and silence brings your phrase back', () => {
  const { s, run, save, play, lift } = start(garden); for (const n of [60, 62, 64, 65, 67]) { play(n); run(0.2); lift(n); run(0.05); } assert.ok(save.found.includes('birds')); run(7); assert.ok(s.song);
});
test('every demo reaches its end, on every level', () => {
  for (const game of [burger, pianissimo, sail, duel]) game.levels.forEach((_, level) => { const d = start(game, { demo: true, level }); d.run(420, () => d.s.over); assert.ok(d.s.over, `${game.id} ${level}`); });
});
test('the piano letters follow the keyboard layout', () => {
  assert.equal(guessLayout({ languages: ['fr-FR', 'en'] }), 'AZERTY');
  assert.equal(guessLayout({ languages: ['en-US'], zone: 'Europe/Paris' }), 'AZERTY');
  assert.equal(guessLayout({ languages: ['en-US'], zone: 'America/New_York' }), 'QWERTY');
  assert.equal(guessLayout({ saved: 'QWERTY', languages: ['fr'] }), 'QWERTY');
  assert.equal(layoutFromKey('KeyQ', 'a'), 'AZERTY'); assert.equal(layoutFromKey('KeyQ', 'q'), 'QWERTY'); assert.equal(layoutFromKey('KeyE', 'e'), null);
  setLayout('AZERTY'); assert.deepEqual([48, 50, 59, 60, 62, 64].map((n) => keyLabels.get(n)), ['W', 'X', ',', 'A', 'Z', 'E']); setLayout('QWERTY');
});
