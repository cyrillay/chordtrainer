// Blue Note Burger: every chord is a burger. Root = bun, third = patty,
// fifth = cheese, seventh = salad. The kitchen band plays the chord you cook.
import { W, H, F, Fx, Script, circ, clamp, ease, line, oval, pc, rect, rng, shape, text, vgrad, NOTE } from './util.js';
import { Beat, chord, voicing } from './band.js';

const PIECE = { 0: 'bun', 3: 'chicken', 4: 'beef', 6: 'blue', 7: 'cheddar', 8: 'chili', 10: 'lettuce', 11: 'tomato' };
const COLOR = { bun: '#e79a3c', chicken: '#f3c14f', beef: '#8a4326', blue: '#7fa6d9', cheddar: '#ffb31a', chili: '#e8462b', lettuce: '#68b32e', tomato: '#e2402f' };
const TALL = { bun: 26, chicken: 20, beef: 22, blue: 10, cheddar: 9, chili: 10, lettuce: 13, tomato: 13 };
const LABEL = { bun: 'Root', beef: 'Major 3rd', chicken: 'Minor 3rd', cheddar: '5th', blue: '♭5', chili: '♯5', lettuce: '♭7', tomato: 'Major 7th' };
// Each day's orders follow real progressions, so a good service sounds like a tune.
const DAYS = [
  { name: 'Opening day', sub: 'Major chords', bpm: 96, max: 30, orders: 'C F G C D G F C', menu: ['bun', 'beef', 'cheddar'] },
  { name: 'Chicken night', sub: 'Major and minor', bpm: 100, max: 27, orders: 'Am F C G Em Am Dm G C Am', ear: [6], menu: ['bun', 'beef', 'chicken', 'cheddar'] },
  { name: 'Full salad', sub: 'Sevenths', bpm: 104, max: 28, orders: 'Dm7 G7 Cmaj7 Fmaj7 Em7 A7 Dm7 G7 Cmaj7 Am7', vip: [5], ear: [8], menu: ['bun', 'beef', 'chicken', 'cheddar', 'lettuce', 'tomato'] },
  { name: 'Cheese week', sub: 'Dim, aug, m7♭5', bpm: 104, max: 27, orders: 'Bdim C G+ C Bm7♭5 E7 Am D7 G+ Cmaj7 F♯m7♭5 Fmaj7', vip: [6], ear: [7, 10], menu: ['bun', 'beef', 'chicken', 'cheddar', 'blue', 'chili', 'lettuce', 'tomato'] },
  { name: 'Upside down', sub: 'Inversions', bpm: 104, max: 28, orders: 'C C/E F G/B Am F/A G C/G Dm7 G7/B C/E F', vip: [7], flip: true, menu: ['bun', 'beef', 'chicken', 'cheddar', 'lettuce'] },
  { name: 'Jazz rush', sub: 'Everything, faster', bpm: 124, max: 21, orders: 'Dm7 G7 Cmaj7 Gm7 C7 Fmaj7 Fm7 B♭7 E♭maj7 Dm7♭5 G+ Cm7 A♭maj7 G7/B Cm7 F7/A', vip: [4, 11], ear: [6, 12], menu: ['bun', 'beef', 'chicken', 'cheddar', 'blue', 'chili', 'lettuce', 'tomato'] },
];
const order = (label) => { const [name, bass] = label.split('/'), c = chord(name); return { label, name, root: c.root, root0: name.match(/^[A-G][♭♯]?/)[0], tones: c.iv, bass: bass ? chord(bass).root : c.root, c }; };
const SEATS = [345, 575, 805];
const FOLK = [['#ff7a59', 'cap'], ['#4cb7a5', 'bow'], ['#f2c230', 'hair'], ['#9b7be0', 'horn'], ['#ef7fb0', 'cap'], ['#5b9be6', 'hair']];
const OUT = '#3a1a14';

function piece(g, kind, x, y, sq = 1, top = false) {
  g.save(); g.translate(x, y); g.scale(1 + (1 - sq) * 0.5, sq); g.lineJoin = 'round'; const c = COLOR[kind];
  if (kind === 'bun' && !top) { rect(g, -72, -26, 144, 26, [8, 8, 20, 20], c, OUT, 3.5); rect(g, -64, -24, 128, 6, 3, '#ffd999'); }
  else if (kind === 'bun') {
    shape(g, 'M-74 0 C-78 -48 -40 -60 0 -60 C40 -60 78 -48 74 0 Z', c, OUT, 3.5); shape(g, 'M-58 -20 C-54 -42 -30 -50 -8 -51', null, '#ffcf86', 6);
    [[-30, -40], [2, -48], [32, -38], [-8, -30], [48, -22], [20, -22], [-44, -20]].forEach(([a, b], i) => oval(g, a, b, 5, 3, '#fff0cf', null, 0, i));
  } else if (kind === 'beef') { rect(g, -76, -22, 152, 22, 11, c, OUT, 3.5); [-50, -22, 8, 38].forEach((a) => line(g, [[a, -16], [a + 14, -7]], '#5b2615', 4)); }
  else if (kind === 'chicken') { shape(g, 'M-72 -2 C-84 -14 -66 -24 -50 -19 C-36 -26 -18 -18 -4 -21 C16 -27 30 -17 48 -21 C70 -25 84 -10 70 -2 C40 3 -40 3 -72 -2Z', c, OUT, 3.5); [-48, -20, 6, 30, 54].forEach((a, i) => circ(g, a, -9 - (i % 2) * 4, 3, '#c98a22')); }
  else if (kind === 'cheddar' || kind === 'blue' || kind === 'chili') {
    shape(g, 'M-76 -9 L76 -9 L70 0 L44 1 L30 17 L14 1 L-24 1 L-42 12 L-56 1 L-72 0 Z', c, OUT, 3.5);
    if (kind !== 'cheddar') [-52, -28, 0, 26, 52].forEach((a) => circ(g, a, -4, 3, kind === 'blue' ? '#2f4f8f' : '#7d1410'));
  } else if (kind === 'lettuce') { let d = 'M-82 -4'; for (let i = 0; i < 9; i++) d += ` q9 ${i % 2 ? 14 : -4} 18 0`; shape(g, `${d} L74 -13 L-74 -13 Z`, c, OUT, 3.5); line(g, [[-60, -9], [60, -9]], '#a7dc5e', 3); }
  else { rect(g, -70, -13, 66, 13, 6, c, OUT, 3.5); rect(g, 4, -13, 66, 13, 6, c, OUT, 3.5); [-54, -36, -18, 20, 38, 56].forEach((a) => oval(g, a, -6, 3, 2, '#ffd08a')); }
  g.restore();
}

export const burger = {
  id: 'burger', title: 'Blue Note Burger', trains: 'Chord tones', accent: '#ff5a3c', ground: '#5a1622', poster: 3,
  line: 'Every chord is a burger. Root for the bun, third for the patty, fifth for the cheese.',
  levels: DAYS.map((d) => ({ name: d.name, sub: d.sub })),
  how: ['Play the root of an order to lay its bun, then the third, the fifth, the seventh.', 'One note at a time, or the whole chord. A wrong note burns.', 'On C/E, start with E: the burger is built from the bass up.', 'Six in a row starts a frenzy. Spend your tips on the kitchen.'],
  shop: [{ id: 'stools', name: 'Soft stools', text: 'Customers wait longer', cost: 600 }, { id: 'extinguisher', name: 'Extinguisher', text: 'First burnt note of a burger forgiven', cost: 1200 }, { id: 'neon', name: 'Neon sign', text: 'Tips worth a third more', cost: 2000 }, { id: 'heart', name: 'Free fries', text: 'One more heart', cost: 3000 }],
  create(env) {
    const day = DAYS[env.level] || DAYS[0], fx = new Fx(), sc = new Script(), r = rng(5 + env.level), own = (id) => env.save.own?.includes(id), base = day.orders.split(' '), list = (env.level === 5 ? base : [...base, ...base]).map(order), hearts = own('heart') ? 4 : 3;
    const s = { t: 0, next: 0, wait: 0.4, folk: [null, null, null], lock: null, plate: [], played: new Set(), buf: [], bufT: 0, plateX: SEATS[1], tips: 0, combo: 0, best: 0, served: 0, left: 0, burnt: 0, hearts, n: 0, topIn: -1, over: null, slip: false, frenzy: 0, groove: 0, chord: list[0].c, free: 0 };
    // the band: bass and electric piano follow the burger being cooked
    const beat = new Beat({ bpm: day.bpm, div: 6, onStep(k, delay) {
      const b = ((k % 24) + 24) % 24, c = s.lock?.o.c || s.chord, root = 36 + ((c.root + 8) % 12) + 4 - 0, hot = s.frenzy > 0; if (s.over) return;
      if (b % 6 === 0) { env.voice('bass', b === 12 ? root + c.iv[2] : b === 18 ? root + c.iv[1] : root, 74, beat.spb * 0.8, delay); env.sfx('hat', delay); }
      if (b % 6 === 4) env.sfx('hat', delay); if (b === 0 || b === 12 || (hot && b === 10)) env.sfx('kick', delay); if (b === 6 || b === 18) env.sfx(hot ? 'snare' : 'brush', delay);
      if (b === 4 || b === 16 || (hot && b === 22)) voicing(c, 60).forEach((n) => env.voice('epiano', n, 40, beat.spb * 0.5, delay));
    } });
    const spawn = () => {
      const seat = s.folk.indexOf(null); if (seat < 0 || s.next >= list.length) return; const o = list[s.next]; if (s.folk.some((c) => c && c.o.bass === o.bass)) return;
      const i = s.next++, kind = day.vip?.includes(i % base.length) ? 'vip' : day.ear?.includes(i % base.length) ? 'ear' : 'plain', max = day.max * (own('stools') ? 1.3 : 1) * (kind === 'ear' ? 1.3 : 1);
      const c = { o, seat, kind, max, left: max, in: 0, look: FOLK[s.n++ % FOLK.length], state: 'wait', t: 0 }; s.folk[seat] = c; if (kind === 'ear') hum(c, 0.5);
    };
    const hum = (c, d = 0) => { c.o.tones.forEach((iv, i) => env.voice('flute', 60 + c.o.root + iv, 74, 0.34, d + i * 0.26)); c.o.tones.forEach((iv) => env.voice('flute', 60 + c.o.root + iv, 62, 0.8, d + c.o.tones.length * 0.26 + 0.05)); };
    const reset = () => { s.lock = null; s.plate = []; s.played.clear(); s.topIn = -1; };
    const say = (t, x, y, col, size) => fx.say(t, x, y, col, size, { font: F.diner, stroke: OUT, lw: 6 });
    const add = (n) => {
      const c = s.lock, iv = pc(n - c.o.root); if (s.played.has(iv)) return; if (!c.o.tones.includes(iv)) { burn(c); return; }
      s.played.add(iv); const last = s.plate.at(-1); s.plate.push({ kind: PIECE[iv], y: -300 - (last && last.y < 0 ? Math.max(0, -240 - last.y) + 60 : 0), v: 200, sq: 1, name: NOTE[pc(n)] });
      if (s.played.size === c.o.tones.length) { s.topIn = 0.3; c.state = 'ready'; c.groove = Math.abs(beat.off(Math.round(beat.beat + env.skew / beat.spb), env.skew)) < 0.09; }
    };
    const burn = (c) => { env.sfx('burn'); fx.burst(s.plateX, 440, 16, ['#555', '#888', '#333'], { grav: -160, size: 9, life: 0.9 }); if (own('extinguisher') && s.free !== c) { s.free = c; say('Saved!', s.plateX + 112, 420, '#cfe9ff', 26); return; } say('Burnt!', s.plateX + 112, 420, '#fff', 26); c.left -= c.max * (c.kind === 'ear' ? 0.06 : 0.12); s.combo = 0; s.frenzy = 0; s.burnt++; if (c.kind === 'ear') hum(c, 0.35); };
    const settle = () => { // decide which order the first notes belong to
      const ns = s.buf.sort((a, b) => a - b), pcs = ns.map(pc); s.buf = []; const waiting = s.folk.filter((c) => c && c.state === 'wait' && c.in > 0.5), fit = (c) => pcs.filter((p) => c.o.tones.includes(pc(p - c.o.root))).length;
      const c = waiting.filter((x) => pcs[0] === x.o.bass || (x.o.bass === x.o.root && pcs.includes(x.o.root))).sort((a, b) => fit(b) - fit(a))[0];
      if (!c) { say(day.flip ? 'Start with the bass note' : 'Bun first: play a root', W / 2 + 100, 420, '#ffe9c9', 23); env.sfx('fizz'); return; }
      if (c.kind === 'vip' && fit(c) < c.o.tones.length) { say('All at once, please!', SEATS[c.seat], 330, '#ffe14d', 24); env.sfx('buzz'); return; }
      s.lock = c; env.sfx('sizzle'); [c.o.bass, ...pcs.filter((p) => p !== c.o.bass).sort((a, b) => pc(a - c.o.bass) - pc(b - c.o.bass))].forEach((p) => add(p));
    };
    const serve = () => {
      const c = s.lock, quick = c.left / c.max; s.combo++; s.best = Math.max(s.best, s.combo); s.served++; if (s.combo && s.combo % 6 === 0) { s.frenzy = 14; say('Frenzy! Double tips', 575, 300, '#ffe14d', 44); env.sfx('cheer'); }
      const tip = Math.round((40 + 80 * quick) * (1 + 0.15 * Math.min(8, s.combo - 1)) * (c.kind === 'plain' ? 1 : 2) * (s.frenzy > 0 ? 2 : 1) * (own('neon') ? 1.33 : 1)) + (c.groove ? 25 : 0); s.tips += tip; if (c.groove) { s.groove++; say('In the groove +25', SEATS[c.seat], 300, '#9ff2e4', 22); }
      c.state = 'eat'; c.t = 0; c.meal = s.plate.map((p) => p.kind); s.chord = c.o.c; env.sfx('ding'); env.sfx('cash', 0.1); say(`+${tip}`, SEATS[c.seat], 130, '#ffe14d', 36); fx.burst(SEATS[c.seat], 230, 18, ['#ffe14d', '#ff5a3c', '#fff'], { up: 120 }); reset();
    };
    return {
      s,
      noteOn(n, v, src) { if (s.over) return; if (s.lock) { if (s.lock.state === 'wait') add(n); } else { if (!s.buf.length) s.bufT = 0.06; s.buf.push(n); } },
      noteOff() {}, pedal() {},
      tint(n) {
        if (!env.hints) return null; const c = s.lock, col = (o, iv) => ({ color: COLOR[PIECE[iv]], label: iv === 0 ? 'R' : ['', '', '', '3', '3', '', '5', '5', '5', '', '7', '7'][iv] });
        if (c) { const iv = pc(n - c.o.root); if (!c.o.tones.includes(iv) || (c.kind === 'ear' && !s.played.has(iv))) return null; return s.played.has(iv) ? { ...col(c.o, iv), label: '✓' } : col(c.o, iv); }
        const w = s.folk.find((x) => x && x.state === 'wait' && x.o.bass === pc(n)); return w ? col(w.o, pc(n - w.o.root)) : null;
      },
      bot(dt) {
        sc.update(dt); if (!sc.idle || s.lock || s.over) return; const c = s.folk.filter((x) => x && x.state === 'wait' && x.in >= 1 && x.t > 0.9).sort((a, b) => a.left / a.max - b.left / b.max)[0]; if (!c) return;
        const base = 60 + (c.o.bass > 7 ? c.o.bass - 12 : c.o.bass), notes = c.o.tones.map((i) => base + pc(c.o.root + i - c.o.bass)).sort((a, b) => a - b), spb = beat.spb, wait = (1 - beat.phase) * spb;
        if (s.served === 3 && !s.slip) { s.slip = true; sc.at(wait, () => env.press(notes[0], 70, 1)); sc.at(wait + 0.4, () => env.press(notes[1] + 1, 80, 0.2)); sc.at(wait + spb * 2, () => env.press(notes[1], 70, 0.8)); notes.slice(2).forEach((n, i) => sc.at(wait + spb * (2.67 + i * 0.67), () => env.press(n, 72, 0.9))); return; }
        if (c.kind === 'vip' || s.served % 3 === 2) notes.forEach((n) => sc.at(wait, () => env.press(n, 74, 0.9))); else notes.forEach((n, i) => sc.at(wait + i * spb * 0.5, () => env.press(n, 66 + i * 4, 1.5 - i * 0.2))); sc.at(wait + notes.length * spb * 0.5 + 0.45, () => {});
      },
      update(dt) {
        s.t += dt; fx.update(dt); beat.update(dt); if (s.over) return; s.frenzy = Math.max(0, s.frenzy - dt);
        if ((s.wait -= dt) <= 0) { spawn(); s.wait = s.folk.filter(Boolean).length < 1 ? 0.5 : env.level === 5 ? 1.6 : 2.6; } if (s.buf.length && (s.bufT -= dt) <= 0) settle();
        for (const c of s.folk) {
          if (!c) continue; c.in = Math.min(1, c.in + dt * 2.2); c.t += dt;
          if (c.state === 'wait') { c.left -= dt * (s.lock === c ? 0.5 : 1); if (c.left <= 0) { c.state = 'leave'; c.t = 0; env.sfx('angry'); s.combo = 0; s.frenzy = 0; s.left++; if (s.lock === c) reset(); say('Too slow!', SEATS[c.seat], 200, '#fff', 28); if (--s.hearts <= 0) end(false); } }
          if ((c.state === 'eat' && c.t > 1.3) || (c.state === 'leave' && c.t > 0.8)) s.folk[c.seat] = null;
        }
        for (const p of s.plate) { p.v += 3200 * dt; p.y += p.v * dt; if (p.y >= 0) { if (p.v > 300) { env.sfx('pop'); p.sq = 0.55; } p.y = 0; p.v = 0; } p.sq += (1 - p.sq) * Math.min(1, dt * 14); }
        if (s.plate.length && s.topIn > 0 && s.plate.every((p) => p.y === 0) && (s.topIn -= dt) <= 0) serve();
        s.plateX += ((s.lock ? SEATS[s.lock.seat] : s.plateX) - s.plateX) * Math.min(1, dt * 14); if (!s.over && s.next >= list.length && !s.folk.some(Boolean)) end(true);
      },
      draw(g) {
        const hot = s.frenzy > 0, bob = Math.max(0, 1 - beat.phase * 3); g.fillStyle = vgrad(g, 0, 370, hot ? '#7a1a4a' : '#5a1622', hot ? '#d8452f' : '#8c2430'); g.fillRect(0, 0, W, 372);
        for (let x = 240; x < W; x += 60) for (let y = 0; y < 370; y += 60) if ((x + y) / 60 % 2 === 0) { g.fillStyle = hot && Math.floor(beat.beat) % 2 ? 'rgba(255,225,77,.14)' : 'rgba(255,220,180,.045)'; g.fillRect(x, y, 60, 60); }
        rect(g, 236, 60, 700, 8, 4, '#d9b38a'); SEATS.forEach((x, i) => { if (hot) shape(g, `M${x - 40} 30 L${x + 40} 30 L${x + 130} 380 L${x - 130} 380Z`, `rgba(255,225,77,${0.1 + 0.12 * bob})`); shape(g, `M${x - 48} 30 L${x + 48} 30 L${x + 26} 0 L${x - 26} 0Z`, '#ffb31a', OUT, 3); });
        s.folk.forEach((c) => c && drawFolk(g, c)); g.fillStyle = '#ffd9a6'; g.fillRect(0, 366, W, 16); g.fillStyle = OUT; g.fillRect(0, 382, W, 4);
        g.fillStyle = vgrad(g, 386, H, '#22a39a', '#157a76'); g.fillRect(0, 386, W, H - 386); for (let x = -20; x < W; x += 48) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x, 386, 24, H); } radio(g, 884, 450, bob);
        const x = s.plateX, by = 508; oval(g, x, by + 4, 118, 17, 'rgba(0,0,0,.25)'); oval(g, x, by - 2, 112, 15, '#fff6e6', OUT, 3.5); oval(g, x, by - 4, 84, 9, '#ecdcc2');
        let y = by - 5; for (const p of s.plate) { piece(g, p.kind, x, y + p.y, p.sq); y -= TALL[p.kind]; } if (s.topIn > 0 && s.topIn < 0.3) piece(g, 'bun', x, y - ease(s.topIn / 0.3) * 120, 1, true);
        if (s.lock) { let yy = by - 18; for (const p of s.plate) { if (p.y > -40) text(g, p.name, x + 100, yy, 22, '#fff', { font: F.diner, align: 'left', stroke: OUT, lw: 5 }); yy -= 25; } }
        const m = day.menu, step = Math.min(44, 270 / m.length); g.save(); g.translate(118, 226); g.rotate(-0.03); rect(g, -98, -148, 200, 306, 6, 'rgba(0,0,0,.25)'); rect(g, -102, -152, 200, 306, 6, '#fff3d6', OUT, 3.5); text(g, 'Recipe', 0, -128, 26, '#c0321f', { font: F.diner });
        m.forEach((k, i) => { const yy = -84 + i * step, z = step / 32, need = s.lock && s.lock.kind !== 'ear' && s.lock.o.tones.some((t) => PIECE[t] === k); if (need) rect(g, -94, yy - 15, 184, 31, 8, '#ffe14d'); g.save(); g.translate(-60, yy + 9); g.scale(0.36, i ? 0.62 : 0.55); piece(g, k, 0, 0); g.restore(); text(g, LABEL[k], -22, yy, 19, OUT, { font: F.diner, align: 'left' }); }); if (day.flip) text(g, 'C/E: start with E', 0, 128, 18, '#c0321f', { font: F.diner }); g.restore();
        rect(g, 16, 14, 208, 42, 21, OUT); text(g, `Tips ${s.tips}`, 34, 36, 22, '#ffe14d', { font: F.diner, align: 'left' }); for (let i = 0; i < hearts; i++) shape(g, `M${206 - (hearts - i) * 21} 30 c-4 -8 -14 -2 -9 6 l9 10 l9 -10 c5 -8 -5 -14 -9 -6`, i < s.hearts ? '#ff5a3c' : '#6b3a34');
        if (s.combo > 1) text(g, `Streak x${s.combo}`, 118, 412, 28 + bob * 2, '#ffe14d', { font: F.diner, stroke: OUT, lw: 6 }); const left = list.length - s.served - s.left; text(g, left === 1 ? 'Last order' : `${left} orders left`, 118, 446, 20, '#fff', { font: F.diner, stroke: OUT, lw: 5 }); fx.draw(g);
      },
    };
    function radio(g, x, y, bob) { rect(g, x - 54, y - 34 - bob * 3, 108, 62, 10, '#e2402f', OUT, 4); circ(g, x - 26, y - 2 - bob * 3, 19 + bob * 2, '#3a1a14', '#ffd9a6', 4); rect(g, x + 4, y - 24 - bob * 3, 42, 22, 4, '#fff3d6', OUT, 3); text(g, s.chord && (s.lock ? (s.lock.kind === 'ear' ? '♪' : s.lock.o.name) : s.chord.name), x + 25, y - 12 - bob * 3, 12, OUT, { font: F.diner }); [10, 25, 40].forEach((d) => circ(g, x + d, y + 12 - bob * 3, 5, '#ffe14d', OUT, 2)); line(g, [[x + 36, y - 34], [x + 52, y - 68]], OUT, 3); }
    function end(won) { const all = list.length, st = !won ? 0 : 1 + (s.left === 0 ? 1 : 0) + (s.left === 0 && s.burnt <= Math.max(1, Math.round(all * 0.15)) ? 1 : 0); env.save.bank = (env.save.bank || 0) + s.tips; env.keep(); s.over = { title: won ? 'Service done!' : 'Kitchen closed', lines: [`${s.served} of ${all} burgers served, ${s.burnt} burnt`, `${s.tips} in tips, best streak ${s.best}`, `${s.groove} served in the groove`], stars: st }; env.sfx(won ? 'win' : 'caught'); }
    function drawFolk(g, c) {
      const x = SEATS[c.seat], vip = c.kind === 'vip', up = c.state === 'leave' ? 1 - ease(c.t / 0.8) : ease(c.in), mood = c.left / c.max, eat = c.state === 'eat', bob = Math.sin(s.t * (mood < 0.3 ? 14 : 3) + c.seat) * (mood < 0.3 ? 2 : 3);
      const y = 392 - 200 * up + bob, [col, hat] = c.look; g.save(); g.lineJoin = 'round';
      shape(g, `M${x - 78} 400 L${x - 78} ${y + 70} C${x - 78} ${y - 40} ${x + 78} ${y - 40} ${x + 78} ${y + 70} L${x + 78} 400Z`, col, OUT, 4);
      if (hat === 'cap') { shape(g, `M${x - 54} ${y + 10} C${x - 50} ${y - 50} ${x + 50} ${y - 50} ${x + 54} ${y + 10} Z`, '#2c6bb0', OUT, 4); rect(g, x + 10, y + 2, 78, 12, 6, '#2c6bb0', OUT, 4); }
      if (hat === 'bow') { shape(g, `M${x} ${y - 14} l-34 -22 v40z M${x} ${y - 14} l34 -22 v40z`, '#ffe14d', OUT, 4); circ(g, x, y - 14, 9, '#ffb31a', OUT, 4); }
      if (hat === 'hair') shape(g, `M${x - 40} ${y + 6} C${x - 70} ${y - 60} ${x - 10} ${y - 40} ${x} ${y - 62} C${x + 14} ${y - 36} ${x + 70} ${y - 60} ${x + 42} ${y + 6}Z`, '#3a2540', OUT, 4);
      if (hat === 'horn') [-1, 1].forEach((k) => shape(g, `M${x + k * 22} ${y - 6} Q${x + k * 28} ${y - 46} ${x + k * 54} ${y - 40} Q${x + k * 48} ${y - 10} ${x + k * 48} ${y + 8}Z`, '#fff0cf', OUT, 4));
      if (vip) { rect(g, x - 36, y - 60, 72, 58, 4, '#1d1a27', OUT, 4); rect(g, x - 36, y - 22, 72, 12, 0, '#ffe14d'); rect(g, x - 60, y - 6, 120, 11, 5, '#1d1a27', OUT, 4); }
      [-1, 1].forEach((k) => { circ(g, x + k * 26, y + 42, 17, '#fff', OUT, 3.5); circ(g, x + k * 26 + (s.lock === c ? 0 : (SEATS[1] - x) / 90), y + 47, 7, OUT); if (mood < 0.4 && !eat) line(g, [[x + k * 46, y + 18], [x + k * 12, y + 30]], OUT, 5); });
      if (vip) { circ(g, x + 26, y + 42, 23, null, '#ffe14d', 4); line(g, [[x + 46, y + 54], [x + 56, y + 92]], '#ffe14d', 3); shape(g, `M${x} ${y + 72} q-14 -12 -30 2 q16 8 30 0 q14 8 30 0 q-16 -14 -30 -2z`, OUT); }
      const m = y + 86;
      if (eat) { const o = 6 + Math.abs(Math.sin(c.t * 14)) * 16; oval(g, x, m, 26, o, '#7d1410', OUT, 3.5); } else if (mood > 0.55) shape(g, `M${x - 22} ${m - 6} Q${x} ${m + 20} ${x + 22} ${m - 6}Z`, '#7d1410', OUT, 3.5); else line(g, mood > 0.3 ? [[x - 16, m], [x + 16, m]] : [[x - 20, m + 8], [x, m - 4], [x + 20, m + 8]], OUT, 5);
      if (eat && c.t < 0.7) { g.save(); g.translate(x, m + 70 - 60 * ease(c.t / 0.5)); const k = 0.75 * (1 - c.t); g.scale(k, k); let yy = 40; c.meal.forEach((q, i) => { piece(g, q, 0, yy); yy -= TALL[q]; }); piece(g, 'bun', 0, yy, 1, true); g.restore(); }
      if (c.state === 'wait' || c.state === 'ready') {
        const on = s.lock === c, ty = 62 + (on ? 6 : 0), w = 146; g.translate(x, ty); g.rotate(Math.sin(s.t * 2 + c.seat) * 0.02);
        rect(g, -w / 2, 0, w, 74, 5, on ? '#ffe14d' : c.kind === 'vip' ? '#ffeeb0' : '#fff8e8', OUT, 4); circ(g, 0, 4, 6, '#d9b38a', OUT, 3);
        const nm = c.kind === 'ear' ? `${c.o.root0} ?` : c.o.label; text(g, nm, 0, 36, nm.length > 5 ? 29 : nm.length > 4 ? 32 : 40, OUT, { font: F.diner });
        if (c.kind !== 'plain') { rect(g, -56, 78, 112, 26, 13, c.kind === 'vip' ? '#1d1a27' : '#2c6bb0', OUT, 3); text(g, c.kind === 'vip' ? 'All at once' : 'By ear ♪', 0, 92, 17, c.kind === 'vip' ? '#ffe14d' : '#fff', { font: F.diner }); }
        rect(g, -w / 2 + 10, 58, w - 20, 9, 4, '#d8c5a5'); rect(g, -w / 2 + 10, 58, (w - 20) * clamp(mood), 9, 4, mood > 0.5 ? '#4caf3a' : mood > 0.25 ? '#ff9f1a' : '#e2402f');
      }
      g.restore();
    }
  },
};
