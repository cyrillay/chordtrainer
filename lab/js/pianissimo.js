// Pianissimo: a cat burglar crosses a manor by playing a melody softly enough
// not to wake the owl. The sustain pedal is the hiding place.
import { W, H, F, Fx, Script, TAU, circ, clamp, ease, glow, lerp, line, oval, pc, rect, shape, text, vgrad } from './util.js';

const N = { C: 60, D: 62, E: 64, F: 65, G: 67, A: 69, B: 71, c: 72, 'd#': 75, d: 74, e: 76 };
const ROOMS = [
  { name: 'The hall', tune: 'Au clair de la lune', notes: 'C C C D E D C E D D C', marks: { 0: 'mf', 7: 'p' }, wall: ['#26305c', '#161b3a'], stir: [16] },
  { name: 'The library', tune: 'Für Elise', notes: 'e d# e d# e B d c A', marks: { 0: 'p', 5: 'pp' }, wall: ['#3c2850', '#1e1430'], stir: [7, 13] },
  { name: 'The nursery', tune: 'Brahms, Lullaby', notes: 'E E G E E G E G c B A A G', marks: { 0: 'p', 3: 'pp', 8: 'p', 10: 'pp' }, wall: ['#1c4048', '#0e2229'], stir: [6, 11, 11] },
].map((r) => ({ ...r, list: r.notes.split(' ').map((k) => N[k]), names: r.notes.split(' ').map((k) => k.toUpperCase().replace('#', '♯')) }));

export const pianissimo = {
  id: 'pianissimo', title: 'Pianissimo', trains: 'Touch and dynamics', accent: '#f7d774', ground: '#161b3a',
  line: 'Cross the manor on a melody. Play it softly, or the owl wakes up.',
  how: ['Each floorboard is a note. Play it to take a step.', 'Stay under the marking on the floor: mf, p or pp. On a computer keyboard, hold Shift to play softly.', 'When the owl stirs, hold the sustain pedal to hide (Space, or any key below C3).'],
  create(env) {
    const fx = new Fx(), sc = new Script();
    const s = { t: 0, room: 0, step: -1, x: 60, hop: 1, from: 60, noise: 0, owl: 'sleep', owlT: 0, clock: 0, stirs: 0, hide: false, hideK: 0, low: new Set(), ped: false, vel: null, cal: [], base: null, seen: 0, sum: 0, count: 0, slide: 0, flash: 0, over: null, doneT: 0 };
    const room = () => ROOMS[s.room], gap = () => 740 / (room().list.length - 1), bx = (i) => (i < 0 ? 46 : 110 + i * gap());
    const mark = (i) => { let m = 'p'; for (const k in room().marks) if (k <= i) m = room().marks[k]; return m; };
    const limit = (i) => s.base + { mf: 45, p: 24, pp: 11 }[mark(i)];
    const wake = () => { if (s.owl === 'sleep') { s.owl = 'stir'; s.owlT = 0; env.sfx('hoot'); } };
    const setHide = () => { const h = s.ped || s.low.size > 0; if (h !== s.hide) { s.hide = h; env.sfx('hide'); } };
    return {
      s,
      noteOn(n, v) {
        if (s.over || s.slide) return;
        s.vel = { v, t: 0 };
        if (s.base === null) { s.cal.push(v); if (s.cal.length === 3) { s.base = clamp([...s.cal].sort((a, b) => a - b)[1], 14, 45); s.vel = null; } return; }
        if (n < 48) { s.low.add(n); setHide(); return; }
        const i = s.step + 1, over = v - limit(i), loud = s.ped ? 1.7 : 1; s.sum += v; s.count++;
        if (i >= room().list.length) return;
        if (pc(n) !== pc(room().list[i])) { s.noise += 0.28 * loud; env.sfx('creak'); fx.say('creak', s.x, 380, '#ffb4a0', 26, { font: F.serif, weight: 'italic 600' }); return; }
        if (s.hide) { fx.say('Lift the pedal to move', s.x + 60, 340, '#cfe0ff', 22, { font: F.serif }); return; }
        s.noise += (over > 0 ? 0.16 + over / 55 : 0.03) * loud; s.from = s.x; s.step = i; s.hop = 0;
        if (over > 0) { env.sfx('creak'); fx.say('too loud', bx(i), 370, '#ff9d86', 26, { font: F.serif, weight: 'italic 600' }); fx.shake = 5; } else { env.sfx('step'); fx.burst(bx(i), 440, 5, '#f7d774', { speed: 60, grav: -40, size: 2.5 }); }
      },
      noteOff(n) { if (s.low.delete(n)) setHide(); },
      pedal(on) { s.ped = on; setHide(); },
      tint(n) { return env.hints && s.base !== null && !s.hide && !s.slide && n >= 48 && n === room().list[s.step + 1] ? { color: '#f7d774', label: mark(s.step + 1) } : null; },
      bot(dt) {
        sc.update(dt); if (s.over || s.slide) return;
        if (s.owl !== 'sleep') { if (!s.bh) { s.bh = true; sc.q = []; sc.at(0.45, () => env.pedal(true)); } return; }
        if (s.bh) { s.bh = false; sc.at(0.3, () => env.pedal(false)); sc.at(0.9, () => {}); return; }
        if (!sc.idle) return;
        if (s.base === null) { [0.6, 1.2, 1.8].forEach((d) => sc.at(d, () => env.press(67, 24, 0.4))); sc.at(3, () => {}); return; }
        const i = s.step + 1; if (i >= room().list.length) return;
        const loud = s.room === 1 && (i === 3 || i === 4) && !s.seen, v = loud ? 92 : limit(i) - 9;
        sc.at(0.05, () => env.press(room().list[i], v, 0.4)); sc.at(s.room === 1 ? 0.38 : 0.56, () => {});
      },
      update(dt) {
        s.t += dt; fx.update(dt); if (s.vel) s.vel.t += dt; if (s.over) return;
        s.noise = Math.max(0, s.noise - dt * 0.09); s.hideK += ((s.hide ? 1 : 0) - s.hideK) * Math.min(1, dt * 12); s.flash = Math.max(0, s.flash - dt * 1.6);
        if (s.hop < 1) s.hop = Math.min(1, s.hop + dt * 4.5); s.x = lerp(s.from, bx(s.step), ease(s.hop));
        if (Math.floor(s.t) !== Math.floor(s.t - dt)) env.sfx('tick');
        if (s.slide) { s.slide += dt * 1.3; if (s.slide >= 1) { s.slide = 0; s.room++; s.step = -1; s.x = s.from = 46; s.noise = 0; s.clock = 0; s.stirs = 0; } return; }
        s.owlT += dt; if (s.base !== null) s.clock += dt;
        const st = room().stir; if (s.owl === 'sleep' && s.clock > st[s.stirs % st.length] && s.step >= 0) { s.clock = 0; s.stirs++; wake(); }
        if (s.noise >= 1) { s.noise = 1; wake(); }
        if (s.owl === 'stir' && s.owlT > 1.5) { s.owl = 'look'; s.owlT = 0; }
        if (s.owl === 'look') {
          if (!s.hide && s.owlT > 0.12) { s.seen++; s.owl = 'sleep'; s.owlT = 0; s.noise = 0; s.step = -1; s.from = s.x = 46; s.hop = 1; s.clock = 0; s.flash = 1; fx.shake = 10; env.sfx('caught'); fx.say('Seen! Back to the door', W / 2, 330, '#fff4c4', 40, { font: F.serif, weight: 600 }); } else if (s.owlT > 2.4) { s.owl = 'sleep'; s.owlT = 0; s.noise = 0; s.clock = 0; }
        }
        if (s.step === room().list.length - 1 && s.hop >= 1 && s.owl === 'sleep' && (s.doneT += dt) > 0.7) {
          s.doneT = 0;
          if (s.room < ROOMS.length - 1) s.slide = 0.001; else { env.sfx('win'); s.over = { title: 'Not a sound', lines: ['The golden metronome is yours', s.seen ? `Seen ${s.seen} time${s.seen > 1 ? 's' : ''}` : 'Never seen', `Average touch ${Math.round(s.sum / Math.max(1, s.count))} of 127`] }; }
        }
      },
      draw(g) {
        const k = s.slide ? ease(s.slide) : 0; g.save(); if (fx.shake) g.translate(Math.sin(s.t * 90) * fx.shake * 0.6, 0);
        g.save(); g.translate(-W * k, 0); drawRoom(g, ROOMS[s.room], true); g.restore();
        if (k && ROOMS[s.room + 1]) { g.save(); g.translate(W * (1 - k), 0); drawRoom(g, ROOMS[s.room + 1], false); g.restore(); }
        fx.draw(g); g.restore(); if (s.flash) { g.fillStyle = `rgba(255,244,190,${s.flash * 0.7})`; g.fillRect(0, 0, W, H); } hud(g);
      },
    };
    function drawRoom(g, r, live) {
      const ri = ROOMS.indexOf(r); g.fillStyle = vgrad(g, 0, 420, ...r.wall); g.fillRect(0, 0, W, 430);
      g.globalAlpha = 0.07; for (let x = 20; x < W; x += 48) for (let y = 30; y < 360; y += 56) shape(g, `M${x} ${y} q9 12 0 24 q-9 -12 0 -24`, '#fff'); g.globalAlpha = 1;
      rect(g, 0, 356, W, 62, 0, 'rgba(0,0,0,.28)'); line(g, [[0, 356], [W, 356]], 'rgba(255,255,255,.12)', 3);
      // window and moon
      const wx = [140, 700, 160][ri]; rect(g, wx - 66, 74, 132, 210, [66, 66, 4, 4], '#0a1030', '#0a0d1d', 10); g.save(); g.beginPath(); g.roundRect(wx - 62, 78, 124, 202, [62, 62, 2, 2]); g.clip(); g.fillStyle = vgrad(g, 70, 290, '#2c4a8c', '#7f9ad1'); g.fillRect(wx - 70, 70, 140, 220); circ(g, wx + 14, 138, 26, '#fff6d2'); circ(g, wx + 6, 132, 5, '#ecdfaa'); [[-40, 110], [-20, 180], [36, 210], [-46, 230]].forEach(([a, b]) => circ(g, wx + a, b, 1.8, '#fff')); g.restore(); line(g, [[wx, 74], [wx, 284]], '#0a0d1d', 6); line(g, [[wx - 66, 180], [wx + 66, 180]], '#0a0d1d', 6);
      shape(g, `M${wx - 60} 284 L${wx + 60} 284 L${wx + 220} 500 L${wx + 20} 500Z`, 'rgba(190,212,255,.10)');
      // furniture
      if (ri === 1) { [40, 175].forEach((x) => { rect(g, x, 96, 120, 262, 4, '#24152f', '#120a19', 6); for (let a = 0; a < 4; a++) { for (let b = 0; b < 8; b++) { const h = 34 + ((a * 5 + b * 7) % 4) * 5; rect(g, x + 9 + b * 13, 154 + a * 62 - h, 11, h, 1, ['#8a4a55', '#4d6a8c', '#b08a4a', '#4f7a5f'][(a + b * 3) % 4]); } rect(g, x + 6, 154 + a * 62, 108, 5, 0, '#120a19'); } }); }
      if (ri !== 1) { [[655, 130], [780, 160]].forEach(([x, y], i) => { rect(g, x - 48, y - 56, 96, 124, 3, '#0d1426', '#a98242', 8); oval(g, x, y + 40, 32, 30, '#2f3c63'); circ(g, x, y - 4, 24, '#c9b594'); const o = live ? clamp(s.noise * 1.6) : 0; [-9, 9].forEach((d) => { oval(g, x + d, y - 6, 5, 5 * o + 0.8, '#fff'); if (o > 0.3) circ(g, x + d + clamp((s.x - x) / 200, -2, 2), y - 6, 2.2, '#111'); }); if (i) rect(g, x - 26, y - 38, 52, 12, 4, '#24305a'); }); }
      if (ri === 2) { circ(g, 340, 392, 0, '#000'); shape(g, 'M288 330 h110 l-12 52 h-86z', '#6d4f7a', '#2a1b33', 5); shape(g, 'M282 396 q60 22 122 0', null, '#2a1b33', 7); }
      drawOwl(g, 480, 196, live);
      // floor
      g.fillStyle = vgrad(g, 418, H, '#54331f', '#22130c'); g.fillRect(0, 418, W, H - 418); const gp = 740 / (r.list.length - 1);
      r.list.forEach((n, i) => {
        const x = 110 + i * gp, now = live && i === s.step + 1 && s.base !== null, done = live && i <= s.step, w = gp - 5;
        shape(g, `M${x - w / 2} 432 L${x + w / 2} 432 L${x + w / 2 + (x - 480) * 0.05} 486 L${x - w / 2 + (x - 480) * 0.05} 486Z`, now ? '#d9a85a' : done ? '#6b4a33' : '#80502f', '#1c0f09', 3);
        if (now) glow(g, x, 448, 70, '#f7d774', 0.35 + 0.15 * Math.sin(s.t * 5));
        text(g, r.names[i], x + (x - 480) * 0.025, 461, 25, now ? '#20110a' : done ? '#a58a72' : '#f3dfc2', { font: F.serif, weight: 700 }); if (r.marks[i]) text(g, r.marks[i], x + (x - 480) * 0.04, 511, 36, '#f7d774', { font: F.serif, weight: 'italic 700' });
      });
      if (ri === 2) { const x = 916; rect(g, x - 26, 408, 52, 26, 3, '#3a2417', '#1c0f09', 4); shape(g, `M${x - 17} 408 L${x - 8} 364 h16 L${x + 17} 408Z`, '#f7c93c', '#7a5510', 3); line(g, [[x, 402], [x + Math.sin(s.t * 4) * 12, 374]], '#7a5510', 3); glow(g, x, 386, 46, '#f7d774', 0.4); } else { rect(g, 896, 290, 58, 140, [28, 28, 0, 0], '#0b0a14', '#2a1a12', 6); circ(g, 908, 366, 4, '#f7c93c'); }
      if (live) drawCat(g);
    }
    function drawOwl(g, x, y, live) {
      const st = live ? s.owl : 'sleep', br = Math.sin(s.t * 1.8) * (st === 'sleep' ? 3 : 0), open = st === 'look' ? 1 : st === 'stir' ? 0.25 + 0.2 * Math.sin(s.t * 9) : 0;
      if (st === 'look') { const sw = Math.sin(s.owlT * 2.4) * 0.5; [-1, 1].forEach((d) => { g.save(); g.translate(x + d * 27, y - 24); g.rotate(sw); shape(g, 'M0 0 L-150 420 L150 420Z', 'rgba(255,232,120,.24)'); g.restore(); }); }
      // clock tower perch
      rect(g, x - 52, y + 84, 104, 160, 3, '#3a2417', '#150c07', 6); circ(g, x, y + 128, 30, '#efe3c4', '#150c07', 5); line(g, [[x, y + 128], [x + Math.cos(s.t / 3) * 20, y + 128 + Math.sin(s.t / 3) * 20]], '#150c07', 3); line(g, [[x, y + 128], [x + 8, y + 116]], '#150c07', 4); circ(g, x + Math.sin(s.t * 3) * 18, y + 206, 9, '#f7c93c'); line(g, [[x, y + 166], [x + Math.sin(s.t * 3) * 18, y + 206]], '#f7c93c', 2);
      shape(g, `M${x - 72} ${y + 84} C${x - 92} ${y - 20 - br} ${x - 74} ${y - 74 - br} ${x - 60} ${y - 92 - br} L${x - 34} ${y - 70 - br} Q${x} ${y - 82 - br} ${x + 34} ${y - 70 - br} L${x + 60} ${y - 92 - br} C${x + 74} ${y - 74 - br} ${x + 92} ${y - 20 - br} ${x + 72} ${y + 84}Z`, '#7b5a4a', '#1b110d', 5);
      oval(g, x, y + 46, 44, 38, '#cdb08d'); for (let a = 0; a < 3; a++) for (let b = -1; b <= 1; b++) shape(g, `M${x + b * 24 - 9} ${y + 28 + a * 18} q9 13 18 0`, null, '#8d6a4e', 3);
      [-1, 1].forEach((d) => { const ex = x + d * 27, ey = y - 24 - br; circ(g, ex, ey, 27, '#e8d3ae', '#1b110d', 4); if (open > 0.05) { oval(g, ex, ey, 20, 20 * open, '#ffd52e', '#1b110d', 3); circ(g, ex + clamp((s.x - x) / 60, -6, 6), ey + 3, 8 * open, '#111'); if (st === 'look') glow(g, ex, ey, 60, '#ffe878', 0.5); } else line(g, [[ex - 16, ey + 4], [ex - 6, ey + 9], [ex + 6, ey + 9], [ex + 16, ey + 4]], '#1b110d', 4); });
      shape(g, `M${x - 9} ${y - 12 - br} L${x + 9} ${y - 12 - br} L${x} ${y + 8 - br}Z`, '#f0a030', '#1b110d', 3); [-24, 24].forEach((d) => oval(g, x + d, y + 86, 14, 7, '#f0a030', '#1b110d', 3));
      if (st === 'sleep') for (let i = 0; i < 3; i++) { const p = (s.t * 0.35 + i / 3) % 1; g.globalAlpha = Math.sin(p * Math.PI) * (live ? 1 - s.noise * 0.7 : 1); text(g, 'z', x + 74 + p * 46, y - 70 - p * 62, 18 + p * 22, '#dfe8ff', { font: F.serif, weight: 'italic 600' }); } g.globalAlpha = 1;
      if (st === 'stir') text(g, 'Hoo?', x + 118, y - 86, 38, '#ffd52e', { font: F.serif, weight: 'italic 700' });
    }
    function drawCat(g) {
      const x = s.x, y = 436 - Math.sin(clamp(s.hop) * Math.PI) * 30, h = s.hideK; oval(g, x, 438, 30, 6, 'rgba(0,0,0,.4)'); g.save(); g.translate(x, y); g.lineJoin = 'round'; g.lineCap = 'round';
      if (h > 0.5) { // disguised as a vase
        const q = 0.8 + 0.2 * h; g.scale(q, q); shape(g, 'M18 -6 q26 0 22 -26', null, '#15131c', 7); [[-14, -84, -0.3], [0, -96, 0], [14, -84, 0.3]].forEach(([a, b, r], i) => { line(g, [[a / 3, -52], [a, b]], '#4f8a55', 3); g.save(); g.translate(a, b); g.rotate(r); [0, 1, 2, 3, 4].forEach((p) => circ(g, Math.cos(p / 5 * TAU) * 7, Math.sin(p / 5 * TAU) * 7, 5, ['#e98a9b', '#f3d06a', '#a9b8f0'][i])); circ(g, 0, 0, 4, '#fff3c4'); g.restore(); });
        shape(g, 'M-14 -54 h28 l-5 10 q22 14 14 34 q-4 10 -12 10 h-22 q-8 0 -12 -10 q-8 -20 14 -34z', '#4a78c8', '#141a33', 4); line(g, [[-20, -22], [20, -22]], '#dfe8ff', 4); g.restore(); return;
      }
      const tw = Math.sin(s.t * 3) * 6; shape(g, `M-22 -10 q-28 -4 -24 -34 q2 -8 ${8 + tw / 3} -8`, null, '#15131c', 8);
      shape(g, 'M-26 0 q-6 -34 22 -34 h10 q18 0 18 34z', '#1d1a27', '#5c5a86', 2.5); shape(g, 'M-2 -34 l-4 -30 l14 12 q8 -3 16 0 l12 -12 l0 30 q-4 18 -20 18 q-14 0 -18 -18z', '#1d1a27', '#5c5a86', 2.5);
      const bl = s.t % 3.4 < 0.12; [9, 25].forEach((a) => oval(g, a, -36, 5, bl ? 1 : 6, '#f7e36a')); if (!bl) [10, 26].forEach((a) => oval(g, a + 0.6, -36, 1.6, 5, '#15131c')); shape(g, 'M-6 -20 q20 12 38 0 l0 8 q-18 10 -38 0z', '#d8433b'); shape(g, 'M-4 -16 q-20 4 -28 16 l12 2 q8 -10 20 -10z', '#d8433b'); g.restore();
    }
    function hud(g) {
      const r = room(); text(g, r.name, 24, 30, 30, '#fff4dc', { font: F.serif, weight: 700, align: 'left' }); text(g, r.tune, 24, 56, 20, '#c8cdea', { font: F.serif, weight: 'italic 500', align: 'left' });
      // the noise meter is a crescendo hairpin
      const x = 340, w = 280, y = 34; g.save(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y - 17); g.lineTo(x + w, y + 17); g.closePath(); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill(); g.clip(); g.fillStyle = s.noise > 0.7 ? '#ff6d4d' : s.noise > 0.4 ? '#ffb347' : '#f7d774'; g.fillRect(x, y - 20, w * s.noise, 40); g.restore(); line(g, [[x + w, y - 17], [x, y], [x + w, y + 17]], '#fff4dc', 3); text(g, 'Noise', x - 12, y, 21, '#fff4dc', { font: F.serif, weight: 600, align: 'right' });
      if (s.base !== null) { // touch gauge
        const gx = 920, gy = 58, gh = 110, i = Math.min(s.step + 1, r.list.length - 1), l = clamp(limit(i) / 127); rect(g, gx - 9, gy, 18, gh, 9, 'rgba(0,0,0,.45)', '#fff4dc', 2); rect(g, gx - 7, gy + gh * (1 - l), 14, gh * l - 2, 7, 'rgba(120,220,150,.45)');
        line(g, [[gx - 16, gy + gh * (1 - l)], [gx + 16, gy + gh * (1 - l)]], '#8be3a4', 3); text(g, mark(i), gx - 24, gy + gh * (1 - l), 26, '#8be3a4', { font: F.serif, weight: 'italic 700', align: 'right' }); if (s.vel) { const v = s.vel.v / 127; circ(g, gx, gy + gh * (1 - v), 8, v > l ? '#ff6d4d' : '#fff', '#15131c', 2); } text(g, 'Touch', gx, 36, 21, '#fff4dc', { font: F.serif, weight: 600 });
      } else if (!s.over) { rect(g, 190, 96, 580, 128, 8, 'rgba(12,14,34,.94)', '#f7d774', 2); text(g, 'First, your softest touch', W / 2, 134, 36, '#fff4dc', { font: F.serif, weight: 700 }); text(g, 'Play any key three times, as softly as you can', W / 2, 168, 23, '#c8cdea', { font: F.serif, weight: 500 }); for (let i = 0; i < 3; i++) circ(g, W / 2 - 34 + i * 34, 198, 9, i < s.cal.length ? '#f7d774' : 'transparent', '#f7d774', 2); }
      if (s.owl === 'stir' && !s.hide) text(g, 'Hold the pedal!', clamp(s.x, 110, 850), 326, 32, '#fff', { font: F.serif, weight: 700, stroke: '#12101c', lw: 7 });
    }
  },
};
