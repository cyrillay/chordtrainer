// Duel of the Maestros: two players share one keyboard, split at middle C, and
// one orchestra. Both must follow the metronome, each with a rhythm that locks
// into the other's, on the same chords. Intervals are spells.
import { W, H, F, Fx, TAU, circ, clamp, ease, glow, lerp, line, oval, pc, rect, shape, text, vgrad } from './util.js';
import { Beat, chord, near, voicing } from './band.js';

const SPELL = { 3: 'shield', 4: 'shield', 5: 'spark', 6: 'curse', 7: 'fire', 8: 'shield', 9: 'shield', 12: 'wave' };
const INFO = { // fly: beats from the baton to the target
  shield: { name: 'Shield', iv: '3rd', cost: 8, c: '#7fe3d0' }, spark: { name: 'Spark', iv: '4th', cost: 10, c: '#ffe45e', dmg: 6, fly: 1 }, fire: { name: 'Fireball', iv: '5th', cost: 20, c: '#ff7a3d', dmg: 12, fly: 2 },
  curse: { name: 'Curse', iv: 'Tritone', cost: 24, c: '#c77dff', dmg: 4, fly: 2 }, wave: { name: 'Wave', iv: 'Octave', cost: 42, c: '#5ec8ff', dmg: 24, fly: 3 },
};
const FIFTHS = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'], KEYPC = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5];
const SPELLED = { 0: 'C', 1: 'D♭', 2: 'D', 3: 'E♭', 4: 'E', 5: 'F', 6: 'F♯', 7: 'G', 8: 'A♭', 9: 'A', 10: 'B♭', 11: 'B' };
const DEG = { I: [0, ''], ii: [2, 'm'], iii: [4, 'm'], IV: [5, ''], V: [7, ''], vi: [9, 'm'], V7: [7, '7'], Imaj7: [0, 'maj7'], ii7: [2, 'm7'], vi7: [9, 'm7'] };
const T = 2 / 3; // the swung off-beat

// Each hall has its own groove. `l` and `r` are the pulses of the two players,
// in beats, over a phrase of two bars: together they fill the bar, they never collide.
const HALLS = [
  { name: 'Bandstand', sub: 'March, 88', bpm: 88, key: 0, prog: ['I', 'IV', 'V', 'I', 'vi', 'ii', 'V', 'I'], l: [[0, 2], [0, 2, 3]], r: [[1, 3], [1, 2.5, 3.5]], skill: 0.5, sky: ['#2f5fa8', '#e9a86b'], drums: { kick: [0, 2], snare: [1, 3], hat: [0.5, 1.5, 2.5, 3.5] } },
  { name: 'Tango café', sub: 'Habanera, 100', bpm: 100, key: 9, minor: true, prog: ['vi', 'ii', 'V', 'I', 'IV', 'ii', 'vi', 'V'], l: [[0, 1.5, 3], [0, 1.5, 2]], r: [[1, 2.5, 3.5], [1, 2.5, 3.5]], skill: 0.62, sky: ['#5a1030', '#e0553f'], drums: { kick: [0, 1.5, 3], rim: [2, 3], shaker: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5] } },
  { name: 'Jazz cellar', sub: 'Swing, 126', bpm: 126, key: 5, prog: ['Imaj7', 'vi7', 'ii7', 'V7'], l: [[0, 2 + T], [0, 2]], r: [[1 + T, 3 + T], [1, 3]], skill: 0.74, sky: ['#141c44', '#5f3f8f'], drums: { hat: [0, 1, 1 + T, 2, 3, 3 + T], rim: [1, 3], kick: [0, 2] } },
  { name: 'Grand opera', sub: 'Finale, 116', bpm: 116, key: 2, prog: ['I', 'V', 'vi', 'iii', 'IV', 'I', 'ii', 'V7'], l: [[0, 1.5, 3], [0, 1, 2.5]], r: [[1, 2.5, 3.5], [0.5, 2, 3.5]], skill: 0.86, sky: ['#2b0a2e', '#f4b65f'], drums: { kick: [0, 2], snare: [1, 3], tambourine: [0.5, 1.5, 2.5, 3.5] } },
];
const PERFECT = 0.065, GOOD = 0.15, GATHER = 0.045, HP = 140;

export const duel = {
  id: 'duel', title: 'Duel of the Maestros', trains: 'Intervals, rhythm and harmony', accent: '#ffcf5a', ground: '#7a1230', beat: true, poster: 3,
  line: 'Two conductors, one keyboard, one metronome. Every interval is a spell.',
  levels: HALLS.map((h) => ({ name: h.name, sub: h.sub })),
  how: ['Left player below middle C, right player above. A ghost takes an empty side.', 'Play when your notes reach the ring. The two rhythms lock together.', 'One note on the beat gives breath. Two notes cast: 3rd shield, 4th spark, 5th fireball, tritone curse, octave wave. The full chord heals.', 'Bright keys are the notes of the chord. Fit the harmony and hit harder.'],
  keyColor: (n) => (n < 60 ? '#e0442e' : '#3d7be0'),
  create(env) {
    const hall = HALLS[env.level] || HALLS[0], fx = new Fx();
    const mk = (i) => ({ i, x: i ? 760 : 200, hp: HP, mana: 45, held: new Set(), buf: [], bufT: 0, shield: -9, curse: -9, cast: 0, hurt: 0, human: false, wins: 0, streak: 0, best: 0, hit: 0, seen: 0, plan: null, col: i ? '#3d7be0' : '#e0442e', dark: i ? '#1f3f86' : '#8c1c18', name: i ? 'Right hand' : 'Left hand' });
    const s = { t: 0, p: [mk(0), mk(1)], b: [], marks: [], round: 1, key: hall.key, state: env.demo ? 'count' : 'join', wait: 0, blend: 0, over: null, beat: null, flash: 0 };
    const K = () => KEYPC.indexOf((hall.key + (s.round - 1) * 7) % 12), tonic = () => KEYPC[K()] + (hall.minor ? 3 : 0);
    const names = () => hall.prog.map((d) => { const [iv, q] = DEG[d]; return chord(SPELLED[(tonic() + iv) % 12] + q); });
    let chords = names(); const at = (beat) => chords[((Math.floor(beat / 4) % chords.length) + chords.length) % chords.length];
    const scale = (n) => [0, 2, 4, 5, 7, 9, 11].includes(pc(n - tonic()));
    const mark = (p, beat) => s.marks.find((m) => m.i === p.i && Math.abs(m.b - beat) < 0.01);
    const layer = () => (s.blend > 75 ? 3 : s.blend > 45 ? 2 : s.blend > 18 ? 1 : 0);
    const later = (beat) => Math.max(0, (beat - s.beat.beat) * s.beat.spb);

    // ---- the orchestra
    const onStep = (k, delay) => { // twelve steps to the beat: straight and swung grooves both fit
      const b = k / 12, bar = ((b % 4) + 4) % 4, on = (list) => list?.some((x) => Math.abs(x - bar) < 0.04);
      if (k % 12 === 0 && (env.click || b < 0) && s.state !== 'join') env.sfx(Math.abs(bar) < 0.01 ? 'tick2' : 'tock', delay);
      if (b < 0 || s.state !== 'play') return; const c = at(b), L = layer();
      for (const name of Object.keys(hall.drums)) if ((L > 0 || name === 'kick') && on(hall.drums[name])) env.sfx(name, delay);
      const root = 36 + ((c.root + 12 - 4) % 12) + 4 - 12 + 12, five = root + c.iv[2];
      if (hall.name === 'Jazz cellar') { if (k % 12 === 0) env.voice('bass', [root, root + c.iv[1], five, root + 9][bar | 0], 80, s.beat.spb * 0.9, delay); } else if (on(hall.l[0])) env.voice('bass', bar < 0.1 ? root : bar < 2.1 ? five : root, 84, s.beat.spb * 0.6, delay);
      if (on(hall.r[0])) voicing(c, 62).forEach((n) => env.voice(hall.name === 'Jazz cellar' ? 'epiano' : 'pizz', n, 48, 0.16, delay));
      if (L >= 2 && k % 48 === 0) voicing(c, 67).forEach((n) => env.voice('strings', n, 52, s.beat.spb * 3.8, delay));
      if (L >= 3 && k % 24 === 0) env.voice('brass', near(c, 72 + [0, 4, 7, 4][(b / 2) % 4 | 0]), 60, s.beat.spb * 1.4, delay);
    };
    const start = () => { chords = names(); s.beat = new Beat({ bpm: hall.bpm + (s.round - 1) * 4, div: 12, count: 4, onStep }); s.marks = []; s.b = []; s.made = 0; s.state = 'count'; s.p.forEach((p) => { p.hp = HP; p.mana = 45; p.shield = p.curse = -9; p.plan = null; }); };
    start(); if (!env.demo) s.state = 'join';
    const grow = () => { while (s.made < Math.floor(s.beat.beat) + 9) { const bar = Math.floor(s.made / 4) % 2; [hall.l, hall.r].forEach((pat, i) => pat[bar].forEach((x) => s.marks.push({ i, b: s.made + x, state: '' }))); s.made += 4; } };

    // ---- playing
    const judge = (p, skew) => { // nearest pulse of this player
      let best = null; for (const m of s.marks) if (m.i === p.i && !m.state) { const o = s.beat.off(m.b, skew); if (!best || Math.abs(o) < Math.abs(best.o)) best = { m, o }; } return best && Math.abs(best.o) <= GOOD ? best : null;
    };
    const resolve = (p) => {
      const ns = [...new Set(p.buf.map((x) => x.n))].sort((a, b) => a - b), j = p.buf[0].j; p.buf = [];
      const c = at(j ? j.m.b : s.beat.beat), inChord = ns.filter((n) => c.pcs.includes(pc(n))).length, fit = inChord === ns.length ? 2 : ns.every(scale) ? 1 : 0, y = 178;
      if (!j) { p.streak = 0; s.blend = Math.max(0, s.blend - 5); fx.say('Off the beat', p.x, y, '#e8b9c0', 19, { weight: 600 }); return; }
      const perfect = Math.abs(j.o) <= PERFECT; j.m.state = perfect ? 'perfect' : 'good'; j.m.t = s.t; p.hit++; p.streak++; p.best = Math.max(p.best, p.streak); p.cast = 1;
      const twin = s.marks.filter((m) => m.i !== p.i && Math.abs(m.b - j.m.b) < 2.1 && m.state && m.state !== 'miss').length; s.blend = clamp(s.blend + (perfect ? 4 : 2.5) + (twin ? 2.5 : 0) + fit * 1.2 - (fit ? 0 : 7), 0, 100);
      if (!fit) { fx.say('Sour note', p.x, y - 24, '#ffb0a0', 19, { weight: 600 }); env.sfx('buzz'); }
      const word = perfect ? 'Perfect' : j.o < 0 ? 'Early' : 'Late'; fx.say(word, p.i ? 632 : 328, 436, perfect ? '#ffe45e' : '#f0d8d0', 17, { weight: 700, life: 0.7 });
      const gain = (perfect ? 9 : 6) + fit * 2.5; const iv = ns.length === 2 ? ns[1] - ns[0] : 0, kind = SPELL[iv];
      if (ns.length === 1 || (ns.length === 2 && !kind)) { p.mana = Math.min(100, p.mana + gain + 5); echo(p, 'note', j.m.b); return; }
      if (ns.length >= 3) { if (fit === 2 && p.mana >= 30) { p.mana -= 30; const h = perfect ? 16 : 11; p.hp = Math.min(HP, p.hp + h); fx.say(`Full chord +${h}`, p.x, y, '#9df0b4', 26, { weight: 700, stroke: '#2a0612', lw: 6 }); fx.burst(p.x, 330, 18, ['#9df0b4', '#fff'], { grav: -120 }); echo(p, 'chord', j.m.b); } else p.mana = Math.min(100, p.mana + gain); return; }
      const o = INFO[kind], cost = o.cost * (s.beat.beat < p.curse ? 1.5 : 1);
      if (p.mana < cost) { fx.say('Out of breath', p.x, y, '#ffd7d7', 20, { weight: 600 }); p.mana = Math.min(100, p.mana + gain); return; }
      p.mana = Math.min(100, p.mana - cost + (perfect ? 5 : 2)); const pow = (perfect ? 1.25 : 1) * [0.5, 1, 1.35][fit] * (layer() === 3 ? 1.2 : 1);
      fx.say(o.name + (fit === 2 ? ' · in harmony' : ''), p.x, y, o.c, 24, { weight: 700, stroke: '#2a0612', lw: 6 }); echo(p, kind, j.m.b);
      if (kind === 'shield') { p.shield = j.m.b + 1.6 + fit * 0.3; p.shieldAt = j.m.b; env.sfx('shield'); return; }
      s.b.push({ kind, from: p.i, b0: Math.max(j.m.b, s.beat.beat), b1: j.m.b + o.fly, dmg: o.dmg * pow, fit });
    };
    // The orchestra answers every spell with notes of the current chord, in time.
    const echo = (p, kind, b) => {
      const c = at(b), base = voicing(c, p.i ? 76 : 57), up = [...base, base[0] + 12], inst = p.i ? 'bell' : 'brass', step = hall.name === 'Jazz cellar' ? 1 / 3 : 0.25, run = { note: 0, shield: 2, spark: 3, fire: 4, curse: 3, wave: 6, chord: 4 }[kind];
      for (let k = 1; k <= run; k++) env.voice(inst, kind === 'curse' ? up[(run - k) % up.length] - 12 : up[(k - 1) % up.length] + (k > 4 ? 12 : 0), 44 + k * 4, 0.2, later(b + k * step));
    };
    const land = (b) => {
      const foe = s.p[1 - b.from], o = INFO[b.kind], x = foe.x, y = 290, c = at(b.b1); env.sfx('timp'); voicing(c, 55).forEach((n) => env.voice('brass', n, b.kind === 'wave' ? 88 : 62, 0.3));
      if (s.beat.beat < foe.shield && b.kind !== 'curse') {
        fx.burst(x + (foe.i ? -70 : 70), y, 18, ['#7fe3d0', '#fff']); env.sfx('block');
        if (b.b1 - foe.shieldAt < 1.05 && !b.back) { fx.say('Sent back!', x, 214, '#fff', 27, { weight: 700, stroke: '#2a0612', lw: 6 }); s.b.push({ ...b, from: foe.i, b0: b.b1, b1: b.b1 + o.fly, back: true }); foe.shield = -9; return; }
        if (b.kind !== 'wave') { fx.say('Blocked', x, 214, '#7fe3d0', 22, { weight: 700 }); return; } b.dmg *= 0.35;
      }
      foe.hp -= b.dmg; foe.hurt = 1; fx.shake = Math.min(14, b.dmg * 0.6); fx.burst(x, y, 24, [o.c, '#fff'], { up: 60 }); fx.say(`-${Math.round(b.dmg)}`, x, 236, '#fff', 34, { font: F.stage, stroke: '#8c1c18', lw: 8 }); if (b.kind === 'wave') env.sfx('boom');
      if (b.kind === 'curse') { foe.curse = b.b1 + 8; fx.say('Cursed: spells cost more', x, 262, '#d9a3ff', 19, { weight: 700, stroke: '#2a0612', lw: 5 }); }
    };
    // ---- the ghost follows the same rules: its pulses, its half, the chord
    const ghost = (p) => {
      const m = s.marks.find((k) => k.i === p.i && !k.state && k.b > s.beat.beat - 0.28); if (!m) return;
      if (p.plan?.b !== m.b) { const k = env.demo ? 0.93 : hall.skill + (s.round - 1) * 0.04; p.plan = { b: m.b, go: Math.random() < k * 0.9 + 0.1, late: (Math.random() - 0.5) * 2 * (env.demo ? 0.05 : lerp(0.17, 0.06, k)) }; }
      const q = p.plan; if (!q.go || q.done || (s.beat.beat - q.b) * s.beat.spb < q.late) return; q.done = true;
      const c = at(q.b), foe = s.p[1 - p.i], lo = p.i ? 62 : 45, tones = []; for (let n = lo; n < lo + 21 && (p.i || n < 60); n++) if (c.pcs.includes(pc(n))) tones.push(n);
      const inc = s.b.find((b) => b.from !== p.i && b.kind !== 'curse' && b.b1 > q.b && b.b1 - q.b < 1.7), smart = Math.random() < (env.demo ? 0.8 : hall.skill), top = p.i ? 86 : 59;
      const pair = (iv) => { const f = tones.filter((n) => n + iv <= top && c.pcs.includes(pc(n + iv))); if (f.length) return f[Math.floor(Math.random() * f.length)]; const g2 = []; for (let n = lo; n + iv <= top; n++) if (scale(n) && scale(n + iv)) g2.push(n); return g2.length ? g2[Math.floor(Math.random() * g2.length)] : null; };
      let want = null; if (inc && smart && p.mana > 9) want = [3, 4]; else if (p.hp < 90 && p.mana > 42 && Math.random() < 0.4) want = 'chord'; else if (p.mana > 58 && Math.random() < 0.55) want = [12]; else if (p.mana > 34 && s.beat.beat > foe.curse && Math.random() < 0.14) want = [6]; else if (p.mana > 26 && Math.random() < 0.7) want = [7]; else if (p.mana > 14 && Math.random() < 0.5) want = [5];
      const len = s.beat.spb * 0.45, v = 62 + Math.random() * 16; if (want === 'chord') { voicing(c, p.i ? 70 : 52).forEach((n) => env.press(n, v, len * 2)); return; }
      if (want) for (const iv of want.sort(() => Math.random() - 0.5)) { const n = pair(iv); if (n !== null) { env.press(n, v, len); env.press(n + iv, v, len); return; } }
      env.press(tones[(Math.floor(q.b * 2) + p.i) % tones.length], v - 6, len);
    };
    return {
      s,
      noteOn(n, v, src) {
        if (s.over) return; const p = s.p[n < 60 ? 0 : 1];
        if (src !== 'bot' && !p.human && !env.demo) { p.human = true; env.sfx('ding'); if (s.state === 'join') { s.state = 'count'; s.beat.beat = -8; s.beat.next = -96; } if (s.state !== 'play') return; }
        if (s.state !== 'play' && !(s.state === 'count' && s.beat.beat > -0.4)) return; p.held.add(n);
        const j = p.buf.length ? null : judge(p, env.skew); if (j && src !== 'bot') env.learn(j.o); if (!p.buf.length) p.bufT = GATHER; p.buf.push({ n, j });
      },
      noteOff(n) { s.p[n < 60 ? 0 : 1].held.delete(n); }, pedal() {}, bot() {},
      tint(n) { if (!env.hints || s.state === 'join') return null; const c = at(Math.max(0, s.beat.beat + 0.3)); if (c.pcs.includes(pc(n))) return { color: n < 60 ? '#ff8b70' : '#7fb0ff', label: pc(n) === c.root ? SPELLED[c.root] : '•' }; return scale(n) ? null : { color: '#8d8691' }; },
      update(dt) {
        s.t += dt; fx.update(dt); if (s.over || s.state === 'join') return; if (s.state === 'end') { s.wait += dt; s.beat.beat += dt / s.beat.spb; if (s.wait > 2.6) { if (s.p.some((p) => p.wins >= 2)) finish(); else { s.round++; start(); } } decay(dt); return; }
        s.beat.update(dt); grow(); if (s.state === 'count' && s.beat.beat >= 0) s.state = 'play'; const now = s.beat.beat; decay(dt);
        for (const m of s.marks) if (!m.state && s.beat.off(m.b) > GOOD + 0.05 + Math.max(0, -env.skew)) { m.state = 'miss'; m.t = s.t; s.p[m.i].seen++; s.p[m.i].streak = 0; s.blend = Math.max(0, s.blend - 2); } else if (m.state && m.state !== 'miss' && !m.count) { m.count = true; s.p[m.i].seen++; }
        s.marks = s.marks.filter((m) => m.b > now - 3);
        for (const p of s.p) { if (p.buf.length && (p.bufT -= dt) <= 0) resolve(p); if (env.demo || !p.human) ghost(p); }
        for (const b of s.b) if (now >= b.b1 && !b.done) { b.done = true; land(b); } for (const a of s.b) for (const b of s.b) if (a.from < b.from && a.kind === b.kind && !a.done && !b.done && Math.abs(pos(a) - (1 - pos(b))) < 0.05) { a.done = b.done = true; fx.burst(480, 290, 26, ['#fff', INFO[a.kind].c]); env.sfx('block'); fx.say('Clash!', 480, 330, '#fff', 28, { font: F.stage }); }
        s.b = s.b.filter((b) => !b.done); const dead = s.p.find((p) => p.hp <= 0);
        if (dead) { dead.hp = 0; const w = s.p[1 - dead.i]; w.wins++; s.state = 'end'; s.wait = 0; s.b = []; fx.shake = 14; env.sfx('boom'); env.sfx('cheer', 0.3); const c = chord(SPELLED[(tonic() + (hall.minor ? 9 : 0)) % 12] + (hall.minor ? 'm' : '')); [48, 60, 67].forEach((ce) => voicing(c, ce).forEach((n) => env.voice('brass', n, 74, 1.6))); }
      },
      draw(g) {
        const ph = s.beat.phase, pulse = Math.max(0, 1 - ph * 3); g.save(); if (fx.shake) g.translate(Math.sin(s.t * 80) * fx.shake, Math.cos(s.t * 70) * fx.shake * 0.5);
        g.fillStyle = vgrad(g, 0, 400, hall.sky[0], hall.sky[1]); g.fillRect(-20, -20, W + 40, 440); scenery(g, pulse);
        for (const p of s.p) shape(g, `M${p.x - 30} -10 L${p.x + 30} -10 L${p.x + 120} 440 L${p.x - 120} 440Z`, `rgba(255,240,200,${0.1 + 0.05 * layer()})`);
        g.fillStyle = vgrad(g, 392, H, '#b87038', '#3f1d14'); g.fillRect(-20, 392, W + 40, 160); for (let i = -9; i <= 9; i++) line(g, [[W / 2 + i * 52, 392], [W / 2 + i * 96, H]], 'rgba(60,25,10,.4)', 3); for (const p of s.p) oval(g, p.x, 420, 118, 18, 'rgba(255,240,200,.35)');
        metronome(g, 480, 446); s.p.forEach((p) => { p.shieldOn = s.beat.beat < p.shield; p.cursed = s.beat.beat < p.curse; maestro(g, p); }); s.b.forEach((b) => bolt(g, b)); curtain(g); fx.draw(g); g.restore(); hud(g);
      },
    };
    function decay(dt) { for (const p of s.p) { p.cast = Math.max(0, p.cast - dt * 2.6); p.hurt = Math.max(0, p.hurt - dt * 2.4); if (s.state === 'play') p.mana = Math.min(100, p.mana + dt * 3); } }
    function finish() {
      const w = s.p.find((p) => p.wins >= 2), me = s.p.filter((p) => p.human), solo = me.length === 1, you = solo ? me[0] : null, acc = (p) => Math.round(100 * p.hit / Math.max(1, p.seen)); env.sfx('win');
      s.over = { title: solo ? (w === you ? 'Bravo, maestro!' : 'The ghost takes the bow') : `${w.i ? 'Blue' : 'Red'} maestro wins`, lines: [...(solo ? [you] : s.p).map((p) => `${solo ? 'You were' : p.name} in time ${acc(p)}% of the time, best streak ${p.best}`), `${Math.max(...s.p.map((p) => p.wins))} rounds to ${Math.min(...s.p.map((p) => p.wins))}`], stars: solo ? (w === you ? 1 + (acc(you) >= 65 ? 1 : 0) + (s.p[1 - you.i].wins === 0 ? 1 : 0) : 0) : undefined };
    }
    function pos(b) { return clamp((s.beat.beat - b.b0) / Math.max(0.2, b.b1 - b.b0)); }
    function scenery(g, pulse) {
      const r = 128 + pulse * 5;
      if (env.level === 0) { circ(g, 480, 250, r, '#ffe0a0'); shape(g, 'M300 400 v-120 l180 -86 l180 86 v120z', '#7c3b4a'); shape(g, 'M280 286 l200 -100 l200 100z', '#a84b52'); for (let i = 0; i < 6; i++) rect(g, 316 + i * 62, 286, 12, 114, 0, '#f3dcc0'); for (let i = 0; i < 9; i++) { shape(g, `M${40 + i * 110} 0 l26 34 l26 -34z`, ['#ffcf5a', '#7fe3d0', '#ff8b70'][i % 3]); } }
      else if (env.level === 1) { circ(g, 480, 230, r, '#ffb35a'); [[250, 190], [410, 230], [590, 200], [720, 240]].forEach(([x, h], i) => { rect(g, x - 60, 400 - h, 124, h, 0, ['#40102c', '#58163a', '#4a1230', '#63203c'][i]); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) rect(g, x - 44 + a * 36, 420 - h + b * 52, 20, 28, [10, 10, 0, 0], (a + b + i) % 3 ? '#2b0a1e' : '#ffcf5a'); }); line(g, [[140, 130], [330, 172], [520, 150], [700, 176], [830, 126]], '#2b0a1e', 3); for (let i = 0; i < 8; i++) { const x = 190 + i * 82, y = 146 + Math.sin(i * 1.7) * 13; glow(g, x, y, 24 + pulse * 10, '#ffd98a', 0.8); circ(g, x, y, 6, '#fff0c8'); } }
      else if (env.level === 2) { for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) rect(g, 150 + i * 76 + (j % 2) * 38, 120 + j * 42, 72, 38, 3, 'rgba(20,12,50,.35)'); shape(g, 'M330 400 q-6 -150 60 -160 q20 -64 100 -40 q90 6 96 90 q40 20 40 110z', '#0d0a24'); for (let i = 0; i < 8; i++) rect(g, 392 + i * 22, 322, 19, 12, 1, '#efe9ff'); glow(g, 622, 196, 90 + pulse * 20, '#c58bff', 0.6); text(g, 'Jazz', 622, 196, 58, '#ffd9f4', { font: F.stage }); }
      else { circ(g, 480, 250, 152 + pulse * 5, '#f4b65f'); circ(g, 480, 250, r, '#f9cf86'); for (let i = 0; i < 9; i++) { const x = 130 + i * 88, h = 60 + ((i * 47) % 80); shape(g, `M${x - 40} 400 v-${h} l40 -34 l40 34 v${h}z`, '#4b1238'); if (i % 2) rect(g, x - 8, 400 - h + 14, 16, 22, [8, 8, 0, 0], '#f4b65f'); } }
    }
    function metronome(g, x, y) {
      const a = Math.sin((s.beat.beat + 0.5) * Math.PI) * 0.5, idle = s.state === 'join'; shape(g, `M${x - 44} ${y + 24} L${x - 22} ${y - 108} h44 L${x + 44} ${y + 24}Z`, '#6e3420', '#1d0813', 5); shape(g, `M${x - 26} ${y + 4} L${x - 13} ${y - 94} h26 L${x + 26} ${y + 4}Z`, '#f3dcb0', '#1d0813', 3); for (let i = 0; i < 6; i++) line(g, [[x - 5, y - 84 + i * 14], [x + 5, y - 84 + i * 14]], '#a07a50', 2);
      g.save(); g.translate(x, y + 2); g.rotate(idle ? 0.2 : a); line(g, [[0, 0], [0, -128]], '#1d0813', 5); rect(g, -10, -96, 20, 22, 3, '#ffcf5a', '#1d0813', 3); g.restore(); rect(g, x - 50, y + 14, 100, 14, 4, '#4b2114', '#1d0813', 4);
    }
    function curtain(g) {
      for (const d of [0, 1]) { g.save(); if (d) { g.translate(W, 0); g.scale(-1, 1); } for (let i = 0; i < 4; i++) shape(g, `M${i * 24 - 14} -10 h30 q6 200 -${8 + i * 9} 300 q-6 90 -${i * 4} 160 h-30z`, i % 2 ? '#a3152f' : '#c81f3c'); shape(g, 'M-10 300 q50 12 78 -14 l-2 14 q-30 22 -76 14z', '#ffcf5a'); g.restore(); }
      for (let i = 0; i < 8; i++) shape(g, `M${i * 120 - 4} -10 h128 q-10 66 -64 66 q-54 0 -64 -66z`, i % 2 ? '#a3152f' : '#c81f3c', '#ffcf5a', 4);
    }
    function maestro(g, p) {
      const d = p.i ? -1 : 1, dead = p.hp <= 0; g.save(); g.translate(p.x - d * p.hurt * 16, 420 + (dead ? 8 : 0)); g.scale(d, 1); if (dead) g.rotate(-1.35); g.lineJoin = 'round'; g.lineCap = 'round'; const br = Math.sin(s.t * 2.6 + p.i) * 2, O = '#1d0813', c = p.hurt > 0.6 ? '#fff' : p.col;
      shape(g, `M-26 -130 Q-84 -60 -${76 + Math.sin(s.t * 3) * 6} -4 L-10 -8 L10 -130Z`, p.dark, O, 5); line(g, [[-14, -40], [-18, 0]], O, 17); line(g, [[14, -40], [18, 0]], O, 17); line(g, [[-20, -1], [-4, -1]], O, 9); line(g, [[16, -1], [34, -1]], O, 9);
      shape(g, `M-32 -34 C-40 -100 -34 ${-138 + br} 0 ${-138 + br} C34 ${-138 + br} 40 -100 32 -34 Q0 -22 -32 -34Z`, c, O, 5); shape(g, `M-10 ${-134 + br} L0 -86 L12 ${-134 + br}Z`, '#fff', O, 3); shape(g, `M0 ${-126 + br} l-13 -8 v16z M0 ${-126 + br} l13 -8 v16z`, '#ffcf5a', O, 3); [-70, -54].forEach((y) => circ(g, 4, y, 3.5, '#ffcf5a'));
      const a = -0.5 - ease(p.cast) * 0.9 - 0.28 * Math.max(0, 1 - s.beat.phase * 2.2), hx = 26 + Math.cos(a) * 46, hy = -108 + Math.sin(a) * 46; line(g, [[24, -112], [hx, hy]], O, 21); line(g, [[24, -112], [hx, hy]], c, 13); line(g, [[hx, hy], [hx + Math.cos(a + 0.5) * 48, hy + Math.sin(a + 0.5) * 48]], '#fff4dc', 5); circ(g, hx, hy, 9, '#ffd9b5', O, 4); if (p.cast > 0) glow(g, hx + Math.cos(a + 0.5) * 48, hy + Math.sin(a + 0.5) * 48, 50, '#fff4c4', p.cast);
      line(g, [[-24, -112], [-48, -84], [-34, -62]], O, 20); line(g, [[-24, -112], [-48, -84], [-34, -62]], c, 12);
      const y = -168 + br; circ(g, 0, y, 33, '#ffd9b5', O, 5); if (p.i) { shape(g, `M-34 ${y + 6} C-60 ${y - 50} -20 ${y - 62} 0 ${y - 48} C30 ${y - 66} 52 ${y - 34} 28 ${y - 14} C6 ${y - 26} -16 ${y - 20} -20 ${y + 12}Z`, '#f3efe6', O, 5); } else { shape(g, `M-34 ${y - 14} h68 l-6 -12 h-56z M-24 ${y - 26} l-4 -46 h54 l-4 46z`, '#2a1622', O, 5); rect(g, -25, y - 40, 50, 11, 0, '#ffcf5a'); shape(g, `M2 ${y + 13} q12 -10 28 2 q-14 8 -28 -2z`, '#5b2a1a', O, 2); }
      const bad = p.hurt > 0.3 || dead; if (bad) [6, 22].forEach((e) => { line(g, [[e - 5, y - 6], [e + 5, y + 3]], O, 4); line(g, [[e + 5, y - 6], [e - 5, y + 3]], O, 4); }); else { [7, 22].forEach((e) => oval(g, e, y - 2, 4, 6, O)); line(g, [[0, y - 14], [12, y - 11]], O, 4); line(g, [[17, y - 11], [28, y - 15]], O, 4); } if (p.i) line(g, [[8, y + 16], [22, y + 14]], O, 4);
      if (p.shieldOn) { const q = clamp((p.shield - s.beat.beat) * 3); g.globalAlpha = q; circ(g, 8, -108, 104, 'rgba(127,227,208,.22)', '#7fe3d0', 6); circ(g, 8, -108, 92, null, 'rgba(255,255,255,.6)', 2); g.globalAlpha = 1; }
      if (p.cursed) for (let i = 0; i < 5; i++) { const q = s.t * 2 + i / 5 * TAU; g.save(); g.translate(Math.cos(q) * 58, -120 + Math.sin(q) * 22); g.scale(d, 1); text(g, i % 2 ? '♭' : '♯', 0, 0, 30, '#d9a3ff', { font: F.serif, weight: 700 }); g.restore(); } g.restore();
    }
    function bolt(g, b) {
      const o = INFO[b.kind], k = pos(b), a = s.p[b.from], z = s.p[1 - b.from], d = b.from ? -1 : 1, x = lerp(a.x + d * 70, z.x - d * 50, k), y = b.kind === 'wave' ? 330 : 290 - Math.sin(k * Math.PI) * (b.kind === 'curse' ? 70 : 34); if (Math.random() < 0.8) fx.p.push({ x, y: y + (Math.random() - 0.5) * 24, vx: -d * 60, vy: 0, grav: 0, size: 5, life: 0.4, t: 0, color: o.c });
      if (b.kind === 'wave') { glow(g, x, y, 130, o.c, 0.5); g.save(); g.translate(x, 412); g.scale(d, 1); shape(g, 'M-90 0 Q-60 -120 10 -150 Q56 -150 60 -108 Q36 -122 24 -96 Q18 -46 66 0Z', o.c, '#fff', 5); shape(g, 'M-50 0 Q-30 -70 6 -100', null, 'rgba(255,255,255,.7)', 5); g.restore(); return; }
      const r = { spark: 13, fire: 22, curse: 19 }[b.kind] * (b.fit === 2 ? 1.25 : b.fit ? 1 : 0.75); glow(g, x, y, r * 4, o.c, 0.75); g.save(); g.translate(x, y); g.rotate(-0.35 + Math.sin(k * 14) * 0.25); line(g, [[r * 0.85, 0], [r * 0.85, -r * 2.7]], '#fff', 5); if (b.kind === 'spark') line(g, [[r * 0.85, -r * 2.7], [r * 2, -r * 1.7]], '#fff', 6); oval(g, 0, 0, r * 1.15, r * 0.85, o.c, '#fff', 4); g.restore();
    }
    function strip(g, p) { // the pulses of one player roll towards the metronome
      const d = p.i ? 1 : -1, ring = 480 + d * 92, y = 462, x0 = p.i ? ring - 26 : 14; rect(g, x0, y - 21, 480 - 92 + 12, 42, 21, 'rgba(22,6,16,.86)', p.col, 3); const now = s.beat.beat, bx = (b) => ring + d * (b - now) * 82;
      g.save(); g.beginPath(); g.roundRect(x0, y - 21, 400, 42, 21); g.clip(); for (let b = Math.max(0, Math.ceil(now - 0.4)); b < now + 5; b++) line(g, [[bx(b), y - (b % 4 ? 7 : 19)], [bx(b), y + (b % 4 ? 7 : 19)]], b % 4 ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.6)', 2);
      for (const m of s.marks) if (m.i === p.i && m.state !== 'perfect' && m.state !== 'good') { const x = bx(m.b), near2 = clamp(1 - Math.abs(m.b - now)); if (m.state === 'miss') { circ(g, x, y, 9, '#5a3a44'); continue; } oval(g, x, y, 13 + near2 * 3, 11 + near2 * 3, p.i ? '#7fb0ff' : '#ff8b70', '#fff', 3); } g.restore();
      const hitM = s.marks.filter((m) => m.i === p.i && m.t && s.t - m.t < 0.3 && m.state !== 'miss').at(-1); if (hitM) { const q = (s.t - hitM.t) / 0.3; g.globalAlpha = 1 - q; circ(g, ring, y, 18 + q * 26, null, hitM.state === 'perfect' ? '#ffe45e' : '#fff', 6); g.globalAlpha = 1; } circ(g, ring, y, 18, null, '#fff', 4);
    }
    function hud(g) {
      s.p.forEach((p) => { const x = p.i ? W - 386 : 26, y = 66, al = p.i ? 'right' : 'left', tx = p.i ? x + 356 : x + 4; rect(g, x, y, 360, 24, 12, '#1d0813', '#ffcf5a', 3); const w = 352 * clamp(p.hp / HP); if (w > 8) rect(g, p.i ? x + 4 : x + 356 - w, y + 4, w, 16, 8, p.col); rect(g, x + (p.i ? 0 : 100), y + 30, 260, 12, 6, '#1d0813'); const m = 256 * p.mana / 100; if (m > 5) rect(g, p.i ? x + 2 : x + 358 - m, y + 32, m, 8, 4, p.cursed ? '#c77dff' : '#7fe3d0'); text(g, env.demo || p.human ? p.name : 'Ghost', tx, y + 41, 17, '#fff', { weight: 600, align: al, stroke: '#1d0813', lw: 4 }); for (let i = 0; i < 2; i++) circ(g, p.i ? x + 12 + i * 24 : x + 348 - i * 24, y + 58, 8, i < p.wins ? '#ffcf5a' : '#1d0813', '#ffcf5a', 2.5); });
      const cx = 480, cy = 98, now = s.beat.beat, c = at(Math.max(0, now)), nx = at(Math.max(0, now) + 4), k = K(); circ(g, cx, cy, 74, '#1d0813', '#ffcf5a', 4); g.beginPath(); g.arc(cx, cy, 74, -Math.PI / 2, -Math.PI / 2 + TAU * s.blend / 100); g.strokeStyle = '#7fe3d0'; g.lineWidth = 7; g.stroke();
      FIFTHS.forEach((q, i) => { const a = i / 12 * TAU - Math.PI / 2, on = i === (hall.minor ? KEYPC.indexOf(tonic() % 12) : k); if (on) circ(g, cx + Math.cos(a) * 58, cy + Math.sin(a) * 58, 12, '#ffcf5a'); text(g, q, cx + Math.cos(a) * 58, cy + Math.sin(a) * 58 + 1, on ? 15 : 12, on ? '#1d0813' : '#b98d9b', { weight: 700 }); });
      if (s.state !== 'join') { text(g, c.name, cx, cy - 2, c.name.length > 3 ? 28 : 38, '#fff', { weight: 700 }); text(g, `then ${nx.name}`, cx, cy + 26, 14, '#ffcf5a', { weight: 600 }); }
      const L = layer(); if (L && s.state === 'play') text(g, ['', 'Together', 'In harmony', 'Tutti!'][L], cx, 192, L === 3 ? 28 : 20, '#7fe3d0', { font: L === 3 ? F.stage : F.sans, weight: L === 3 ? '' : 700, stroke: '#1d0813', lw: 5 });
      s.p.forEach((p) => strip(g, p)); const chips = [...Object.values(INFO).map((o) => [o.iv, o.name, o.c, o.cost]), ['Chord', 'Heal', '#9df0b4', 30]]; chips.forEach(([a, b, col, cost], i) => { const x = 92 + i * 155, ok = s.p.some((p) => p.human && p.mana >= cost) || env.demo; g.globalAlpha = ok ? 1 : 0.5; rect(g, x - 74, 494, 148, 34, 17, 'rgba(29,8,19,.9)', col, 2.5); text(g, a, x - 60, 512, 17, col, { weight: 700, align: 'left' }); text(g, b, x + 60, 512, 15, '#fff', { weight: 600, align: 'right' }); g.globalAlpha = 1; });
      if (s.state === 'join') { rect(g, 230, 196, 500, 118, 14, 'rgba(29,8,19,.94)', '#ffcf5a', 3); text(g, 'Who is playing?', cx, 232, 34, '#ffcf5a', { font: F.stage }); text(g, 'Play a note on your side of middle C', cx, 266, 20, '#fff', { weight: 600 }); text(g, 'An empty side is played by a ghost', cx, 291, 17, '#d9b7c0', { weight: 600 }); }
      if (s.state === 'count') { const n = Math.floor(now) + 5; text(g, `Round ${s.round}`, cx, 218, 40, '#ffcf5a', { font: F.stage, stroke: '#1d0813', lw: 10 }); text(g, n > 0 ? String(n) : s.p.every((p) => p.human) ? 'Both ready' : 'Second player? Play a note', cx, 296, n > 0 ? 90 : 26, '#fff', { font: n > 0 ? F.stage : F.sans, weight: n > 0 ? '' : 700, stroke: '#1d0813', lw: n > 0 ? 14 : 7 }); }
      if (s.state === 'end') { const w = s.p.find((p) => p.hp > 0) || s.p[0]; text(g, `${w.i ? 'Blue' : 'Red'} takes the round`, cx, 250, 44, '#ffcf5a', { font: F.stage, stroke: '#1d0813', lw: 12 }); }
    }
  },
};
