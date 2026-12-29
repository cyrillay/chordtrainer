// Staff Sailing: the sea is a treble staff and every voyage is a song. The right
// hand steers by pitch, the left hand blows the wind with the chords.
import { W, H, F, Fx, circ, clamp, glow, lerp, line, oval, pc, rect, rng, shape, text, vgrad } from './util.js';
import { Beat, chord, voicing } from './band.js';

const STEP = { 0: 0, 1: 0.5, 2: 1, 3: 1.5, 4: 2, 5: 3, 6: 3.5, 7: 4, 8: 4, 9: 5, 10: 5.5, 11: 6 }, BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const rowY = (n) => 452 - (Math.floor((n - 60) / 12) * 7 + STEP[pc(n)]) * 22;
const LINE = 300, REACH = 0.2; // where a lantern is on its beat, and the timing window
// Songs: "note:length" in units, bars are "|". `u` units make a beat, `bar` beats a bar.
const SONGS = [
  { name: 'Calm bay', sub: 'Row, Row, Row Your Boat', bpm: 58, u: 3, bar: 2, passes: 3, px: 210, canon: 4, sky: ['#7fc8ee', '#fff0c9'], sea: ['#7ad6cf', '#2aa3ab', '#106878'], chords: 'C C C G C C G C',
    tune: 'C4:3 C4:3 | C4:2 D4:1 E4:3 | E4:2 D4:1 E4:2 F4:1 | G4:6 | C5:3 G4:3 | E4:3 C4:3 | G4:2 F4:1 E4:2 D4:1 | C4:6' },
  { name: 'Open sea', sub: 'My Bonnie', bpm: 144, u: 1, bar: 3, passes: 1, px: 112, sky: ['#ff9a6b', '#ffd9a0'], sea: ['#5cc3c4', '#1c8c9d', '#0b5268'], chords: 'C C F C C C Am G G C F C C Dm G C C C C F Dm G G C C C C F Dm G G C C',
    tune: '-:2 G4:1 | E5:1 D5:1 C5:1 | D5:1 C5:1 A4:1 | G4:3 | E4:2 G4:1 | E5:1 D5:1 C5:1 | C5:1 B4:1 C5:1 | D5:3 | -:2 G4:1 | E5:1 D5:1 C5:1 | D5:1 C5:1 A4:1 | G4:3 | E4:2 G4:1 | A4:1 D5:1 C5:1 | B4:1 A4:1 B4:1 | C5:3 | -:3 | G4:3 | C5:3 | A4:3 | D5:2 C5:1 | B4:1 B4:1 B4:1 | B4:1 A4:1 B4:1 | C5:2 D5:1 | E5:3 | G4:3 | C5:3 | A4:3 | D5:2 C5:1 | B4:1 B4:1 B4:1 | B4:1 A4:1 B4:1 | C5:3 | -:3' },
  { name: 'Pirate tide', sub: 'Drunken Sailor', bpm: 104, u: 2, bar: 4, passes: 2, px: 165, sky: ['#5b3a8a', '#ff8a5c'], sea: ['#4f9fb5', '#23708f', '#123a5a'], chords: 'Dm Dm C C Dm Dm Am Dm Dm Dm C C Dm Dm Am Dm',
    tune: 'A4:2 A4:1 A4:1 A4:2 A4:1 A4:1 | A4:2 D4:2 F4:2 A4:2 | G4:2 G4:1 G4:1 G4:2 G4:1 G4:1 | G4:2 C4:2 E4:2 G4:2 | A4:2 A4:1 A4:1 A4:2 A4:1 A4:1 | A4:2 B4:2 C5:2 D5:2 | C5:2 A4:2 G4:2 E4:2 | D4:4 D4:4 | A4:4 A4:3 A4:1 | A4:2 D4:2 F4:2 A4:2 | G4:4 G4:3 G4:1 | G4:2 C4:2 E4:2 G4:2 | A4:4 A4:3 A4:1 | A4:2 B4:2 C5:2 D5:2 | C5:2 A4:2 G4:2 E4:2 | D4:4 D4:4' },
  { name: 'Misty isles', sub: 'Scarborough Fair', bpm: 104, u: 2, bar: 3, passes: 2, px: 150, mist: true, sky: ['#8fa3b5', '#d9dfe0'], sea: ['#8db5b8', '#5a8a94', '#355a68'], chords: 'Dm Dm C Dm F Dm G Am Am Dm F F C Dm C Am Dm Dm',
    tune: 'D4:4 D4:2 | A4:4 A4:2 | E4:3 F4:1 E4:2 | D4:6 | -:2 A4:2 C5:2 | D5:4 C5:2 | A4:2 B4:2 G4:2 | A4:6 | -:4 D5:2 | D5:4 D5:2 | C5:4 A4:2 | A4:2 G4:2 F4:2 | E4:2 C4:4 | D4:4 A4:2 | G4:2 F4:2 E4:2 | D4:2 C4:4 | D4:6 | -:6' },
  { name: 'The storm', sub: 'Smetana, The Moldau', bpm: 62, u: 3, bar: 2, passes: 2, px: 220, storm: [9, 15], sky: ['#3a4a6b', '#c98a7a'], sea: ['#4a8a9a', '#1f5a70', '#0b2f42'], chords: 'Am Am Am Dm Am G C E Am Bdim Bdim Am Am Bdim E Am Am',
    tune: '-:5 E4:1 | A4:2 B4:1 C5:2 D5:1 | E5:3 E5:3 | F5:3 F5:3 | E5:6 | D5:2 D5:1 D5:2 D5:1 | C5:3 C5:3 | B4:2 A4:1 B4:2 C5:1 | A4:6 | F5:2 E5:1 D5:3 | B4:3 D5:3 | E5:2 D5:1 C5:3 | A4:5 A4:1 | D5:2 C5:1 B4:3 | G♯4:3 B4:3 | A4:6 | -:6' },
];
for (const S of SONGS) { // unroll into beats
  S.bars = S.chords.split(' '); S.notes = []; let u = 0; for (const tok of S.tune.replace(/\|/g, ' ').trim().split(/\s+/)) { const m = tok.match(/^(-|[A-G])(♯?)(\d?):(\d)$/); if (m[1] !== '-') S.notes.push({ b: u / S.u, n: BASE[m[1]] + (m[2] ? 1 : 0) + 12 * (Number(m[3]) + 1), d: Number(m[4]) / S.u }); u += Number(m[4]); }
  S.len = u / S.u; if (S.len !== S.bars.length * S.bar) throw new Error(`${S.name}: ${S.len} beats for ${S.bars.length} bars`);
}
const KIND = { maj: '#ffb84a', min: '#6db8ff', dim: '#c58bff' }, kindOf = (c) => (c.q === 'dim' ? 'dim' : c.q[0] === 'm' ? 'min' : 'maj');
const short = (c) => c.name.replace('dim', '°');
const isTriad = (set) => { for (let r = 0; r < 12; r++) for (const t of [[0, 4, 7], [0, 3, 7], [0, 3, 6]]) if (t.every((i) => set.has((r + i) % 12))) return true; return false; };

export const sail = {
  id: 'sail', title: 'Staff Sailing', trains: 'Two hands and reading', accent: '#ff9d6d', ground: '#0f6b80', beat: true, poster: 1,
  line: 'The sea is a staff, every voyage a song. One hand steers, the other makes the wind.',
  levels: SONGS.map((x) => ({ name: x.name, sub: x.sub })),
  how: ['Right hand, from middle C up: play each lantern as it reaches the boat. You are playing the song.', 'Left hand, below middle C: play the chord on the flag to fill the sail.', 'No wind, and the kraken catches up. Notes in time turn the lanterns gold.'],
  create(env) {
    const S = SONGS[env.level] || SONGS[0], fx = new Fx(), r = rng(7 + env.level), total = S.len * S.passes;
    const s = { t: 0, y: rowY(67), to: rowY(67), x: LINE, wind: 0.75, kind: 'maj', left: new Set(), hull: 4, lit: 0, gold: 0, streak: 0, best: 0, hurt: 0, tilt: 0, starve: 0, grab: 0, chk: 0, full: 0, over: null, bolt: 0, dark: 0, leap: 9, li: 0, zi: -1 };
    const lanterns = [], rocks = [], zones = []; for (let p = 0; p < S.passes; p++) {
      S.notes.forEach((q, i) => { const b = q.b + p * S.len, nx = S.notes[i + 1]?.n ?? q.n; lanterns.push({ b, n: q.n, d: q.d, y: rowY(q.n), sharp: pc(q.n) === 8, p }); if ((p || env.level > 1 || q.b > S.len / 2) && q.d * 60 / S.bpm > 0.5 && r() < 0.42 && !(p === S.passes - 1 && q.b > S.len - 4)) { const lo = Math.min(rowY(q.n), rowY(nx)), hi = Math.max(rowY(q.n), rowY(nx)), up = lo - 100 - r() * 40, dn = hi + 100 + r() * 40, y = up > 150 && (r() < 0.5 || dn > 480) ? up : dn; if (y > 150 && y < 485) rocks.push({ b: b + q.d * 0.5, y, k: r() }); } });
      let run = 0; S.bars.forEach((c, i) => { const same = i && S.bars[i - 1] === c && run < 1; if (same) { run++; return; } run = 0; zones.push({ b: p * S.len + i * S.bar, c: chord(c), storm: S.storm && i >= S.storm[0] && i <= S.storm[1] }); });
    }
    const barSec = S.bar * 60 / S.bpm, zoneAt = (b) => { let z = zones[0]; for (const q of zones) if (q.b <= b + 0.001) z = q; return z; };
    const beat = new Beat({ bpm: S.bpm, div: 12, count: S.bar === 2 ? 4 : S.bar, onStep(k, delay) {
      const b = k / 12, inBar = ((b % S.bar) + S.bar) % S.bar, on = (x) => Math.abs(inBar - x) < 0.01; if (k % 12 === 0 && (env.click || b < 0) && b < total) env.sfx(on(0) ? 'tick2' : 'tock', delay); if (b < 0 || b >= total || s.over) return;
      const c = chord(S.bars[Math.floor((b % S.len) / S.bar)]), root = 36 + ((c.root + 8) % 12) + 4, spb = beat.spb, strum = (len) => voicing(c, 60).forEach((n) => env.voice('accordion', n, 26 + s.wind * 14, len, delay));
      if (S.u === 3) { if (k % 12 === 0) env.voice('bass', on(0) ? root : root + c.iv[2], 66, spb * 0.8, delay); if (k % 12 === 4 || k % 12 === 8) strum(spb * 0.22); if (k % 12 === 0) env.sfx('brush', delay); } else if (S.bar === 3) { if (on(0)) { env.voice('bass', root, 70, spb * 0.9, delay); } if (on(1) || on(2)) { strum(spb * 0.4); env.sfx('brush', delay); } } else { if (on(0) || on(2)) { env.voice('bass', on(0) ? root : root + c.iv[2], 78, spb * 0.8, delay); env.sfx('kick', delay); } if (on(1) || on(3)) { strum(spb * 0.35); env.sfx('clap', delay); } if (k % 6 === 0) env.sfx('shaker', delay); }
      const guide = (bb, inst, v) => { const q = S.notes.find((x) => Math.abs(x.b - bb) < 0.01); if (q) env.voice(inst, q.n + (inst === 'bell' ? 12 : 0), v, q.d * spb * 0.85, delay); }; if (env.hints) guide(b % S.len, 'flute', 42); if (S.canon && b >= S.len + S.canon) guide((b - S.canon) % S.len, 'bell', 40);
    } });
    const sx = (b) => LINE + (b - beat.beat) * S.px;
    const gold = (l) => { l.lit = l.gold = true; s.lit++; s.gold++; s.streak++; s.best = Math.max(s.best, s.streak); env.sfx('lantern'); fx.burst(sx(l.b), l.y - 16, 12, ['#ffe27a', '#fff', '#ff9d4d'], { grav: 40 }); if (s.streak % 12 === 0) { s.leap = 0; fx.say(`${s.streak} in a row!`, 480, 190, '#fff', 34, { weight: 700, stroke: '#0a3f50', lw: 7 }); } };
    const hit = (why) => { s.hull--; s.hurt = 1.4; s.streak = 0; fx.shake = 10; env.sfx('crash'); fx.burst(s.x + 20, s.y, 22, ['#fff', '#bfeaf2'], { up: 90 }); fx.say(why, s.x + 40, s.y - 120, '#fff', 26, { weight: 700, stroke: '#0a3f50', lw: 6 }); if (s.hull <= 0) end(false); };
    return {
      s,
      noteOn(n, v, src) {
        if (s.over) return; if (n < 60) { s.left.add(n); if (s.chk <= 0) s.chk = 0.06; return; } s.to = rowY(Math.min(n, 83));
        let best = null; for (const l of lanterns) if (!l.gold && l.b - beat.beat < 2) { const o = beat.off(l.b, env.skew); if (o > -REACH && o < REACH && (!best || Math.abs(o) < Math.abs(best.o))) best = { l, o }; } if (best) { if (src !== 'bot') env.learn(best.o); if (pc(best.l.n) === pc(n)) { s.to = best.l.y; gold(best.l); if (Math.abs(best.o) > 0.1) fx.say(best.o < 0 ? 'early' : 'late', s.x, s.y + 52, '#d9f2f4', 17, { weight: 600 }); } else s.streak = 0; }
      },
      blow() {
        const pcs = new Set([...s.left].map(pc)), now = zoneAt(beat.beat), next = zoneAt(beat.beat + S.bar * 0.45), z = [next, now].find((q) => q.c.pcs.every((p) => pcs.has(p))); if (z) { if (!z.done) { z.done = true; s.full++; fx.say('Full sail!', s.x, s.y - 118, '#fff', 28, { weight: 700, stroke: '#0a3f50', lw: 6 }); env.sfx('gust'); } s.wind = 1; s.kind = kindOf(z.c); } else if (isTriad(pcs) && s.wind < 0.5) { s.wind = Math.min(0.5, s.wind + 0.2); fx.say('Wrong wind', s.x, s.y - 112, '#cfe9ef', 20, { weight: 600, stroke: '#0a3f50', lw: 5 }); }
      },
      noteOff(n) { s.left.delete(n); }, pedal() {},
      tint(n) {
        if (!env.hints) return null; const b = beat.beat; if (n < 60) { const z = zoneAt(b + S.bar * 0.3), v = voicing(z.c, 50); return z.c.pcs.includes(pc(n)) && n >= 43 ? { color: KIND[kindOf(z.c)], label: v.includes(n) ? (pc(n) === z.c.root ? short(z.c) : '•') : '' } : null; }
        const l = lanterns.find((a) => !a.gold && a.b > b - 0.15); return l && l.n === n && l.b - b < 2.5 ? { color: '#ffe27a', label: '♪' } : null;
      },
      bot() {
        const b = beat.beat, z = zoneAt(b + 0.04), i = zones.indexOf(z); if (i !== s.zi && b > -0.05) { s.zi = i; if (!(env.level === 2 && i > 5 && i < 9)) voicing(z.c, 50).forEach((n) => env.press(n, 60, barSec * 0.8)); }
        const l = lanterns[s.li]; if (l && b >= l.b - 0.03) { s.li++; env.press(l.n, 80, Math.max(0.12, l.d * beat.spb * 0.85)); }
      },
      update(dt) {
        s.t += dt; fx.update(dt); if (s.over) return; beat.update(dt); if (s.chk > 0 && (s.chk -= dt) <= 0) this.blow(); const b = beat.beat, z = zoneAt(b); s.leap += dt; s.hurt = Math.max(0, s.hurt - dt); s.bolt = Math.max(0, s.bolt - dt * 1.4); if (z.storm && !z.boom && b >= z.b) { z.boom = true; s.bolt = 1; env.sfx('thunder'); } s.storm = !!z.storm;
        if (b > 0) s.wind = Math.max(0, s.wind - dt / (barSec * (z.storm ? 2.8 : 3.8))); s.x += (LINE - 175 + 175 * Math.min(1, s.wind * 1.5) - s.x) * Math.min(1, dt * 1.6); const oy = s.y; s.y += (s.to - s.y) * Math.min(1, dt * 13); s.tilt += ((s.y - oy) / Math.max(dt, 0.001) / 1500 - s.tilt) * Math.min(1, dt * 9);
        if (s.wind <= 0.02) { if ((s.starve += dt) > 2.2) { s.starve = 0; s.grab = 1; s.wind = 0.6; env.sfx('growl'); hit('The kraken!'); } } else s.starve = 0; s.grab = Math.max(0, s.grab - dt * 0.9);
        if (Math.random() < dt * 24) fx.p.push({ x: s.x - 40, y: s.y + 20 + Math.random() * 10, vx: -S.px / beat.spb, vy: 0, grav: 0, size: 3 + Math.random() * 4, life: 0.7, t: 0, color: '#e9fbff' });
        for (const l of lanterns) if (!l.past && beat.off(l.b) > REACH + 0.06 + Math.max(0, -env.skew)) { l.past = true; if (!l.lit) { if (Math.abs(l.y - s.y) < 24) { l.lit = true; s.lit++; env.sfx('tick'); } s.streak = 0; } }
        for (const k of rocks) if (!k.hit && !s.hurt && Math.abs(sx(k.b) - s.x) < 40 && Math.abs(k.y - s.y) < 30) { k.hit = true; hit('Rocks!'); } if (!s.over && b > total + 0.5) end(true);
      },
      draw(g) {
        const D = Math.max(0, beat.beat) * S.px, tgt = s.storm ? 1 : 0; s.dark = lerp(s.dark, tgt, 0.05); const dk = s.dark, hz = 128; g.save(); if (fx.shake) g.translate(Math.sin(s.t * 80) * fx.shake * 0.6, 0);
        g.fillStyle = vgrad(g, 0, hz, ...S.sky); g.fillRect(-20, 0, W + 40, hz); circ(g, 700, 96, 44, '#fff6d8'); glow(g, 700, 96, 150, '#fff1c4', 0.55);
        for (let i = 0; i < 6; i++) { const x = ((i * 233 - D * 0.05) % 1300 + 1300) % 1300 - 150, y = 34 + (i * 37) % 50; g.fillStyle = 'rgba(255,255,255,.65)'; g.beginPath(); g.ellipse(x, y, 60, 9, 0, 0, 7); g.ellipse(x + 26, y - 9, 34, 10, 0, 0, 7); g.fill(); }
        const hill = [['#6fb58a', '#4f9a78'], ['#c96f5e', '#a95555'], ['#3a2a5a', '#2c1f48'], ['#8a9ba5', '#748791'], ['#4a4a6b', '#3a3a58']][env.level]; for (let i = 0; i < 4; i++) { const x = ((i * 410 - D * 0.12) % 1640 + 1640) % 1640 - 250; shape(g, `M${x} ${hz} q50 -${40 + i * 9} 96 -22 q40 -34 84 22z`, hill[0]); shape(g, `M${x + 90} ${hz} q34 -30 100 0z`, hill[1]); }
        g.fillStyle = vgrad(g, hz, H, ...S.sea); g.fillRect(-20, hz, W + 40, H - hz); if (s.leap < 1.5) { const q = s.leap / 1.5; for (let i = 0; i < 3; i++) { const a = clamp(q * 1.3 - i * 0.12), x = 520 + i * 70 + a * 150, y = 176 - Math.sin(a * Math.PI) * 88; if (a > 0 && a < 1) { g.save(); g.translate(x, y); g.rotate((a - 0.5) * 2.2); shape(g, 'M-34 4 Q-6 -22 34 0 Q42 4 34 6 Q0 14 -34 4z M-30 3 l-16 -12 l4 14 l-6 10z M0 -10 l-6 -14 l16 10z', '#3f6f9a', '#17323b', 2.5); g.restore(); } } }
        [64, 67, 71, 74, 77].forEach((n) => { const y = rowY(n); g.beginPath(); for (let x = -10; x <= W + 10; x += 14) g.lineTo(x, y + Math.sin((x + D) / 38 + n) * (2.4 + dk * 3)); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2.5; g.stroke(); });
        for (let i = 0; i < 46; i++) { const px = 0.85 + (i % 5) * 0.06, x = ((i * 131.7 - D * px) % 1040 + 1040) % 1040 - 40, y = 146 + (i * 71) % 390; shape(g, `M${x} ${y} q9 -7 18 0 q9 7 18 0`, null, 'rgba(255,255,255,.28)', 2); }
        for (const z of zones) { const x = sx(z.b); if (x > -90 && x < W + 60) { const on = z.done; line(g, [[x, 140], [x, 520]], 'rgba(255,255,255,.3)', 2); circ(g, x, 508, 13, '#fff'); line(g, [[x, 500], [x, 442]], '#fff', 4); shape(g, `M${x + 2} 436 h78 l-12 18 l12 18 h-78z`, KIND[kindOf(z.c)], on ? '#fff' : null, 4); text(g, short(z.c), x + 33, 455, 24, '#17323b', { weight: 700 }); } }
        for (let b = Math.ceil(beat.beat - 2); b < beat.beat + 5; b++) if (b >= 0) circ(g, sx(b), 508, 4, 'rgba(255,255,255,.55)'); const sees = (o) => (S.mist ? clamp((s.x + 330 - sx(o.b)) / 120) : 1);
        { const q = Math.max(0, 1 - beat.phase * 3); line(g, [[LINE, 136], [LINE, 498]], `rgba(255,255,255,${0.25 + q * 0.3})`, 3); circ(g, LINE, 508, 10 + q * 5, null, '#fff', 3); }
        const things = [...lanterns.map((o) => ({ o, y: o.y, l: 1 })), ...rocks.map((o) => ({ o, y: o.y })), { boat: 1, y: s.y }].filter((a) => a.boat || (sx(a.o.b) > -90 && sx(a.o.b) < W + 90)).sort((a, b) => a.y - b.y);
        for (const a of things) { if (a.boat) { boat(g); continue; } g.globalAlpha = sees(a.o); if (g.globalAlpha > 0) { if (a.l) lantern(g, a.o, sx(a.o.b)); else rock(g, a.o, sx(a.o.b)); } g.globalAlpha = 1; } kraken(g);
        const hx = sx(total) + 260; if (hx < W + 260) { shape(g, `M${hx - 90} 480 q20 -150 130 -160 q120 0 190 160z`, '#d9b27a', '#7c5a3a', 4); shape(g, `M${hx + 14} 330 l12 -170 h40 l12 170z`, '#fff', '#7c3a35', 4); [0, 1].forEach((i) => shape(g, `M${hx + 18 + i * 4} ${290 - i * 62} l3 -30 h${50 - i * 9} l3 30z`, '#e2503c')); rect(g, hx + 26, 128, 40, 34, 3, '#ffe27a', '#7c3a35', 4); shape(g, `M${hx + 18} 128 l28 -26 l28 26z`, '#e2503c', '#7c3a35', 4); glow(g, hx + 46, 145, 120, '#ffe27a', 0.6); }
        if (S.mist) { for (let i = 0; i < 7; i++) { const x = ((i * 190 - D * 0.3) % 1300 + 1300) % 1300 - 160; g.fillStyle = 'rgba(232,238,240,.22)'; g.beginPath(); g.ellipse(x, 190 + (i * 67) % 270, 190, 34, 0, 0, 7); g.fill(); } const l = g.createLinearGradient(s.x + 170, 0, s.x + 380, 0); l.addColorStop(0, 'rgba(214,224,228,0)'); l.addColorStop(1, 'rgba(214,224,228,.72)'); g.fillStyle = l; g.fillRect(s.x + 170, hz - 20, W, H); }
        if (dk > 0.02) { g.fillStyle = `rgba(28,18,66,${dk * 0.45})`; g.fillRect(-20, 0, W + 40, H); g.strokeStyle = `rgba(215,225,255,${dk * 0.4})`; g.lineWidth = 2; for (let i = 0; i < 70; i++) { const x = (i * 97 + s.t * -500) % 1000, y = (i * 53 + s.t * 900) % 560; g.beginPath(); g.moveTo((x + 1000) % 1000, y); g.lineTo((x + 1000) % 1000 - 9, y + 20); g.stroke(); } if (s.bolt > 0.55) { line(g, [[640, 0], [612, 50], [640, 54], [596, 128]], '#fff', 5); g.fillStyle = `rgba(255,255,255,${(s.bolt - 0.55) * 0.8})`; g.fillRect(0, 0, W, H); } }
        fx.draw(g); g.restore(); hud(g);
      },
    };
    function kraken(g) { // rises at the left edge as the wind dies
      const k = Math.max(s.grab, clamp((0.45 - s.wind) * 2.4)); if (k <= 0) return; for (let i = 0; i < 4; i++) { const x = 18 + i * 34, h = (120 + (i % 2) * 60) * k, y = 500 - (i % 3) * 70, w = Math.sin(s.t * 3 + i * 1.4) * 22; g.lineCap = 'round'; shape(g, `M${x} ${y} C${x - 20 + w} ${y - h * 0.4} ${x + 50 + w} ${y - h * 0.6} ${x + 20 + w * 1.6 + s.grab * 90} ${y - h}`, null, '#3a1a3e', 32); shape(g, `M${x} ${y} C${x - 20 + w} ${y - h * 0.4} ${x + 50 + w} ${y - h * 0.6} ${x + 20 + w * 1.6 + s.grab * 90} ${y - h}`, null, '#a8486e', 24); oval(g, x, y + 4, 34, 8, 'rgba(255,255,255,.55)'); } g.lineCap = 'butt';
      const y = 330 - k * 30; g.globalAlpha = k; shape(g, `M-40 ${y + 80} q0 -110 60 -110 q56 0 56 110z`, '#a8486e', '#3a1a3e', 5); [8, 46].forEach((x) => { circ(g, x, y + 20, 14, '#ffe27a', '#3a1a3e', 4); rect(g, x - 2, y + 11, 5, 18, 2, '#1a0a1c'); }); g.globalAlpha = 1;
    }
    function lantern(g, l, x) { const y = l.y + Math.sin(s.t * 2 + l.b) * 2; oval(g, x, y + 13, 24, 6, 'rgba(6,50,66,.4)'); if (l.lit) glow(g, x, y - 8, l.gold ? 76 : 44, '#ffe27a', l.gold ? 0.85 : 0.4); oval(g, x, y + 2, 17, 12, l.gold ? '#ffcf3a' : l.lit ? '#ffe9a8' : '#17323b', '#fff', 3, -0.3); if (l.sharp) text(g, '♯', x - 30, y, 30, '#fff', { font: 'serif' }); line(g, [[x + 15, y - 2], [x + 15, y - 54]], '#fff', 4); rect(g, x + 7, y - 74, 17, 22, 4, l.lit ? '#ffe27a' : '#386674', '#fff', 3); }
    function rock(g, k, x) { const y = k.y; oval(g, x, y + 20, 54, 10, 'rgba(255,255,255,.6)'); shape(g, `M${x - 44} ${y + 20} l10 -36 l20 -${14 + k.k * 14} l20 14 l14 -8 l24 44z`, '#54465a', '#2d2434', 4); shape(g, `M${x - 14} ${y - 26 - k.k * 14} l18 16 l-10 30z`, '#7f6d84'); }
    function boat(g) {
      if (s.hurt && Math.floor(s.t * 14) % 2) return; const w = s.wind, c = KIND[s.kind]; g.save(); g.translate(s.x, s.y + Math.sin(s.t * 3) * 2); oval(g, 0, 24, 70, 9, 'rgba(6,50,66,.35)'); g.rotate(clamp(s.tilt, -0.35, 0.35) + Math.sin(s.t * 2.2) * 0.03); g.lineJoin = 'round';
      line(g, [[0, 4], [0, -104]], '#5b3420', 6); const b = 14 + 46 * w; shape(g, `M4 -100 Q${b + 22} -62 ${20 + w * 40} -10 L4 -8Z`, '#fff8ea', '#5b3420', 4); shape(g, `M4 -62 Q${b * 0.85 + 10} -46 ${b * 0.62 + 18} -34 L4 -32Z`, c); shape(g, `M-5 -92 Q${-20 + w * 6} -40 -46 -10 L-5 -8Z`, c, '#5b3420', 4); shape(g, `M0 -104 l-${20 + Math.sin(s.t * 9) * 4} -7 l20 -8z`, '#e2503c');
      shape(g, 'M-58 0 L64 0 Q52 26 26 27 L-32 27 Q-52 22 -58 0Z', '#c4482f', '#5b2016', 4); line(g, [[-54, 9], [58, 9]], '#ffd9a0', 4); circ(g, -26, -11, 9, '#ffd9b5', '#5b2016', 3); shape(g, 'M-37 -14 h22 l-4 -9 h-14z', '#25476b', '#5b2016', 3); g.restore();
    }
    function hud(g) {
      const b = beat.beat, i0 = zones.indexOf(zoneAt(b)); rect(g, 18, 14, 330, 62, 31, 'rgba(9,48,64,.82)'); text(g, 'Wind', 62, 46, 22, '#fff', { weight: 700 }); for (let i = 0; i < 4; i++) { const z = zones[i0 + i]; if (!z) break; const x = 132 + i * 60, c = KIND[kindOf(z.c)]; circ(g, x, 45, i ? 21 : 27, i ? 'rgba(255,255,255,.14)' : c, i ? c : z.done ? '#fff' : null, i ? 2 : 4); text(g, short(z.c), x, 47, i ? 17 : 23, i ? '#fff' : '#17323b', { weight: 700 }); }
      rect(g, 364, 34, 190, 20, 10, 'rgba(9,48,64,.82)'); if (s.wind > 0.03) rect(g, 367, 37, 184 * s.wind, 14, 7, s.wind < 0.3 ? '#ff6d4d' : KIND[s.kind]); rect(g, 716, 14, 226, 48, 24, 'rgba(9,48,64,.82)'); circ(g, 742, 38, 9, '#ffcf3a'); text(g, `${s.gold} / ${lanterns.length}`, 760, 40, 21, '#fff', { weight: 700, align: 'left' }); for (let i = 0; i < 4; i++) shape(g, `M${862 + i * 18} 32 h14 l-3 11 h-8z`, i < s.hull ? '#ff7d4d' : '#48707c');
      if (s.wind < 0.3 && b > 0 && !s.over) text(g, `Play ${short(zoneAt(b + S.bar * 0.3).c)}!`, s.x + 30, s.y - 122, 28, '#fff', { weight: 700, stroke: '#7c1f2a', lw: 7 }); if (b < 0) { text(g, S.sub, 480, 200, 44, '#fff', { weight: 700, stroke: '#0a3f50', lw: 9 }); text(g, String(Math.ceil(-b)), 480, 290, 96, '#fff', { weight: 700, stroke: '#0a3f50', lw: 14 }); }
    }
    function end(won) { const q = s.gold / lanterns.length; env.sfx(won ? 'win' : 'growl'); s.over = { title: won ? 'Safe harbour' : 'Lost at sea', lines: [`${s.gold} of ${lanterns.length} notes in time, ${s.lit - s.gold} lanterns grazed`, `${s.full} of ${zones.length} full sails`, `Best run ${s.best} notes, hull ${Math.max(0, s.hull)} of 4`], stars: won ? 1 + (q >= 0.55 ? 1 : 0) + (q >= 0.8 && s.full >= zones.length * 0.7 ? 1 : 0) : 0 }; }
  },
};
