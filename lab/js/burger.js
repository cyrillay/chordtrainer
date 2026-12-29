// Blue Note Burger: every chord is a burger. Root = bun, third = patty,
// fifth = cheese, seventh = salad.
import { W, H, F, Fx, Script, circ, clamp, ease, line, oval, pc, rect, shape, text, vgrad, NOTE } from './util.js';

const Q = {
  '': [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6], '+': [0, 4, 8],
  7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 'm7♭5': [0, 3, 6, 10],
};
const PIECE = { 0: 'bun', 3: 'chicken', 4: 'beef', 6: 'blue', 7: 'cheddar', 8: 'chili', 10: 'lettuce', 11: 'tomato' };
const COLOR = { bun: '#e79a3c', chicken: '#f3c14f', beef: '#8a4326', blue: '#7fa6d9', cheddar: '#ffb31a', chili: '#e8462b', lettuce: '#68b32e', tomato: '#e2402f' };
const TALL = { bun: 26, chicken: 20, beef: 22, blue: 10, cheddar: 9, chili: 10, lettuce: 13, tomato: 13 };
const ROOT = { C: 0, 'D♭': 1, D: 2, 'E♭': 3, E: 4, F: 5, G: 7, 'A♭': 8, A: 9, 'B♭': 10, B: 11 };
// The orders follow real progressions, so a good service sounds like music.
const MENU = [
  ['C:', 'A:m', 'F:', 'G:', 'E:m', 'A:m', 'D:m', 'G:'],
  ['D:m7', 'G:7', 'C:maj7', 'F:maj7', 'B:m7♭5', 'E:7', 'A:m7', 'D:7'],
  ['G:m7', 'C:7', 'F:maj7', 'B♭:maj7', 'E:m7♭5', 'A:7', 'D:m7', 'B:dim', 'E:+', 'A:m7', 'E♭:maj7', 'A♭:maj7', 'D:m7♭5', 'G:7', 'C:m7'],
];
const ORDERS = MENU.flat().map((s, i) => { const [r, q] = s.split(':'); return { name: r, q, root: ROOT[r], tones: Q[q], level: i < 8 ? 0 : i < 16 ? 1 : 2 }; });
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
  id: 'burger', title: 'Blue Note Burger', trains: 'Chord tones', accent: '#ff5a3c', ground: '#5a1622',
  line: 'Every chord is a burger. Root for the bun, third for the patty, fifth for the cheese.',
  how: ['Play the root of an order to lay its bun.', 'Add the third, the fifth and the seventh. One note at a time or all at once.', 'Serve before they lose patience. A wrong note burns.'],
  create(env) {
    const fx = new Fx(), sc = new Script();
    const s = { t: 0, next: 0, wait: 0.4, folk: [null, null, null], lock: null, plate: [], played: new Set(), buf: [], bufT: 0, plateX: SEATS[1], tips: 0, combo: 0, best: 0, served: 0, hearts: 3, n: 0, topIn: -1, over: null, slip: false };
    const spawn = () => {
      const seat = s.folk.indexOf(null); if (seat < 0) return;
      let o; do { o = ORDERS[s.next % ORDERS.length]; s.next++; } while (s.folk.some((c) => c && c.o.root === o.root));
      const max = [26, 24, 20][o.level] * (env.demo ? 1.2 : 1);
      s.folk[seat] = { o, seat, max, left: max, in: 0, look: FOLK[s.n++ % FOLK.length], state: 'wait', t: 0 };
    };
    const reset = () => { s.lock = null; s.plate = []; s.played.clear(); s.topIn = -1; };
    const add = (n) => {
      const c = s.lock, iv = pc(n - c.o.root);
      if (s.played.has(iv)) return;
      if (!c.o.tones.includes(iv)) { burn(c); return; }
      s.played.add(iv); const last = s.plate.at(-1);
      s.plate.push({ kind: PIECE[iv], y: -300 - (last && last.y < 0 ? Math.max(0, -240 - last.y) + 60 : 0), v: 200, sq: 1, name: NOTE[pc(n)] });
      if (s.played.size === c.o.tones.length) { s.topIn = 0.32; c.state = 'ready'; }
    };
    const burn = (c) => { env.sfx('burn'); fx.burst(s.plateX, 440, 16, ['#555', '#888', '#333'], { grav: -160, size: 9, life: 0.9 }); fx.say('Burnt!', s.plateX + 110, 420, '#fff', 26, { font: F.diner, stroke: OUT, lw: 6 }); c.left -= c.max * 0.12; s.combo = 0; };
    const settle = () => { // decide which order the first notes belong to
      const pcs = s.buf.map(pc); s.buf = [];
      const waiting = s.folk.filter((c) => c && c.state === 'wait' && c.in > 0.5);
      const fit = (c) => pcs.filter((p) => c.o.tones.includes(pc(p - c.o.root))).length;
      const c = waiting.filter((x) => pcs.includes(x.o.root)).sort((a, b) => fit(b) - fit(a))[0];
      if (!c) { fx.say('Bun first: play a root', W / 2 + 100, 400, '#ffe9c9', 22, { font: F.diner, stroke: OUT, lw: 6 }); env.sfx('fizz'); return; }
      s.lock = c; [c.o.root, ...pcs.filter((p) => p !== c.o.root).sort((a, b) => pc(a - c.o.root) - pc(b - c.o.root))].forEach((p) => add(p));
    };
    const serve = () => {
      const c = s.lock, quick = c.left / c.max; s.combo++; s.best = Math.max(s.best, s.combo); s.served++;
      const tip = Math.round((40 + 80 * quick) * (1 + 0.25 * Math.min(8, s.combo - 1))); s.tips += tip;
      c.state = 'eat'; c.t = 0; c.meal = s.plate.map((p) => p.kind); env.sfx('ding');
      fx.say(`+${tip}`, SEATS[c.seat], 130, '#ffe14d', 34, { font: F.diner, stroke: OUT, lw: 7 }); fx.burst(SEATS[c.seat], 230, 18, ['#ffe14d', '#ff5a3c', '#fff'], { up: 120 }); reset();
    };
    return {
      s,
      noteOn(n) { if (s.over) return; if (s.lock) { if (s.lock.state === 'wait') add(n); } else { if (!s.buf.length) s.bufT = 0.05; s.buf.push(n); } },
      noteOff() {}, pedal() {},
      tint(n) {
        if (!env.hints) return null; const c = s.lock;
        if (c) { const iv = pc(n - c.o.root); return c.o.tones.includes(iv) ? { color: COLOR[PIECE[iv]], label: s.played.has(iv) ? '✓' : ['R', '', '', '3', '3', '', '5', '5', '5', '', '7', '7'][iv] } : null; }
        return s.folk.some((x) => x && x.state === 'wait' && x.o.root === pc(n)) ? { color: COLOR.bun, label: 'R' } : null;
      },
      bot(dt) {
        sc.update(dt); if (!sc.idle || s.lock || s.over) return;
        const c = s.folk.filter((x) => x && x.state === 'wait' && x.in >= 1).sort((a, b) => a.left / a.max - b.left / b.max)[0]; if (!c) return;
        const base = 60 + c.o.root - (c.o.root > 7 ? 12 : 0), notes = c.o.tones.map((i) => base + i);
        if (s.served === 3 && !s.slip) { s.slip = true; sc.at(0.3, () => env.press(notes[0], 70, 1)); sc.at(0.65, () => env.press(notes[1] + 2, 80, 0.2)); sc.at(1.2, () => env.press(notes[1], 70, 0.8)); sc.at(1.5, () => env.press(notes[2], 72, 0.9)); return; }
        if (s.served % 3 === 2) notes.forEach((n) => sc.at(0.35, () => env.press(n, 74, 0.9)));
        else notes.forEach((n, i) => sc.at(0.3 + i * 0.3, () => env.press(n, 66 + i * 4, 1.3 - i * 0.2)));
        sc.at(0.3 + notes.length * 0.3 + 0.5, () => {});
      },
      update(dt) {
        s.t += dt; fx.update(dt); if (s.over) return;
        if ((s.wait -= dt) <= 0) { spawn(); s.wait = s.folk.includes(null) ? 1.1 : Math.max(1.4, 3 - s.served * 0.06); }
        if (s.buf.length && (s.bufT -= dt) <= 0) settle();
        for (const c of s.folk) {
          if (!c) continue; c.in = Math.min(1, c.in + dt * 2.2); c.t += dt;
          if (c.state === 'wait') { c.left -= dt; if (c.left <= 0) { c.state = 'leave'; c.t = 0; env.sfx('angry'); s.combo = 0; if (s.lock === c) reset(); if (--s.hearts <= 0) s.over = { title: 'Kitchen closed' }; } }
          if ((c.state === 'eat' && c.t > 1.5) || (c.state === 'leave' && c.t > 0.8)) s.folk[c.seat] = null;
        }
        let floor = 0;
        for (const p of s.plate) { p.v += 2600 * dt; p.y += p.v * dt; if (p.y >= 0) { if (p.v > 300) { env.sfx('pop'); p.sq = 0.55; } p.y = 0; p.v = 0; } p.sq += (1 - p.sq) * Math.min(1, dt * 14); floor++; }
        if (floor && s.topIn > 0 && s.plate.every((p) => p.y === 0) && (s.topIn -= dt) <= 0) serve();
        const to = s.lock ? SEATS[s.lock.seat] : s.plateX; s.plateX += (to - s.plateX) * Math.min(1, dt * 14);
        if (s.served >= 24) s.over = { title: 'Service done!' };
        if (s.over) { s.over.lines = [`${s.served} burgers served`, `${s.tips} in tips`, `Best streak ${s.best}`]; env.sfx('win'); }
      },
      draw(g) {
        g.fillStyle = vgrad(g, 0, 370, '#5a1622', '#8c2430'); g.fillRect(0, 0, W, 372);
        for (let x = 240; x < W; x += 60) for (let y = 0; y < 370; y += 60) if ((x + y) / 60 % 2 === 0) { g.fillStyle = 'rgba(255,220,180,.045)'; g.fillRect(x, y, 60, 60); }
        rect(g, 236, 60, 700, 8, 4, '#d9b38a'); SEATS.forEach((x) => { shape(g, `M${x - 48} 30 L${x + 48} 30 L${x + 26} 0 L${x - 26} 0Z`, '#ffb31a', OUT, 3); });
        s.folk.forEach((c) => c && drawFolk(g, c));
        g.fillStyle = '#ffd9a6'; g.fillRect(0, 366, W, 16); g.fillStyle = OUT; g.fillRect(0, 382, W, 4);
        g.fillStyle = vgrad(g, 386, H, '#22a39a', '#157a76'); g.fillRect(0, 386, W, H - 386); for (let x = -20; x < W; x += 48) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x, 386, 24, H); }
        // plate and burger
        const x = s.plateX, by = 508; oval(g, x, by + 4, 118, 17, 'rgba(0,0,0,.25)'); oval(g, x, by - 2, 112, 15, '#fff6e6', OUT, 3.5); oval(g, x, by - 4, 84, 9, '#ecdcc2');
        let y = by - 5; for (const p of s.plate) { piece(g, p.kind, x, y + p.y, p.sq); y -= TALL[p.kind]; }
        if (s.topIn > 0 && s.topIn < 0.32) piece(g, 'bun', x, y - ease(s.topIn / 0.32) * 120, 1, true);
        if (s.lock) { let yy = by - 18; for (const p of s.plate) { if (p.y > -40) text(g, p.name, x + 100, yy, 22, '#fff', { font: F.diner, align: 'left', stroke: OUT, lw: 5 }); yy -= 25; } }
        // recipe card
        g.save(); g.translate(118, 226); g.rotate(-0.03); rect(g, -98, -148, 200, 306, 6, 'rgba(0,0,0,.25)'); rect(g, -102, -152, 200, 306, 6, '#fff3d6', OUT, 3.5); text(g, 'Recipe', 0, -128, 26, '#c0321f', { font: F.diner });
        [['bun', 'Root'], ['beef', 'Major 3rd'], ['chicken', 'Minor 3rd'], ['cheddar', '5th'], ['blue', '♭5'], ['chili', '♯5'], ['lettuce', '♭7'], ['tomato', 'Major 7th']].forEach(([k, l], i) => {
          const yy = -90 + i * 32; g.save(); g.translate(-64, yy + 9); g.scale(0.34, i ? 0.62 : 0.55); piece(g, k, 0, 0); g.restore(); text(g, l, -28, yy, 19, OUT, { font: F.diner, align: 'left' });
        }); g.restore();
        // counters
        rect(g, 16, 14, 204, 42, 21, OUT); text(g, `Tips ${s.tips}`, 34, 36, 23, '#ffe14d', { font: F.diner, align: 'left' });
        for (let i = 0; i < 3; i++) shape(g, `M${150 + i * 22} 30 c-4 -8 -14 -2 -9 6 l9 10 l9 -10 c5 -8 -5 -14 -9 -6`, i < s.hearts ? '#ff5a3c' : '#6b3a34');
        if (s.combo > 1) text(g, `Streak x${s.combo}`, 118, 412, 28, '#ffe14d', { font: F.diner, stroke: OUT, lw: 6 });
        fx.draw(g);
      },
    };
    function drawFolk(g, c) {
      const x = SEATS[c.seat], up = c.state === 'leave' ? 1 - ease(c.t / 0.8) : ease(c.in), mood = c.left / c.max, eat = c.state === 'eat', bob = Math.sin(s.t * (mood < 0.3 ? 14 : 3) + c.seat) * (mood < 0.3 ? 2 : 3);
      const y = 380 - 200 * up + bob, [col, hat] = c.look; g.save(); g.lineJoin = 'round';
      shape(g, `M${x - 78} 400 L${x - 78} ${y + 70} C${x - 78} ${y - 40} ${x + 78} ${y - 40} ${x + 78} ${y + 70} L${x + 78} 400Z`, col, OUT, 4);
      if (hat === 'cap') { shape(g, `M${x - 54} ${y + 10} C${x - 50} ${y - 50} ${x + 50} ${y - 50} ${x + 54} ${y + 10} Z`, '#2c6bb0', OUT, 4); rect(g, x + 10, y + 2, 78, 12, 6, '#2c6bb0', OUT, 4); }
      if (hat === 'bow') { shape(g, `M${x} ${y - 14} l-34 -22 v40z M${x} ${y - 14} l34 -22 v40z`, '#ffe14d', OUT, 4); circ(g, x, y - 14, 9, '#ffb31a', OUT, 4); }
      if (hat === 'hair') shape(g, `M${x - 40} ${y + 6} C${x - 70} ${y - 60} ${x - 10} ${y - 40} ${x} ${y - 62} C${x + 14} ${y - 36} ${x + 70} ${y - 60} ${x + 42} ${y + 6}Z`, '#3a2540', OUT, 4);
      if (hat === 'horn') [-1, 1].forEach((k) => shape(g, `M${x + k * 22} ${y - 6} Q${x + k * 28} ${y - 46} ${x + k * 54} ${y - 40} Q${x + k * 48} ${y - 10} ${x + k * 48} ${y + 8}Z`, '#fff0cf', OUT, 4));
      [-1, 1].forEach((k) => { circ(g, x + k * 26, y + 42, 17, '#fff', OUT, 3.5); circ(g, x + k * 26 + (s.lock === c ? 0 : (SEATS[1] - x) / 90), y + 47, 7, OUT); if (mood < 0.4 && !eat) line(g, [[x + k * 46, y + 18], [x + k * 12, y + 30]], OUT, 5); });
      const m = y + 86;
      if (eat) { const o = 6 + Math.abs(Math.sin(c.t * 14)) * 16; oval(g, x, m, 26, o, '#7d1410', OUT, 3.5); } else if (mood > 0.55) shape(g, `M${x - 22} ${m - 6} Q${x} ${m + 20} ${x + 22} ${m - 6}Z`, '#7d1410', OUT, 3.5); else line(g, mood > 0.3 ? [[x - 16, m], [x + 16, m]] : [[x - 20, m + 8], [x, m - 4], [x + 20, m + 8]], OUT, 5);
      if (eat && c.t < 0.7) { g.save(); g.translate(x, m + 70 - 60 * ease(c.t / 0.5)); const k = 0.75 * (1 - c.t); g.scale(k, k); let yy = 40; c.meal.forEach((q) => { piece(g, q, 0, yy); yy -= TALL[q]; }); piece(g, 'bun', 0, yy, 1, true); g.restore(); }
      if (c.state === 'wait' || c.state === 'ready') {
        const on = s.lock === c, ty = 62 + (on ? 6 : 0), w = 146; g.translate(x, ty); g.rotate(Math.sin(s.t * 2 + c.seat) * 0.02);
        rect(g, -w / 2, 0, w, 74, 5, on ? '#ffe14d' : '#fff8e8', OUT, 4); circ(g, 0, 4, 6, '#d9b38a', OUT, 3);
        const q = c.o.q; text(g, c.o.name + q, 0, 36, q.length > 3 ? 32 : 40, OUT, { font: F.diner });
        rect(g, -w / 2 + 10, 58, w - 20, 9, 4, '#d8c5a5'); rect(g, -w / 2 + 10, 58, (w - 20) * clamp(mood), 9, 4, mood > 0.5 ? '#4caf3a' : mood > 0.25 ? '#ff9f1a' : '#e2402f');
      }
      g.restore();
    }
  },
};
