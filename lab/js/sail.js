// Staff Sailing: the sea is a treble staff. The right hand steers by pitch,
// the left hand blows the wind with chords.
import { W, H, F, Fx, Script, circ, clamp, glow, lerp, line, oval, pc, rect, rng, shape, text, vgrad } from './util.js';

const STEP = { 0: 0, 1: 0.5, 2: 1, 3: 1.5, 4: 2, 5: 3, 6: 3.5, 7: 4, 8: 4.5, 9: 5, 10: 5.5, 11: 6 };
const rowY = (n) => 452 - (Math.floor((n - 60) / 12) * 7 + STEP[pc(n)]) * 22;
const Z = [ // wind chord, then the melody to sail through
  ['C', [0, 4, 7], 48, [64, 67, 72, 71]], ['Am', [9, 0, 4], 45, [69, 72, 76, 74]], ['F', [5, 9, 0], 53, [72, 69, 65, 67]], ['G', [7, 11, 2], 55, [71, 74, 71, 67]],
  ['Em', [4, 7, 11], 52, [64, 67, 71, 74]], ['F', [5, 9, 0], 53, [77, 76, 72, 69]], ['Dm', [2, 5, 9], 50, [65, 69, 74, 72]], ['Bdim', [11, 2, 5], 47, [71, 74, 77, 74]], ['G', [7, 11, 2], 55, [74, 71, 67, 71]], ['C', [0, 4, 7], 48, [72, 67, 64, 60]],
];
const LEN = 760, BOAT = 250, KIND = { maj: '#ffb84a', min: '#6db8ff', dim: '#c58bff' };
const zoneColor = (z) => KIND[z[0].includes('dim') ? 'dim' : z[0].includes('m') ? 'min' : 'maj'];
const triad = (set) => { for (let r = 0; r < 12; r++) for (const [k, t] of [['maj', [0, 4, 7]], ['min', [0, 3, 7]], ['dim', [0, 3, 6]]]) if (t.every((i) => set.has((r + i) % 12)) && set.size <= 4) return { r, k }; return null; };

export const sail = {
  id: 'sail', title: 'Staff Sailing', trains: 'Two hands at once', accent: '#ff7d4d', ground: '#0f6b80',
  line: 'The sea is a staff. The right hand steers by pitch, the left hand makes the wind.',
  how: ['Right hand, from middle C up: play a note and the boat sails to its line.', 'Left hand, below middle C: play the chord on the flag to fill the sail.', 'Light the lanterns, avoid the rocks. Minor chords turn faster, diminished chords bring a storm.'],
  create(env) {
    const fx = new Fx(), sc = new Script(), r = rng(7);
    const s = { t: 0, d: 0, y: rowY(67), to: rowY(67), wind: 0.35, kind: 'maj', left: new Set(), hull: 4, lit: 0, hurt: 0, tilt: 0, full: false, over: null, bz: -1, bi: 0, bolt: 0, chk: 0 };
    const lanterns = [], rocks = [], end = Z.length * LEN + 420;
    Z.forEach((z, i) => z[3].forEach((n, j) => {
      const x = 430 + i * LEN + j * (LEN / 4); lanterns.push({ x, n, y: rowY(n), lit: false });
      if (i + j > 0 && (j + i) % 2 === 0) { const row = rowY(n) > 320 ? rowY(n) - 88 - r() * 40 : rowY(n) + 88 + r() * 40; rocks.push({ x: x + 30, y: clamp(row, 130, 470), k: r() }); }
    }));
    const zone = () => Z[clamp(Math.floor((s.d + BOAT - 340) / LEN), 0, Z.length - 1)];
    const speed = () => (46 + 190 * s.wind) * (s.kind === 'dim' ? 1.25 : 1);
    return {
      s,
      noteOn(n) {
        if (s.over) return;
        if (n >= 60) { s.to = rowY(Math.min(n, 81)); return; }
        s.left.add(n); if (s.chk <= 0) s.chk = 0.06; // wait for the whole chord
      },
      blow() {
        const pcs = new Set([...s.left].map(pc)), z = zone(), c = triad(pcs); s.full = z[1].every((p) => pcs.has(p)); if (!c && !s.full) return;
        s.kind = s.full ? (z[0].includes('dim') ? 'dim' : z[0].includes('m') ? 'min' : 'maj') : c.k; const k = s.kind; s.wind = Math.max(s.wind, s.full ? 1 : 0.6);
        env.sfx(k === 'dim' ? 'thunder' : 'gust'); if (k === 'dim') s.bolt = 1; fx.say(s.full ? 'Full sail!' : 'Half wind', BOAT, s.y - 118, s.full ? '#fff' : '#cfe9ef', s.full ? 30 : 22, { weight: 700, stroke: '#0a3f50', lw: 6 });
      },
      noteOff(n) { s.left.delete(n); }, pedal() {},
      tint(n) {
        if (!env.hints) return null; const z = zone(); if (n < 60) return z[1].includes(pc(n)) ? { color: zoneColor(z), label: n === z[2] || (z[2] < 48 && n === z[2] + 12) ? z[0].replace('dim', '°') : '•' } : null;
        const l = lanterns.find((a) => !a.lit && a.x - s.d > BOAT - 10); return l && l.n === n ? { color: '#ffe27a', label: '♪' } : null;
      },
      bot(dt) {
        sc.update(dt); if (s.over) return; const z = zone();
        if (sc.idle && (s.wind < 0.62 || s.bz !== z)) { s.bz = z; sc.at(1.3, () => {}); const b = z[2]; z[1].map((p) => b + pc(p - b)).forEach((n) => env.press(n > 59 ? n - 12 : n, 62, 1.1)); }
        const l = lanterns[s.bi]; if (l && l.x - s.d < BOAT + 150) { env.press(l.n, 82, 0.7); s.bi++; }
      },
      update(dt) {
        s.t += dt; fx.update(dt); if (s.over) return; if (s.chk > 0 && (s.chk -= dt) <= 0) this.blow();
        s.wind = Math.max(0.1, s.wind - dt * (s.left.size >= 3 ? 0.07 : 0.13)); s.hurt = Math.max(0, s.hurt - dt); s.bolt = Math.max(0, s.bolt - dt * 1.4);
        s.d += speed() * dt; const oy = s.y; s.y += (s.to - s.y) * Math.min(1, dt * (s.kind === 'min' ? 6.5 : s.kind === 'dim' ? 3.6 : 4.6)); s.tilt += ((s.y - oy) / Math.max(dt, 0.001) / 900 - s.tilt) * Math.min(1, dt * 8);
        if (Math.random() < dt * 24 * s.wind) fx.p.push({ x: BOAT - 40, y: s.y + 20 + Math.random() * 10, vx: -speed(), vy: 0, grav: 0, size: 3 + Math.random() * 4, life: 0.9, t: 0, color: '#e9fbff' });
        for (const l of lanterns) if (!l.lit && Math.abs(l.x - s.d - BOAT) < 34 && Math.abs(l.y - s.y) < 24) { l.lit = true; s.lit++; env.sfx('lantern'); fx.burst(BOAT, l.y - 16, 14, ['#ffe27a', '#fff', '#ff9d4d'], { grav: 40 }); }
        for (const k of rocks) if (!k.hit && !s.hurt && Math.abs(k.x - s.d - BOAT) < 46 && Math.abs(k.y - s.y) < 30) { k.hit = true; s.hull--; s.hurt = 1.4; s.wind = 0.15; fx.shake = 10; env.sfx('crash'); fx.burst(BOAT + 30, s.y, 22, ['#fff', '#bfeaf2'], { up: 90 }); if (s.hull <= 0) s.over = { title: 'Shipwrecked', lines: [`${s.lit} lanterns lit`, `${Math.round(s.d / end * 100)}% of the crossing`] }; }
        if (s.d + BOAT > end) { env.sfx('win'); s.over = { title: 'Safe harbour', lines: [`${s.lit} of ${lanterns.length} lanterns lit`, `Hull ${s.hull} of 4`, `Crossed in ${Math.round(s.t)} seconds`] }; }
      },
      draw(g) {
        const storm = s.kind === 'dim' ? 1 : 0; s.dark = lerp(s.dark ?? 0, storm, 0.06); const dk = s.dark, hz = 128; g.save(); if (fx.shake) g.translate(Math.sin(s.t * 80) * fx.shake * 0.6, 0);
        g.fillStyle = vgrad(g, 0, hz, '#ff9a6b', '#ffd9a0'); g.fillRect(-20, 0, W + 40, hz); circ(g, 700, 96, 44, '#fff1c4'); glow(g, 700, 96, 150, '#fff1c4', 0.55);
        for (let i = 0; i < 6; i++) { const x = ((i * 233 - s.d * 0.05) % 1300 + 1300) % 1300 - 150, y = 34 + (i * 37) % 50; g.fillStyle = 'rgba(255,255,255,.65)'; g.beginPath(); g.ellipse(x, y, 60, 9, 0, 0, 7); g.ellipse(x + 26, y - 9, 34, 10, 0, 0, 7); g.fill(); }
        for (let i = 0; i < 4; i++) { const x = ((i * 410 - s.d * 0.12) % 1640 + 1640) % 1640 - 250; shape(g, `M${x} ${hz} q50 -${40 + i * 9} 96 -22 q40 -34 84 22z`, '#c96f5e'); shape(g, `M${x + 90} ${hz} q34 -30 100 0z`, '#a95555'); }
        g.fillStyle = vgrad(g, hz, H, '#5cc3c4', '#1c8c9d', '#0b5268'); g.fillRect(-20, hz, W + 40, H - hz);
        // the staff: five currents
        [64, 67, 71, 74, 77].forEach((n) => { const y = rowY(n); g.beginPath(); for (let x = -10; x <= W + 10; x += 14) g.lineTo(x, y + Math.sin((x + s.d) / 38 + n) * 2.4); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2.5; g.stroke(); });
        for (let i = 0; i < 46; i++) { const px = 0.75 + (i % 5) * 0.12, x = ((i * 131.7 - s.d * px) % 1040 + 1040) % 1040 - 40, y = 146 + (i * 71) % 390; shape(g, `M${x} ${y} q9 -7 18 0 q9 7 18 0`, null, 'rgba(255,255,255,.28)', 2); }
        const cx = 46; text(g, '𝄞', cx, 330, 150, '#fff', { font: 'serif' });
        Z.forEach((z, i) => { const x = 340 + i * LEN - s.d; if (x > -60 && x < W + 60) { line(g, [[x, 140], [x, 520]], 'rgba(255,255,255,.3)', 2); circ(g, x, 508, 13, '#fff'); line(g, [[x, 500], [x, 442]], '#fff', 4); shape(g, `M${x + 2} 440 h72 l-12 16 l12 16 h-72z`, zoneColor(z)); text(g, z[0].replace('dim', '°'), x + 31, 457, 21, '#17323b', { weight: 700 }); } });
        const things = [...lanterns.map((o) => ({ o, y: o.y, l: 1 })), ...rocks.map((o) => ({ o, y: o.y })), { boat: 1, y: s.y }].filter((a) => a.boat || (a.o.x - s.d > -90 && a.o.x - s.d < W + 90)).sort((a, b) => a.y - b.y);
        for (const a of things) { if (a.boat) boat(g); else if (a.l) lantern(g, a.o, a.o.x - s.d); else rock(g, a.o, a.o.x - s.d); }
        const hx = end + 210 - s.d; if (hx < W + 260) { shape(g, `M${hx - 90} 480 q20 -150 130 -160 q120 0 190 160z`, '#d9b27a', '#7c5a3a', 4); shape(g, `M${hx + 14} 330 l12 -170 h40 l12 170z`, '#fff', '#7c3a35', 4); [0, 1].forEach((i) => shape(g, `M${hx + 18 + i * 4} ${290 - i * 62} l3 -30 h${50 - i * 9} l3 30z`, '#e2503c')); rect(g, hx + 26, 128, 40, 34, 3, '#ffe27a', '#7c3a35', 4); shape(g, `M${hx + 18} 128 l28 -26 l28 26z`, '#e2503c', '#7c3a35', 4); glow(g, hx + 46, 145, 120, '#ffe27a', 0.6); }
        if (dk > 0.02) { g.fillStyle = `rgba(28,18,66,${dk * 0.5})`; g.fillRect(-20, 0, W + 40, H); g.strokeStyle = `rgba(215,225,255,${dk * 0.4})`; g.lineWidth = 2; for (let i = 0; i < 70; i++) { const x = (i * 97 + s.t * -500) % 1000, y = (i * 53 + s.t * 900) % 560; g.beginPath(); g.moveTo((x + 1000) % 1000, y); g.lineTo((x + 1000) % 1000 - 9, y + 20); g.stroke(); } if (s.bolt > 0.55) { line(g, [[640, 0], [612, 50], [640, 54], [596, 128]], '#fff', 5); g.fillStyle = `rgba(255,255,255,${(s.bolt - 0.55) * 0.8})`; g.fillRect(0, 0, W, H); } }
        fx.draw(g); g.restore(); hud(g);
      },
    };
    function lantern(g, l, x) { const y = l.y + Math.sin(s.t * 2 + l.x) * 2; oval(g, x, y + 13, 24, 6, 'rgba(6,50,66,.4)'); if (l.lit) glow(g, x, y - 8, 64, '#ffe27a', 0.75); oval(g, x, y + 2, 17, 12, l.lit ? '#ffe27a' : '#17323b', '#fff', 3, -0.3); line(g, [[x + 15, y - 2], [x + 15, y - 54]], '#fff', 4); rect(g, x + 7, y - 74, 17, 22, 4, l.lit ? '#ffe27a' : '#386674', '#fff', 3); }
    function rock(g, k, x) { const y = k.y; oval(g, x, y + 20, 54, 10, 'rgba(255,255,255,.6)'); shape(g, `M${x - 44} ${y + 20} l10 -36 l20 -${14 + k.k * 14} l20 14 l14 -8 l24 44z`, '#54465a', '#2d2434', 4); shape(g, `M${x - 14} ${y - 26 - k.k * 14} l18 16 l-10 30z`, '#7f6d84'); }
    function boat(g) {
      if (s.hurt && Math.floor(s.t * 14) % 2) return; const w = s.wind, c = KIND[s.kind]; g.save(); g.translate(BOAT, s.y + Math.sin(s.t * 3) * 2); oval(g, 0, 24, 70, 9, 'rgba(6,50,66,.35)'); g.rotate(clamp(s.tilt, -0.35, 0.35) + Math.sin(s.t * 2.2) * 0.03); g.lineJoin = 'round';
      line(g, [[0, 4], [0, -104]], '#5b3420', 6); const b = 14 + 46 * w; shape(g, `M4 -100 Q${b + 22} -62 ${20 + w * 40} -10 L4 -8Z`, '#fff8ea', '#5b3420', 4); shape(g, `M4 -62 Q${b * 0.85 + 10} -46 ${b * 0.62 + 18} -34 L4 -32Z`, c); shape(g, `M-5 -92 Q${-20 + w * 6} -40 -46 -10 L-5 -8Z`, c, '#5b3420', 4); shape(g, `M0 -104 l-${20 + Math.sin(s.t * 9) * 4} -7 l20 -8z`, '#e2503c');
      shape(g, 'M-58 0 L64 0 Q52 26 26 27 L-32 27 Q-52 22 -58 0Z', '#c4482f', '#5b2016', 4); line(g, [[-54, 9], [58, 9]], '#ffd9a0', 4); circ(g, -26, -11, 9, '#ffd9b5', '#5b2016', 3); shape(g, 'M-37 -14 h22 l-4 -9 h-14z', '#25476b', '#5b2016', 3); g.restore();
    }
    function hud(g) {
      const zi = Z.indexOf(zone()); rect(g, 18, 14, 330, 62, 31, 'rgba(9,48,64,.82)'); text(g, 'Wind', 62, 46, 22, '#fff', { weight: 700 });
      for (let i = 0; i < 4; i++) { const z = Z[zi + i]; if (!z) break; const x = 132 + i * 60; circ(g, x, 45, i ? 20 : 27, i ? 'rgba(255,255,255,.14)' : zoneColor(z)); text(g, z[0].replace('dim', '°'), x, 47, i ? 17 : 23, i ? '#d5eef3' : '#17323b', { weight: 700 }); }
      rect(g, 370, 34, 190, 20, 10, 'rgba(9,48,64,.82)'); rect(g, 373, 37, 184 * s.wind, 14, 7, KIND[s.kind]);
      rect(g, 738, 14, 204, 48, 24, 'rgba(9,48,64,.82)'); circ(g, 766, 38, 9, '#ffe27a'); text(g, `${s.lit} / ${lanterns.length}`, 784, 40, 22, '#fff', { weight: 700, align: 'left' }); for (let i = 0; i < 4; i++) shape(g, `M${862 + i * 18} 32 h14 l-3 11 h-8z`, i < s.hull ? '#ff7d4d' : '#48707c');
    }
  },
};
