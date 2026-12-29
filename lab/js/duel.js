// Duel of the Maestros: two players share one keyboard, split at middle C.
// Intervals are spells.
import { W, H, F, Fx, Script, TAU, circ, clamp, ease, glow, line, oval, pc, rect, shape, text, vgrad } from './util.js';

const SPELL = { 3: 'shield', 4: 'shield', 5: 'spark', 6: 'curse', 7: 'fire', 12: 'wave' };
const INFO = {
  shield: { name: 'Shield', iv: '3rd', cost: 12, c: '#7fe3d0' }, spark: { name: 'Spark', iv: '4th', cost: 14, c: '#ffe45e', dmg: 7, v: 620 }, fire: { name: 'Fireball', iv: '5th', cost: 26, c: '#ff7a3d', dmg: 14, v: 400 },
  curse: { name: 'Curse', iv: 'Tritone', cost: 30, c: '#c77dff', dmg: 3, v: 340 }, wave: { name: 'Great wave', iv: 'Octave', cost: 58, c: '#5ec8ff', dmg: 27, v: 300 },
};
const FIFTHS = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'], KEYPC = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5];
const inKey = (n, k) => [0, 2, 4, 5, 7, 9, 11].includes(pc(n - KEYPC[k]));

export const duel = {
  id: 'duel', title: 'Duel of the Maestros', trains: 'Intervals', accent: '#ffcf5a', ground: '#7a1230',
  line: 'Two conductors, one keyboard. Every interval is a spell.',
  how: ['Left player: below middle C. Right player: from middle C up. If nobody takes a side, a ghost plays it.', 'Play two notes together to cast: 3rd shield, 4th spark, 5th fireball, tritone curse, octave great wave.', 'Both notes in the key of the wheel? The spell hits harder.'],
  create(env) {
    const fx = new Fx(), sc = [new Script(), new Script()];
    const mk = (i) => ({ i, x: i ? 760 : 200, hp: 100, mana: 60, held: new Set(), cd: 0, shield: 0, curse: 0, cast: 0, hurt: 0, human: false, think: 1 + i * 0.4, col: i ? '#3d7be0' : '#e0442e', dark: i ? '#1f3f86' : '#8c1c18', name: i ? 'Right hand' : 'Left hand' });
    const s = { t: 0, p: [mk(0), mk(1)], b: [], key: 0, keyT: 0, start: env.demo ? 1.2 : 0, join: !env.demo, over: null, end: 0, turn: 0 };
    const cast = (p, kind, ns) => {
      const o = INFO[kind], cost = o.cost * (p.curse > 0 ? 1.6 : 1); if (p.cd > 0) return;
      if (p.mana < cost) { fx.say('Not enough breath', p.x, 176, '#ffd7d7', 19, { weight: 600 }); env.sfx('fizz'); return; }
      p.mana -= cost; p.cd = 0.3; p.cast = 1; const good = ns.every((n) => inKey(n, s.key)); fx.say(o.name + (good ? ' · in key!' : ''), p.x, 170, o.c, 25, { weight: 700, stroke: '#2a0612', lw: 6 });
      if (kind === 'shield') { p.shield = good ? 1.7 : 1.2; p.shieldT = 0; env.sfx('shield'); return; }
      const d = p.i ? -1 : 1; s.b.push({ kind, from: p.i, x: p.x + d * 78, y: kind === 'wave' ? 330 : 282, d, dmg: o.dmg * (good ? 1.4 : 1), v: o.v, t: 0 }); env.sfx(kind === 'curse' ? 'curse' : kind === 'wave' ? 'gust' : 'bolt');
    };
    const hit = (p, b) => {
      const o = INFO[b.kind];
      if (p.shield > 0 && b.kind !== 'curse') {
        fx.burst(b.x, b.y, 16, ['#7fe3d0', '#fff']); env.sfx('block');
        if (p.shieldT < 0.3 && !b.back) { fx.say('Perfect! Sent back', p.x, 210, '#fff', 25, { weight: 700, stroke: '#2a0612', lw: 6 }); s.b.push({ ...b, from: p.i, d: -b.d, x: b.x - b.d * 24, back: true, hit: false }); }
        if (b.kind === 'wave') p.hp -= 8; else return; }
      else { p.hp -= b.dmg; if (b.kind === 'curse') { p.curse = 4; fx.say('Cursed', p.x, 214, '#c77dff', 26, { weight: 700, stroke: '#2a0612', lw: 6 }); } else fx.say(`-${Math.round(b.dmg)}`, p.x, 236, '#fff', 36, { font: F.stage, stroke: '#8c1c18', lw: 8 }); }
      p.hurt = 1; fx.shake = Math.min(14, b.dmg * 0.6); fx.burst(p.x, 290, 22, [o.c, '#fff'], { up: 60 }); env.sfx('boom');
    };
    const ai = (p, dt) => {
      const scr = sc[p.i]; scr.update(dt); if ((p.think -= dt) > 0) return; const foe = s.p[1 - p.i], lo = p.i ? 62 : 48; const inc = s.b.find((b) => b.from !== p.i && Math.abs(b.x - p.x) < 0.42 * b.v && b.kind !== 'curse');
      let iv; if (inc && p.shield <= 0 && p.mana > 14 && Math.random() < (env.demo ? 0.6 : 0.4)) iv = 4; else if (inc) { p.think = 0.25; return; } else if (p.mana > 66) iv = Math.random() < 0.65 ? 12 : 7; else if (p.mana > 34 && foe.curse <= 0 && Math.random() < 0.22) iv = 6; else if (p.mana > 28) iv = Math.random() < 0.6 ? 7 : 5; else { p.think = 0.3; return; }
      const opts = []; const max = p.i ? 83 : 59; for (let n = lo - (p.i ? 2 : 0); n + iv <= max; n++) opts.push(n); const good = opts.filter((n) => inKey(n, s.key) && inKey(n + iv, s.key)); const from = good.length && Math.random() < 0.75 ? good : opts; const n = from.length ? from[Math.floor(Math.random() * from.length)] : lo - 1;
      env.press(n, 84, 0.3); env.press(n + iv, 84, 0.3); p.think = (inc ? 0.5 : env.demo ? 0.85 : 1.25) + Math.random() * 0.9;
    };
    return {
      s,
      noteOn(n, v, src) {
        if (s.over) return; const p = s.p[n < 60 ? 0 : 1];
        if (src !== 'bot' && !p.human && !env.demo && (s.join || s.start > 0)) { p.human = true; if (s.join) { s.join = false; s.start = 4; } env.sfx('ding'); return; }
        if (s.join || s.start > 0) return; if (src !== 'bot' && !p.human && !env.demo) p.human = true;
        p.held.add(n); if (p.held.size !== 2) return; const [a, b] = [...p.held], iv = Math.abs(a - b), kind = SPELL[iv]; if (kind) cast(p, kind, [a, b]); else { fx.say('No spell', p.x, 190, '#d9b7c0', 18, { weight: 600 }); env.sfx('fizz'); }
      },
      noteOff(n) { s.p[n < 60 ? 0 : 1].held.delete(n); }, pedal() {},
      tint(n) { return env.hints && inKey(n, s.key) ? { color: n < 60 ? '#ff9a86' : '#8db6ff', label: pc(n) === KEYPC[s.key] ? FIFTHS[s.key] : '' } : null; },
      bot() {},
      update(dt) {
        s.t += dt; fx.update(dt); if (s.over) return; if (s.join) return; if (s.start > 0) { s.start -= dt; return; }
        s.keyT += dt; if (s.keyT > 14) { s.keyT = 0; s.key = (s.key + 1) % 12; env.sfx('ding'); fx.say(`Key of ${FIFTHS[s.key]}`, W / 2, 230, '#ffcf5a', 38, { font: F.stage, stroke: '#2a0612', lw: 8 }); }
        for (const p of s.p) { p.mana = Math.min(100, p.mana + dt * 15); for (const k of ['cd', 'shield', 'curse']) p[k] = Math.max(0, p[k] - dt); p.shieldT = (p.shieldT ?? 0) + dt; p.cast = Math.max(0, p.cast - dt * 2.6); p.hurt = Math.max(0, p.hurt - dt * 2.4); if (p.curse > 0) p.hp -= dt * 1.5; if (!s.end && (env.demo || !p.human)) ai(p, dt); }
        for (const b of s.b) { b.t += dt; b.x += b.d * b.v * dt; const foe = s.p[1 - b.from]; if (!b.hit && (foe.x - b.x) * b.d < 54) { b.hit = true; hit(foe, b); } const o = INFO[b.kind]; if (Math.random() < 0.7) fx.p.push({ x: b.x, y: b.y + (Math.random() - 0.5) * 30, vx: -b.d * 60, vy: 0, grav: 0, size: 5, life: 0.4, t: 0, color: o.c }); }
        for (let i = 0; i < s.b.length; i++) for (let j = i + 1; j < s.b.length; j++) { const a = s.b[i], b = s.b[j]; if (!a.hit && !b.hit && a.from !== b.from && Math.abs(a.x - b.x) < 30 && a.kind !== 'wave' && b.kind !== 'wave') { a.hit = b.hit = true; fx.burst(a.x, 282, 24, ['#fff', INFO[a.kind].c, INFO[b.kind].c]); env.sfx('block'); fx.say('Clash!', a.x, 240, '#fff', 26, { font: F.stage }); } }
        s.b = s.b.filter((b) => !b.hit); const dead = s.p.find((p) => p.hp <= 0); if (dead) { dead.hp = 0; if (!s.end) { env.sfx('caught'); s.end = 0.01; fx.shake = 14; } } if (s.end && (s.end += dt) > 1.4) { env.sfx('win'); const w = s.p.find((p) => p.hp > 0) || s.p[0]; s.over = { title: `${w.i ? 'Blue' : 'Red'} maestro wins`, lines: [`${Math.round(w.hp)} health left`, `Ended in ${FIFTHS[s.key]} major`] }; }
      },
      draw(g) {
        g.save(); if (fx.shake) g.translate(Math.sin(s.t * 80) * fx.shake, Math.cos(s.t * 70) * fx.shake * 0.5);
        g.fillStyle = vgrad(g, 0, 400, '#2b0a2e', '#6b1a45'); g.fillRect(-20, -20, W + 40, 440);
        // painted backdrop
        circ(g, W / 2, 250, 150, '#f4b65f'); circ(g, W / 2, 250, 128, '#f9cf86'); for (let i = 0; i < 9; i++) { const x = 130 + i * 88, h = 60 + ((i * 47) % 80); shape(g, `M${x - 40} 400 v-${h} l40 -34 l40 34 v${h}z`, '#4b1238'); if (i % 2) rect(g, x - 8, 400 - h + 14, 16, 22, [8, 8, 0, 0], '#f4b65f'); }
        for (const p of s.p) { const x = p.x; shape(g, `M${x - 30} -10 L${x + 30} -10 L${x + 120} 440 L${x - 120} 440Z`, 'rgba(255,240,200,.13)'); }
        g.fillStyle = vgrad(g, 392, H, '#c07a3c', '#6d3a1c'); g.fillRect(-20, 392, W + 40, 160); for (let i = -9; i <= 9; i++) line(g, [[W / 2 + i * 52, 392], [W / 2 + i * 96, H]], 'rgba(60,25,10,.4)', 3); for (const p of s.p) oval(g, p.x, 424, 118, 22, 'rgba(255,240,200,.35)');
        s.p.forEach((p) => maestro(g, p)); s.b.forEach((b) => bolt(g, b));
        curtain(g); fx.draw(g); g.restore(); hud(g);
      },
    };
    function curtain(g) {
      for (const d of [0, 1]) { g.save(); if (d) { g.translate(W, 0); g.scale(-1, 1); } for (let i = 0; i < 4; i++) shape(g, `M${i * 24 - 14} -10 h30 q6 200 -${8 + i * 9} 300 q-6 90 -${i * 4} 160 h-30z`, i % 2 ? '#a3152f' : '#c81f3c'); shape(g, 'M-10 300 q50 12 78 -14 l-2 14 q-30 22 -76 14z', '#ffcf5a'); g.restore(); }
      for (let i = 0; i < 8; i++) shape(g, `M${i * 120 - 4} -10 h128 q-10 66 -64 66 q-54 0 -64 -66z`, i % 2 ? '#a3152f' : '#c81f3c', '#ffcf5a', 4);
      for (let i = 0; i < 13; i++) { const x = 36 + i * 74; shape(g, `M${x - 20} ${H + 4} q0 -30 20 -30 q20 0 20 30z`, '#3a1420', '#ffcf5a', 3); glow(g, x, H - 26, 40, '#ffe9a8', 0.45); }
    }
    function maestro(g, p) {
      const d = p.i ? -1 : 1, dead = p.hp <= 0; g.save(); g.translate(p.x - d * p.hurt * 16, 420 + (dead ? 8 : 0)); g.scale(d, 1); if (dead) g.rotate(-1.35); g.lineJoin = 'round'; g.lineCap = 'round'; const br = Math.sin(s.t * 2.6 + p.i) * 2, O = '#1d0813', c = p.hurt > 0.6 ? '#fff' : p.col;
      shape(g, `M-26 -130 Q-84 -60 -${76 + Math.sin(s.t * 3) * 6} -4 L-10 -8 L10 -130Z`, p.dark, O, 5); line(g, [[-14, -40], [-18, 0]], O, 17); line(g, [[14, -40], [18, 0]], O, 17); line(g, [[-20, -1], [-4, -1]], O, 9); line(g, [[16, -1], [34, -1]], O, 9);
      shape(g, `M-32 -34 C-40 -100 -34 ${-138 + br} 0 ${-138 + br} C34 ${-138 + br} 40 -100 32 -34 Q0 -22 -32 -34Z`, c, O, 5); shape(g, `M-10 ${-134 + br} L0 -86 L12 ${-134 + br}Z`, '#fff', O, 3); shape(g, `M0 ${-126 + br} l-13 -8 v16z M0 ${-126 + br} l13 -8 v16z`, '#ffcf5a', O, 3); [-70, -54].forEach((y) => circ(g, 4, y, 3.5, '#ffcf5a'));
      const a = -0.5 - ease(p.cast) * 0.9 + Math.sin(s.t * 2.6) * 0.08, hx = 26 + Math.cos(a) * 46, hy = -108 + Math.sin(a) * 46; line(g, [[24, -112], [hx, hy]], O, 21); line(g, [[24, -112], [hx, hy]], c, 13); line(g, [[hx, hy], [hx + Math.cos(a + 0.5) * 48, hy + Math.sin(a + 0.5) * 48]], '#fff4dc', 5); circ(g, hx, hy, 9, '#ffd9b5', O, 4); if (p.cast > 0) glow(g, hx + Math.cos(a + 0.5) * 48, hy + Math.sin(a + 0.5) * 48, 50, '#fff4c4', p.cast);
      line(g, [[-24, -112], [-48, -84], [-34, -62]], O, 20); line(g, [[-24, -112], [-48, -84], [-34, -62]], c, 12);
      const y = -168 + br; circ(g, 0, y, 33, '#ffd9b5', O, 5); if (p.i) { shape(g, `M-34 ${y + 6} C-60 ${y - 50} -20 ${y - 62} 0 ${y - 48} C30 ${y - 66} 52 ${y - 34} 28 ${y - 14} C6 ${y - 26} -16 ${y - 20} -20 ${y + 12}Z`, '#f3efe6', O, 5); } else { shape(g, `M-34 ${y - 14} h68 l-6 -12 h-56z M-24 ${y - 26} l-4 -46 h54 l-4 46z`, '#2a1622', O, 5); rect(g, -25, y - 40, 50, 11, 0, '#ffcf5a'); shape(g, `M2 ${y + 13} q12 -10 28 2 q-14 8 -28 -2z`, '#5b2a1a', O, 2); }
      const bad = p.hurt > 0.3 || dead; if (bad) [6, 22].forEach((e) => { line(g, [[e - 5, y - 6], [e + 5, y + 3]], O, 4); line(g, [[e + 5, y - 6], [e - 5, y + 3]], O, 4); }); else { [7, 22].forEach((e) => oval(g, e, y - 2, 4, 6, O)); line(g, [[0, y - 14], [12, y - 11]], O, 4); line(g, [[17, y - 11], [28, y - 15]], O, 4); } if (p.i) line(g, [[8, y + 16], [22, y + 14]], O, 4);
      if (p.shield > 0) { const q = clamp(p.shield * 4); g.globalAlpha = q; circ(g, 8, -108, 104, 'rgba(127,227,208,.22)', '#7fe3d0', 6); circ(g, 8, -108, 92, null, 'rgba(255,255,255,.6)', 2); g.globalAlpha = 1; }
      if (p.curse > 0) for (let i = 0; i < 5; i++) { const q = s.t * 2 + i / 5 * TAU; g.save(); g.translate(Math.cos(q) * 58, -120 + Math.sin(q) * 22); g.scale(d, 1); text(g, i % 2 ? '♭' : '♯', 0, 0, 30, '#d9a3ff', { font: F.serif, weight: 700 }); g.restore(); } g.restore();
    }
    function bolt(g, b) {
      const o = INFO[b.kind], { x, y } = b;
      if (b.kind === 'wave') { glow(g, x, y, 130, o.c, 0.5); g.save(); g.translate(x, 416); g.scale(b.d, 1); shape(g, 'M-90 0 Q-60 -120 10 -150 Q56 -150 60 -108 Q36 -122 24 -96 Q18 -46 66 0Z', o.c, '#fff', 5); shape(g, 'M-50 0 Q-30 -70 6 -100', null, 'rgba(255,255,255,.7)', 5); g.restore(); return; }
      const r = { spark: 13, fire: 23, curse: 20 }[b.kind]; glow(g, x, y, r * 4, o.c, 0.75); g.save(); g.translate(x, y); g.rotate(-0.35 + Math.sin(b.t * 14) * 0.25); line(g, [[r * 0.85, 0], [r * 0.85, -r * 2.7]], '#fff', 5); if (b.kind === 'spark') line(g, [[r * 0.85, -r * 2.7], [r * 2, -r * 1.7]], '#fff', 6); oval(g, 0, 0, r * 1.15, r * 0.85, o.c, '#fff', 4); g.restore();
    }
    function hud(g) {
      s.p.forEach((p) => { const x = p.i ? W - 386 : 26, y = 66, al = p.i ? 'right' : 'left', tx = p.i ? x + 356 : x + 4; rect(g, x, y, 360, 24, 12, '#1d0813', '#ffcf5a', 3); const w = 352 * clamp(p.hp / 100); if (w > 8) rect(g, p.i ? x + 4 : x + 356 - w, y + 4, w, 16, 8, p.col); rect(g, x + (p.i ? 0 : 100), y + 30, 260, 12, 6, '#1d0813'); const m = 256 * p.mana / 100; if (m > 5) rect(g, p.i ? x + 2 : x + 358 - m, y + 32, m, 8, 4, p.curse > 0 ? '#c77dff' : '#7fe3d0'); text(g, env.demo || p.human ? p.name : 'Ghost', tx, y + 41, 17, '#fff', { weight: 600, align: al }); });
      const cx = W / 2, cy = 84; circ(g, cx, cy, 58, '#1d0813', '#ffcf5a', 4); FIFTHS.forEach((k, i) => { const a = i / 12 * TAU - Math.PI / 2, on = i === s.key; if (on) circ(g, cx + Math.cos(a) * 43, cy + Math.sin(a) * 43, 13, '#ffcf5a'); text(g, k, cx + Math.cos(a) * 43, cy + Math.sin(a) * 43 + 1, on ? 16 : 12, on ? '#1d0813' : '#d9b7c0', { weight: 700 }); }); text(g, FIFTHS[s.key], cx, cy + 3, 32, '#ffcf5a', { font: F.stage });
      Object.values(INFO).forEach((o, i) => { const x = 188 + i * 146; rect(g, x - 68, 458, 136, 42, 21, 'rgba(29,8,19,.88)', o.c, 2.5); text(g, o.iv, x, 471, 17, o.c, { weight: 700 }); text(g, o.name, x, 488, 14, '#fff', { weight: 600 }); });
      if (s.join) { rect(g, 230, 196, 500, 118, 14, 'rgba(29,8,19,.94)', '#ffcf5a', 3); text(g, 'Who is playing?', W / 2, 232, 34, '#ffcf5a', { font: F.stage }); text(g, 'Play a note on your side of middle C', W / 2, 266, 20, '#fff', { weight: 600 }); text(g, 'An empty side is played by a ghost', W / 2, 291, 17, '#d9b7c0', { weight: 600 }); } else if (s.start > 0 && !env.demo) { text(g, String(Math.ceil(s.start)), W / 2, 260, 110, '#ffcf5a', { font: F.stage, stroke: '#1d0813', lw: 14 }); text(g, s.p.every((p) => p.human) ? 'Both ready' : 'Second player? Play a note now', W / 2, 336, 22, '#fff', { weight: 700, stroke: '#1d0813', lw: 6 }); }
    }
  },
};
