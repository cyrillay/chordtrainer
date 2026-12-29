import test from 'node:test';
import assert from 'node:assert/strict';
import { burger } from '../lab/js/burger.js';
import { pianissimo } from '../lab/js/pianissimo.js';
import { sail } from '../lab/js/sail.js';
import { duel } from '../lab/js/duel.js';
import { garden } from '../lab/js/garden.js';
import { guessLayout, keyLabels, layoutFromKey, setLayout } from '../lab/js/input.js';

function start(game, demo = false) {
  const pend = []; let t = 0, g;
  const env = { demo, hints: true, sfx() {}, keyX: (n) => (n - 36) / 60, pedal: (on) => g.pedal(on), press: (n, v, d) => { g.noteOn(n, v, 'bot'); pend.push([t + d, n]); } };
  g = game.create(env);
  const run = (sec, until = () => false) => { const end = t + sec; while (t < end && !until()) { t += 1 / 60; for (let i = pend.length - 1; i >= 0; i--) if (pend[i][0] <= t) g.noteOff(pend.splice(i, 1)[0][1]); if (demo) g.bot(1 / 60); g.update(1 / 60); } };
  return { g, s: g.s, run, play: (...ns) => ns.forEach((n) => g.noteOn(n, 60, 'midi')), lift: (...ns) => ns.forEach((n) => g.noteOff(n)) };
}

test('burger: root, third and fifth serve the order, in any octave', () => {
  const { s, run, play } = start(burger); run(1.5); play(48); run(0.2); assert.equal(s.lock.o.name, 'C');
  play(76); run(0.2); play(67); run(1.5); assert.equal(s.served, 1);
});
test('burger: a wrong note burns, and a third alone does not start an order', () => {
  const { s, run, play } = start(burger); run(1); play(64); run(0.2); assert.equal(s.lock, null);
  play(60); run(0.2); const left = s.lock.left; play(61); assert.ok(s.lock.left < left - 2); assert.equal(s.plate.length, 1);
});
test('burger: a whole chord at once, inverted, is accepted', () => {
  const { s, run, play } = start(burger); run(1); play(64, 67, 72); run(1.5); assert.equal(s.served, 1);
});
test('pianissimo: loud notes wake the owl, the pedal hides the cat', () => {
  const { g, s, run } = start(pianissimo); [20, 22, 21].forEach((v) => g.noteOn(60, v)); assert.equal(s.base, 21);
  g.noteOn(60, 20); assert.equal(s.step, 0); assert.ok(s.noise < 0.05);
  g.noteOn(60, 127); g.noteOn(60, 127); run(0.1); assert.equal(s.owl, 'stir'); g.pedal(true); run(3); assert.equal(s.seen, 0); run(1.5); assert.equal(s.owl, 'sleep');
});
test('pianissimo: standing in the light sends you back to the door', () => {
  const { g, s, run } = start(pianissimo); [20, 20, 20].forEach((v) => g.noteOn(60, v)); g.noteOn(60, 127); g.noteOn(60, 127); run(2); assert.equal(s.seen, 1); assert.equal(s.step, -1);
});
test('sail: the flag chord fills the sail, another chord half fills it', () => {
  const a = start(sail); a.play(48, 52, 55); a.run(0.1); assert.ok(a.s.wind > 0.95 && a.s.full);
  const b = start(sail); b.play(50, 53, 57); b.run(0.1); assert.ok(!b.s.full && b.s.wind < 0.61 && b.s.wind > 0.55);
});
test('duel: a fifth is a fireball, a third is a shield', () => {
  const { s, run, play, lift } = start(duel); play(60); play(48); run(4.1); assert.ok(s.p[0].human && s.p[1].human); lift(60, 48);
  play(60, 67); assert.equal(s.b[0].kind, 'fire'); play(48, 52); assert.ok(s.p[0].shield > 0);
});
test('garden: register picks the plant, a semitone grows brambles', () => {
  const { s, play } = start(garden); play(40, 60, 72, 73); assert.deepEqual(s.plants.map((p) => p.kind).sort(), ['bush', 'flower', 'thorn', 'tree']);
});
test('every demo that has an ending reaches it', () => {
  for (const game of [burger, pianissimo, sail, duel]) { const d = start(game, true); d.run(150, () => d.s.over); assert.ok(d.s.over, game.id); }
});
test('the piano letters follow the keyboard layout', () => {
  assert.equal(guessLayout({ languages: ['fr-FR', 'en'] }), 'AZERTY');
  assert.equal(guessLayout({ languages: ['en-US'], zone: 'Europe/Paris' }), 'AZERTY');
  assert.equal(guessLayout({ languages: ['en-US'], zone: 'America/New_York' }), 'QWERTY');
  assert.equal(guessLayout({ saved: 'QWERTY', languages: ['fr'] }), 'QWERTY');
  assert.equal(layoutFromKey('KeyQ', 'a'), 'AZERTY'); assert.equal(layoutFromKey('KeyQ', 'q'), 'QWERTY'); assert.equal(layoutFromKey('KeyE', 'e'), null);
  setLayout('AZERTY'); assert.deepEqual([48, 50, 59, 60, 62, 64].map((n) => keyLabels.get(n)), ['W', 'X', ',', 'A', 'Z', 'E']); setLayout('QWERTY');
});
