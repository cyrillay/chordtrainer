// Pianissimo: a cat burglar crosses a manor by playing a melody with the right
// touch. Too loud and the owl wakes. The sustain pedal is the hiding place.
import { W, H, F, Fx, Script, TAU, circ, clamp, ease, glow, lerp, line, oval, pc, rect, shape, text, vgrad } from './util.js';
import { chord, voicing } from './band.js';

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// "p:E4" plays E4 and starts a p marking there. "/" starts the next room.
const parse = (str) => str.split('/').map((part) => { const marks = {}; const list = part.trim().split(/\s+/).map((tok, i) => { const [a, b] = tok.split(':'); if (b) marks[i] = a; const m = (b || a).match(/^([A-G])([♯♭]?)(\d)$/); return { n: PC[m[1]] + (m[2] === '♯' ? 1 : m[2] === '♭' ? -1 : 0) + 12 * (Number(m[3]) + 1), name: m[1] + m[2] }; }); return { list, marks }; });
const ROOMS = [
  { name: 'The hall', sub: 'mf, then p', tune: 'Au clair de la lune', wall: ['#26305c', '#161b3a'], stir: [9, 14], loot: 'the silver bell', harm: [{ 0: 'F', 6: 'C', 10: 'F' }, { 0: 'Gm', 4: 'C', 8: 'F' }],
    notes: 'mf:F4 F4 F4 G4 A4 G4 p:F4 A4 G4 G4 F4 / p:G4 G4 G4 G4 mf:D4 D4 p:G4 F4 E4 D4 C4' },
  { name: 'The library', sub: 'p, then pp', tune: 'Beethoven, Für Elise', wall: ['#3c2850', '#1e1430'], stir: [8, 12], loot: 'the golden bookmark', harm: [{ 0: 'Am', 8: 'Am' }, { 0: 'Am', 4: 'E', 7: 'Am' }],
    notes: 'p:E5 D♯5 E5 D♯5 E5 pp:B4 D5 C5 A4 / p:C4 E4 A4 B4 pp:E4 G♯4 B4 C5' },
  { name: 'The gallery', sub: 'Legato', art: 'legato', tune: 'Minuet in G', wall: ['#5a2a35', '#2c1220'], stir: [5, 12], loot: 'the tiny portrait', harm: [{ 0: 'G', 6: 'G' }, { 0: 'C', 6: 'G' }],
    notes: 'mf:D5 G4 A4 B4 C5 D5 p:G4 / mf:E5 C5 D5 E5 F♯5 p:G5 G4' },
  { name: 'The kitchen', sub: 'Staccato', art: 'stacc', tune: 'Haydn, Surprise Symphony', wall: ['#5b4a2a', '#2c2212'], stir: [6, 13], loot: 'the copper spoon', harm: [{ 0: 'G', 7: 'D' }, { 0: 'G', 7: 'D' }],
    notes: 'p:G4 G4 B4 B4 D5 D5 B4 C5 C5 A4 A4 F♯4 F♯4 D4 / pp:G4 G4 B4 B4 D5 D5 G5 C♯5 C♯5 D5 f:G5' },
  { name: 'The storm', sub: 'f and pp', tune: 'Beethoven, Fifth Symphony', wall: ['#2a3a4c', '#0f1722'], stir: [6, 11], storm: true, loot: 'the bolt of lightning', harm: [{ 0: 'Cm', 4: 'G' }, { 0: 'Cm', 4: 'G7', 8: 'Cm' }],
    notes: 'f:G4 G4 G4 E♭4 F4 F4 F4 D4 / pp:G4 G4 G4 E♭4 A♭4 A♭4 A♭4 G4 E♭5 E♭5 E♭5 f:C5' },
  { name: 'The nursery', sub: 'pp, legato', art: 'legato', tune: 'Brahms, Lullaby', wall: ['#1c4048', '#0e2229'], stir: [5, 9, 9], loot: 'the music box', harm: [{ 0: 'C', 9: 'F', 12: 'C' }, { 0: 'G7', 7: 'G7', 13: 'C' }],
    notes: 'p:E4 E4 G4 E4 E4 G4 pp:E4 G4 C5 B4 A4 A4 G4 / pp:D4 E4 F4 D4 D4 E4 F4 p:D4 F4 B4 A4 pp:G4 B4 C5' },
  { name: 'The vault', sub: 'Crescendo, and run', tune: 'Grieg, Mountain King', art: 'stacc', wall: ['#4a3a12', '#1c1506'], stir: [99], chase: 1.05, loot: 'the golden metronome', harm: [{ 0: 'Am', 7: 'Am' }, { 0: 'Am', 8: 'Am' }],
    notes: 'pp:A4 B4 C5 D5 E5 C5 E5 p:E♭5 B4 E♭5 D5 B♭4 D5 / mf:A4 B4 C5 D5 E5 C5 E5 f:A5 G5 E5 C5 E5 A5' },
].map((r) => ({ ...r, parts: parse(r.notes) }));
const LEVEL = { pp: 11, p: 24, mf: 45, f: 38 };

export const pianissimo = {
  id: 'pianissimo', title: 'Pianissimo', trains: 'Touch and dynamics', accent: '#f7d774', ground: '#161b3a', poster: 1,
  line: 'Cross the manor on a melody. Play it with the right touch, or the owl wakes up.',
  levels: ROOMS.map((r) => ({ name: r.name, sub: r.sub })),
  how: ['Each floorboard is a note. Play it to take a step, in your own time.', 'Stay under pp, p or mf. For f, play loud: the door needs a push. On a computer keyboard, Shift plays softly.', 'When the owl stirs, hold the sustain pedal to hide (Space, or any key below C3).', 'Clean steps pick up the candles.'],
  create(env) {
    const fx = new Fx(), sc = new Script(), lv = ROOMS[env.level] || ROOMS[0], total = lv.parts.reduce((a, p) => a + p.list.length, 0);
    const s = { t: 0, part: 0, step: -1, x: 46, hop: 1, from: 46, noise: 0, owl: 'sleep', owlT: 0, clock: 0, stirs: 0, hide: false, hideK: 0, low: new Set(), down: new Map(), ped: false, vel: null, cal: null, base: 22, seen: 0, clean: lv.parts.map(() => new Set()), slide: 0, flash: 0, bolt: 0, wob: 0, dark: -60, loot: false, prev: null, over: null, doneT: 0 };
    if (env.demo) s.base = 20; else if (env.midi) { if (env.level && env.save.base) s.base = env.save.base; else s.cal = []; }
    const room = () => lv.parts[s.part], gap = (p = room()) => 740 / (p.list.length - 1), bx = (i) => (i < 0 ? 46 : 110 + i * gap());
    const mark = (i, p = room()) => { let m = 'p'; for (const k in p.marks) if (Number(k) <= i) m = p.marks[k]; return m; }, limit = (i) => s.base + LEVEL[mark(i)];
    const wake = () => { if (s.owl === 'sleep' && !s.loot) { s.owl = 'stir'; s.owlT = 0; env.sfx('hoot'); } };
    const setHide = () => { const h = s.ped || s.low.size > 0; if (h !== s.hide) { s.hide = h; s.prev = null; env.sfx('hide'); } };
    const say = (t, x, y, c, z = 26) => fx.say(t, x, y, c, z, { font: F.serif, weight: 'italic 600', stroke: '#12101c', lw: 5 });
    const caught = (why) => { s.seen++; s.owl = 'sleep'; s.owlT = 0; s.noise = 0; s.step = -1; s.from = s.x = 46; s.hop = 1; s.clock = 0; s.flash = 1; s.dark = -60; s.prev = null; s.clean[s.part].clear(); fx.shake = 10; env.sfx('caught'); fx.say(why, W / 2, 330, '#fff4c4', 38, { font: F.serif, weight: 600, stroke: '#12101c', lw: 7 }); };
    return {
      s,
      noteOn(n, v, src) {
        if (s.over || s.slide) return; s.vel = { v, t: 0 };
        if (src === 'keys' || src === 'touch') { s.cal = null; s.base = src === 'keys' ? 22 : 30; }
        if (s.cal) { s.cal.push(v); if (s.cal.length === 3) { s.base = clamp([...s.cal].sort((a, b) => a - b)[1], 14, 45); env.save.base = s.base; env.keep(); s.cal = null; s.vel = null; } return; }
        if (n < 48) { s.low.add(n); setHide(); return; } s.down.set(n, { t: s.t, i: s.step + 1 });
        const i = s.step + 1, L = room().list, loud = s.ped ? 1.7 : 1; if (i >= L.length) return;
        if (pc(n) !== pc(L[i].n)) { s.noise += 0.26 * loud; env.sfx('creak'); say('creak', s.x, 380, '#ffb4a0'); return; }
        if (s.hide) { say('Lift the pedal to move', s.x + 60, 340, '#cfe0ff', 22); return; }
        const m = mark(i), over = v - limit(i); let ok = true;
        if (m === 'f') { if (over < 0) { say('Louder!', bx(i), 366, '#ffd27a', 30); env.sfx('rim'); return; } s.bolt = 1; fx.shake = 7; env.sfx(i % 4 === 3 || i === L.length - 1 ? 'thunder' : 'timp'); }
        else if (over > 0) { ok = false; s.noise += (0.16 + over / 55) * loud; env.sfx('creak'); say('too loud', bx(i), 370, '#ff9d86'); fx.shake = 5; } else s.noise += 0.02 * loud;
        if (lv.art === 'legato' && s.prev && s.prev.n !== n && s.prev.off !== null && s.t - s.prev.off > 0.1) { ok = false; s.noise += clamp((s.t - s.prev.off) * 0.3, 0.1, 0.3); s.wob = 1; say('keep it joined', bx(i), 344, '#ffc9a8', 24); }
        s.prev = { n, off: null }; s.from = s.x; s.step = i; s.hop = 0; env.sfx('step');
        const h = lv.harm[s.part][i]; if (h) voicing(chord(h), 53).forEach((q) => env.voice('strings', q, m === 'f' ? 60 : 34, 2.6)); if (ok) { s.clean[s.part].add(i); env.voice('bell', L[i].n + 12, 20, 0.3, 0.05); fx.burst(bx(i), 398, 7, ['#f7d774', '#fff'], { speed: 80, grav: -40, size: 2.5 }); }
      },
      noteOff(n) { if (s.low.delete(n)) setHide(); s.down.delete(n); if (s.prev?.n === n) s.prev.off = s.t; },
      pedal(on) { s.ped = on; setHide(); },
      tint(n) { const i = s.step + 1; return env.hints && !s.cal && !s.hide && !s.slide && n >= 48 && n === room().list[i]?.n ? { color: mark(i) === 'f' ? '#ff9a4d' : '#f7d774', label: mark(i) } : null; },
      bot(dt) {
        sc.update(dt); if (s.over || s.slide) return; if (s.owl !== 'sleep') { if (!s.bh) { s.bh = true; sc.q = []; if (s.bn) env.release(s.bn); sc.at(0.4, () => env.pedal(true)); } return; } if (s.bh) { s.bh = false; sc.at(0.3, () => env.pedal(false)); sc.at(0.8, () => {}); return; }
        if (!sc.idle) return; const i = s.step + 1, L = room().list; if (i >= L.length || s.t < 0.8) return; const m = mark(i), oops = env.level === 1 && !s.part && (i === 3 || i === 4) && !s.slip, v = m === 'f' ? 100 : oops ? 92 : limit(i) - 8, tempo = lv.chase ? 0.3 : lv.art === 'stacc' ? 0.36 : 0.44; if (oops && i === 4) s.slip = true;
        sc.at(0.02, () => { s.bn = L[i].n; env.press(L[i].n, v, lv.art === 'stacc' ? 0.12 : tempo + (lv.art === 'legato' && L[i + 1]?.n !== L[i].n ? 0.12 : -0.08)); }); sc.at(tempo, () => {});
      },
      update(dt) {
        s.t += dt; fx.update(dt); if (s.vel) s.vel.t += dt; for (const k of ['flash', 'bolt']) s[k] = Math.max(0, s[k] - dt * 1.6); s.wob = Math.max(0, s.wob - dt * 1.3); if (s.over || s.cal) return;
        s.noise = Math.max(0, s.noise - dt * 0.09); s.hideK += ((s.hide ? 1 : 0) - s.hideK) * Math.min(1, dt * 12); if (s.hop < 1) s.hop = Math.min(1, s.hop + dt * 5); s.x = lerp(s.from, bx(s.step), ease(s.hop)); if (Math.floor(s.t) !== Math.floor(s.t - dt)) env.sfx('tick'); if (lv.storm && Math.floor(s.t / 7) !== Math.floor((s.t - dt) / 7)) { s.bolt = 0.8; env.sfx('thunder', 0.4); }
        if (s.slide) { s.slide += dt * 1.3; if (s.slide >= 1) { s.slide = 0; s.part++; s.step = -1; s.x = s.from = 46; s.noise = 0; s.clock = 0; s.dark = -60; s.prev = null; } return; }
        if (lv.art === 'stacc') for (const [n, d] of s.down) if (s.t - d.t > 0.32 && d.i === s.step) { s.noise += dt * 0.55; if (!d.hot) { d.hot = true; s.clean[s.part].delete(d.i); env.sfx('sizzle'); say('Let go!', s.x, 356, '#ff9d6a', 26); } }
        s.owlT += dt; s.clock += dt; const st = lv.stir; if (s.owl === 'sleep' && s.clock > st[s.stirs % st.length] && s.step >= 0) { s.clock = 0; s.stirs++; wake(); } if (s.noise >= 1) { s.noise = 1; wake(); }
        if (lv.chase && s.step >= 0 && s.step < room().list.length - 1) { s.dark += dt * gap() / lv.chase * (s.dark < s.x - 330 ? 2.4 : 1); if (s.dark > s.x - 14) caught('The vault closed on you'); }
        if (s.owl === 'stir' && s.owlT > 1.5) { s.owl = 'look'; s.owlT = 0; }
        if (s.owl === 'look') { if (!s.hide && s.owlT > 0.15) caught('Seen! Back to the door'); else if (s.owlT > 2.2) { s.owl = 'sleep'; s.owlT = 0; s.noise = 0; s.clock = 0; } }
        if (s.step === room().list.length - 1 && s.hop >= 1 && (s.owl === 'sleep' || lv.chase) && (s.doneT += dt) > 0.7) {
          s.doneT = 0; if (s.part < lv.parts.length - 1) s.slide = 0.001; else { s.loot = true; env.sfx('win'); const c = s.clean.reduce((a, q) => a + q.size, 0), r = c / total; s.over = { title: s.seen ? 'Got away with it' : 'Not a sound', lines: [`You stole ${lv.loot}`, `${c} of ${total} candles`, s.seen ? `Seen ${s.seen} time${s.seen > 1 ? 's' : ''}` : 'Never seen'], stars: 1 + (s.seen <= 1 && r >= 0.6 ? 1 : 0) + (!s.seen && r >= 0.85 ? 1 : 0) }; }
        }
      },
      draw(g) {
        const k = s.slide ? ease(s.slide) : 0; g.save(); if (fx.shake) g.translate(Math.sin(s.t * 90) * fx.shake * 0.6, 0);
        g.save(); g.translate(-W * k, 0); drawRoom(g, s.part, true); g.restore(); if (k && lv.parts[s.part + 1]) { g.save(); g.translate(W * (1 - k), 0); drawRoom(g, s.part + 1, false); g.restore(); }
        if (lv.chase && s.dark > -50) { const l = g.createLinearGradient(s.dark - 90, 0, s.dark + 30, 0); l.addColorStop(0, '#000'); l.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = l; g.fillRect(-20, 0, s.dark + 60, H); for (let i = 0; i < 5; i++) shape(g, `M${s.dark - 6} ${120 + i * 70} l34 18 l-34 18z`, '#5a4a20'); }
        fx.draw(g); g.restore(); if (s.bolt) { g.fillStyle = `rgba(214,228,255,${s.bolt * s.bolt * 0.2})`; g.fillRect(0, 0, W, H); } if (s.flash) { g.fillStyle = `rgba(255,244,190,${s.flash * 0.7})`; g.fillRect(0, 0, W, H); } hud(g);
      },
    };
    function win(g, wx) {
      rect(g, wx - 66, 74, 132, 210, [66, 66, 4, 4], '#0a1030', '#0a0d1d', 10); g.save(); g.beginPath(); g.roundRect(wx - 62, 78, 124, 202, [62, 62, 2, 2]); g.clip(); g.fillStyle = lv.storm ? vgrad(g, 70, 290, '#1a2432', '#46586c') : vgrad(g, 70, 290, '#2c4a8c', '#7f9ad1'); g.fillRect(wx - 70, 70, 140, 220);
      if (lv.storm) { if (s.bolt > 0.3) line(g, [[wx + 10, 78], [wx - 14, 140], [wx + 12, 146], [wx - 20, 240]], '#fff', 5); g.strokeStyle = 'rgba(200,220,255,.5)'; g.lineWidth = 2; for (let i = 0; i < 16; i++) { const x = wx - 70 + (i * 37) % 150, y = 70 + (i * 61 + s.t * 420) % 230; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 16); g.stroke(); } } else { circ(g, wx + 14, 138, 26, '#fff6d2'); circ(g, wx + 6, 132, 5, '#ecdfaa'); [[-40, 110], [-20, 180], [36, 210], [-46, 230]].forEach(([a, b]) => circ(g, wx + a, b, 1.8, '#fff')); }
      g.restore(); line(g, [[wx, 74], [wx, 284]], '#0a0d1d', 6); line(g, [[wx - 66, 180], [wx + 66, 180]], '#0a0d1d', 6); shape(g, `M${wx - 60} 284 L${wx + 60} 284 L${wx + 220} 500 L${wx + 20} 500Z`, 'rgba(190,212,255,.10)');
    }
    function portrait(g, x, y, i, live, w = 48) { rect(g, x - w, y - 56, w * 2, 124, 3, '#0d1426', '#a98242', 8); g.save(); g.beginPath(); g.rect(x - w + 4, y - 52, w * 2 - 8, 116); g.clip(); oval(g, x, y + 44, 34, 32, ['#2f3c63', '#6a2f3a', '#3a5a48'][i % 3]); g.restore(); circ(g, x, y - 4, 24, ['#c9b594', '#d8b8a0', '#b8a890'][i % 3]); const o = live ? clamp(s.noise * 1.6) : 0; [-9, 9].forEach((d) => { oval(g, x + d, y - 6, 5, 5 * o + 0.8, '#fff'); if (o > 0.3) circ(g, x + d + clamp((s.x - x) / 200, -2, 2), y - 6, 2.2, '#111'); }); if (i % 3 === 1) rect(g, x - 26, y - 38, 52, 12, 4, '#24305a'); if (i % 3 === 2) shape(g, `M${x - 16} ${y + 10} q16 14 32 0 q-16 6 -32 0`, '#5b3a2a'); }
    function shelf(g, x) { rect(g, x, 96, 120, 262, 4, '#24152f', '#120a19', 6); for (let a = 0; a < 4; a++) { for (let b = 0; b < 8; b++) { const h = 34 + ((a * 5 + b * 7) % 4) * 5; rect(g, x + 9 + b * 13, 154 + a * 62 - h, 11, h, 1, ['#8a4a55', '#4d6a8c', '#b08a4a', '#4f7a5f'][(a + b * 3) % 4]); } rect(g, x + 6, 154 + a * 62, 108, 5, 0, '#120a19'); } }
    function furniture(g, pi, live) {
      const flip = pi % 2, L = env.level; if (L === 0) { win(g, flip ? 720 : 140); [[655, 130], [780, 160]].forEach(([x, y], i) => portrait(g, flip ? x - 560 : x, y, i, live)); }
      if (L === 1) { (flip ? [640, 775] : [40, 175]).forEach((x) => shelf(g, x)); win(g, flip ? 190 : 700); }
      if (L === 2) { (flip ? [110, 250, 690] : [130, 680, 820]).forEach((x, i) => portrait(g, x, 150 + (i % 2) * 26, i + pi, live, 52)); }
      if (L === 3) { const x = flip ? 610 : 60; rect(g, x, 128, 270, 9, 2, '#1c1409'); for (let i = 0; i < 5; i++) { const px = x + 30 + i * 52, r = 17 + (i % 3) * 4; line(g, [[px, 137], [px, 160]], '#1c1409', 3); circ(g, px, 160 + r, r, ['#c9763a', '#b8652c', '#d68a4a'][i % 3], '#5a2f12', 4); } rect(g, x + 40, 276, 180, 142, 4, '#3a3d44', '#15161a', 5); rect(g, x + 62, 312, 136, 76, 6, '#15161a'); glow(g, x + 130, 356, 80, '#ff8a3a', 0.5 + 0.1 * Math.sin(s.t * 9)); for (let i = 0; i < 5; i++) shape(g, `M${x + 78 + i * 24} 386 q-12 -22 4 -${36 + Math.sin(s.t * 8 + i) * 8} q18 20 8 ${36 + Math.sin(s.t * 8 + i) * 8}z`, i % 2 ? '#ffb347' : '#ff7a3a'); win(g, flip ? 160 : 740); }
      if (L === 4) { win(g, 140); win(g, 700); win(g, 850); }
      if (L === 5) { win(g, flip ? 760 : 160); const x = flip ? 180 : 700; shape(g, `M${x - 56} 330 h112 l-12 56 h-88z`, '#6d4f7a', '#2a1b33', 5); g.save(); g.translate(x, 390); g.rotate(Math.sin(s.t * 1.5) * 0.05); shape(g, 'M-66 6 q66 24 132 0', null, '#2a1b33', 7); g.restore(); line(g, [[x, 60], [x, 120]], '#cfd8e8', 2); [-40, 0, 40].forEach((d, i) => { const sw = Math.sin(s.t + i) * 5; line(g, [[x, 120], [x + d + sw, 160 + (i % 2) * 20]], '#cfd8e8', 2); text(g, '♪', x + d + sw, 176 + (i % 2) * 20, 28, '#f7d774'); }); }
      if (L === 6) { for (let i = 0; i < 9; i++) { const x = 60 + i * 104, h = 20 + ((i * 37) % 5) * 10; if (Math.abs(x - 480) < 90) continue; shape(g, `M${x - 64} 418 q10 -${h * 1.5} 64 -${h * 2} q54 ${h * 0.5} 64 ${h * 2}z`, '#d9a628', '#7a5510', 4); for (let a = 0; a < 4; a++) circ(g, x - 30 + a * 20, 408 - (a % 2) * h * 0.7, 7, '#ffe27a', '#7a5510', 2); if (Math.sin(s.t * 3 + i * 2) > 0.8) text(g, '✦', x, 400 - h * 1.6, 24, '#fff'); } [[150, 150], [800, 150]].forEach(([x, y]) => { circ(g, x, y, 62, '#6b5a2a', '#2a2008', 7); circ(g, x, y, 40, '#8a7436', '#2a2008', 5); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + s.t * 0.3; line(g, [[x, y], [x + Math.cos(a) * 52, y + Math.sin(a) * 52]], '#2a2008', 6); } circ(g, x, y, 12, '#f7d774'); }); }
    }
    function drawRoom(g, pi, live) {
      const p = lv.parts[pi], gp = gap(p); g.fillStyle = vgrad(g, 0, 420, ...lv.wall); g.fillRect(0, 0, W, 430); g.globalAlpha = 0.07; for (let x = 20; x < W; x += 48) for (let y = 30; y < 360; y += 56) shape(g, `M${x} ${y} q9 12 0 24 q-9 -12 0 -24`, '#fff'); g.globalAlpha = 1;
      rect(g, 0, 356, W, 62, 0, 'rgba(0,0,0,.28)'); line(g, [[0, 356], [W, 356]], 'rgba(255,255,255,.12)', 3); furniture(g, pi, live); drawOwl(g, 480, 196, live); g.fillStyle = vgrad(g, 418, H, '#54331f', '#22130c'); g.fillRect(0, 418, W, H - 418);
      const cols = lv.art === 'stacc' ? ['#c4552d', '#7a4a3c'] : lv.art === 'legato' ? ['#8a6a3a', '#5f4c33'] : ['#80502f', '#6b4a33']; if (lv.art === 'legato') { line(g, [[100, 440], [860, 440]], '#e8cf9a', 5); }
      p.list.forEach((nn, i) => {
        const x = 110 + i * gp, now = live && i === s.step + 1 && !s.cal, done = live && i <= s.step, w = gp - 5, sk = (x - 480) * 0.05, m = mark(i, p), big = m === 'f'; shape(g, `M${x - w / 2} 432 L${x + w / 2} 432 L${x + w / 2 + sk} 486 L${x - w / 2 + sk} 486Z`, now ? (big ? '#ff9a4d' : '#d9a85a') : done ? cols[1] : cols[0], '#1c0f09', 3);
        if (lv.art === 'stacc' && !done) { const q = 0.35 + 0.25 * Math.sin(s.t * 6 + i); g.globalAlpha = q; shape(g, `M${x - 8} 430 q-6 -12 2 -20 q10 8 6 20z`, '#ffb347'); g.globalAlpha = 1; } if (now) glow(g, x, 448, 70, '#f7d774', 0.35 + 0.15 * Math.sin(s.t * 5));
        text(g, nn.name, x + sk / 2, 459, Math.min(25, gp * 0.42), now ? '#20110a' : done ? '#a58a72' : '#f3dfc2', { font: F.serif, weight: 700 }); if (lv.art === 'stacc') circ(g, x + sk * 0.7, 478, 2.6, now ? '#20110a' : '#f3dfc2');
        if (p.marks[i]) text(g, p.marks[i], x + sk * 0.8, 511, 36, big ? '#ff9a4d' : '#f7d774', { font: F.serif, weight: 'italic 700' }); if (!live || !(done || s.cal)) { const y = 392 + Math.sin(s.t * 3 + i) * 3; if (big) { shape(g, `M${x + 5} ${y - 14} l-13 20 h9 l-6 16 l16 -22 h-9z`, '#ffcf5a', '#5a3510', 2); } else { rect(g, x - 3.5, y - 4, 7, 14, 2, '#fff4dc'); oval(g, x, y - 10, 3.5, 6, '#ffb347'); glow(g, x, y - 8, 20, '#ffcf7a', 0.5); } }
      }); if (lv.art === 'legato') for (let i = 0; i < p.list.length - 1; i++) { const x = 110 + i * gp; shape(g, `M${x + 8} 496 q${gp / 2 - 8} 13 ${gp - 16} 0`, null, 'rgba(247,215,116,.6)', 2.5); }
      const lastP = pi === lv.parts.length - 1; if (lastP) { if (!s.loot) { const x = 916, y = 386; rect(g, x - 26, 408, 52, 26, 3, '#3a2417', '#1c0f09', 4); glow(g, x, y, 54, '#f7d774', 0.55); if (env.level === 6) { shape(g, `M${x - 17} 408 L${x - 8} 364 h16 L${x + 17} 408Z`, '#f7c93c', '#7a5510', 3); line(g, [[x, 402], [x + Math.sin(s.t * 4) * 12, 374]], '#7a5510', 3); } else { shape(g, `M${x} 366 l6 14 l15 1 l-11 10 l4 15 l-14 -8 l-14 8 l4 -15 l-11 -10 l15 -1z`, '#f7c93c', '#7a5510', 3); } } } else { rect(g, 896, 290, 58, 140, [28, 28, 0, 0], '#0b0a14', '#2a1a12', 6); circ(g, 908, 366, 4, '#f7c93c'); } if (live) drawCat(g);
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
      const x = s.x, y = 436 - Math.sin(clamp(s.hop) * Math.PI) * (lv.art === 'legato' ? 10 : 30), h = s.hideK, tilt = Math.sin(s.t * 14) * s.wob * 0.35; oval(g, x, 438, 30, 6, 'rgba(0,0,0,.4)'); g.save(); g.translate(x, y); g.rotate(tilt); g.lineJoin = 'round'; g.lineCap = 'round';
      if (h > 0.5) { // disguised as a vase
        const q = 0.8 + 0.2 * h; g.scale(q, q); shape(g, 'M18 -6 q26 0 22 -26', null, '#15131c', 7); [[-14, -84, -0.3], [0, -96, 0], [14, -84, 0.3]].forEach(([a, b, r], i) => { line(g, [[a / 3, -52], [a, b]], '#4f8a55', 3); g.save(); g.translate(a, b); g.rotate(r); [0, 1, 2, 3, 4].forEach((p) => circ(g, Math.cos(p / 5 * TAU) * 7, Math.sin(p / 5 * TAU) * 7, 5, ['#e98a9b', '#f3d06a', '#a9b8f0'][i])); circ(g, 0, 0, 4, '#fff3c4'); g.restore(); });
        shape(g, 'M-14 -54 h28 l-5 10 q22 14 14 34 q-4 10 -12 10 h-22 q-8 0 -12 -10 q-8 -20 14 -34z', '#4a78c8', '#141a33', 4); line(g, [[-20, -22], [20, -22]], '#dfe8ff', 4); g.restore(); return;
      }
      const tw = Math.sin(s.t * 3) * 6; shape(g, `M-22 -10 q-28 -4 -24 -34 q2 -8 ${8 + tw / 3} -8`, null, '#15131c', 8);
      shape(g, 'M-26 0 q-6 -34 22 -34 h10 q18 0 18 34z', '#1d1a27', '#5c5a86', 2.5); shape(g, 'M-2 -34 l-4 -30 l14 12 q8 -3 16 0 l12 -12 l0 30 q-4 18 -20 18 q-14 0 -18 -18z', '#1d1a27', '#5c5a86', 2.5);
      const bl = s.t % 3.4 < 0.12; [9, 25].forEach((a) => oval(g, a, -36, 5, bl ? 1 : 6, '#f7e36a')); if (!bl) [10, 26].forEach((a) => oval(g, a + 0.6, -36, 1.6, 5, '#15131c')); if (s.loot) { rect(g, -30, -34, 26, 24, 7, '#8a6a42', '#3a2417', 3); circ(g, -17, -36, 5, '#f7d774'); }
      shape(g, 'M-6 -20 q20 12 38 0 l0 8 q-18 10 -38 0z', '#d8433b'); shape(g, 'M-4 -16 q-20 4 -28 16 l12 2 q8 -10 20 -10z', '#d8433b'); g.restore();
    }
    function hud(g) {
      const L = room().list; g.fillStyle = vgrad(g, 0, 72, 'rgba(8,8,20,.75)', 'rgba(8,8,20,0)'); g.fillRect(0, 0, W, 72); text(g, lv.name, 24, 30, 30, '#fff4dc', { font: F.serif, weight: 700, align: 'left' }); text(g, lv.tune, 24, 56, 20, '#c8cdea', { font: F.serif, weight: 'italic 500', align: 'left' });
      const x = 360, w = 240, y = 34; g.save(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y - 17); g.lineTo(x + w, y + 17); g.closePath(); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill(); g.clip(); g.fillStyle = s.noise > 0.7 ? '#ff6d4d' : s.noise > 0.4 ? '#ffb347' : '#f7d774'; g.fillRect(x, y - 20, w * s.noise, 40); g.restore(); line(g, [[x + w, y - 17], [x, y], [x + w, y + 17]], '#fff4dc', 3); text(g, 'Noise', x - 12, y, 21, '#fff4dc', { font: F.serif, weight: 600, align: 'right' });
      const c = s.clean.reduce((a, q) => a + q.size, 0); rect(g, 660, 28, 8, 17, 2, '#fff4dc'); oval(g, 664, 22, 4, 7, '#ffb347'); text(g, `${c} / ${total}`, 680, 35, 24, '#fff4dc', { font: F.serif, weight: 700, align: 'left' }); if (lv.art) text(g, lv.art === 'legato' ? 'Hold each note until the next' : 'Short notes, the floor is hot', 480, 86, 23, '#f7d774', { font: F.serif, weight: 'italic 600', stroke: '#12101c', lw: 5 });
      if (!s.cal) { const gx = 920, gy = 58, gh = 110, i = Math.min(s.step + 1, L.length - 1), l = clamp(limit(i) / 127), big = mark(i) === 'f', ly = gy + gh * (1 - l), col = big ? '#ff9a4d' : '#8be3a4'; rect(g, gx - 9, gy, 18, gh, 9, 'rgba(0,0,0,.6)', '#fff4dc', 2); if (big) rect(g, gx - 7, gy + 2, 14, ly - gy, 7, 'rgba(255,154,77,.55)'); else rect(g, gx - 7, ly, 14, gh * l - 2, 7, 'rgba(120,220,150,.45)'); line(g, [[gx - 16, ly], [gx + 16, ly]], col, 3); text(g, mark(i), gx - 26, ly, 28, col, { font: F.serif, weight: 'italic 700', align: 'right', stroke: '#12101c', lw: 5 }); if (s.vel) { const v = s.vel.v / 127; circ(g, gx, gy + gh * (1 - v), 8, (big ? v < l : v > l) ? '#ff6d4d' : '#fff', '#15131c', 2); } text(g, 'Touch', gx, 36, 21, '#fff4dc', { font: F.serif, weight: 600 }); }
      else { rect(g, 190, 96, 580, 128, 8, 'rgba(12,14,34,.94)', '#f7d774', 2); text(g, 'First, your softest touch', W / 2, 134, 36, '#fff4dc', { font: F.serif, weight: 700 }); text(g, 'Play any key three times, as softly as you can', W / 2, 168, 23, '#c8cdea', { font: F.serif, weight: 500 }); for (let i = 0; i < 3; i++) circ(g, W / 2 - 34 + i * 34, 198, 9, i < s.cal.length ? '#f7d774' : 'transparent', '#f7d774', 2); }
      if (s.owl === 'stir' && !s.hide) text(g, 'Hold the pedal!', clamp(s.x, 110, 850), 326, 32, '#fff', { font: F.serif, weight: 700, stroke: '#12101c', lw: 7 });
    }
  },
};
