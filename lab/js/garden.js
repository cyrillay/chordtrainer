// The Garden: no goal, no failure. What you improvise grows above the keys.
import { W, H, F, Fx, Script, TAU, back, circ, clamp, ease, glow, lerp, line, mix, oval, pc, rect, rng, shape, text } from './util.js';

const WARM = ['#ff6f61', '#ffb03a', '#ff8fb1', '#fff0d0', '#f25c8a'], COOL = ['#8f7bff', '#5aa9ff', '#c9a7ff', '#e6ecff', '#5fd0d6'];
const has = (set, a) => [...set].some((p) => a.every((i) => set.has((p + i) % 12)));

export const garden = {
  id: 'garden', title: 'The Garden', trains: 'Improvisation', accent: '#ff6f61', ground: '#2f7d4f',
  line: 'No goal, no mistakes. Whatever you improvise grows.',
  how: ['Low notes grow trees, the middle grows bushes, high notes grow flowers. The top octaves send butterflies.', 'Major chords bring the sun, minor chords the evening. Semitones and tritones grow brambles.', 'Hold the pedal for rain. Stop playing and the fireflies come out.'],
  create(env) {
    const fx = new Fx(), sc = new Script(), r = rng(env.demo ? 11 : (Math.random() * 1e9) | 0);
    const s = { t: 0, plants: [], fly: [], held: new Map(), mood: 0.5, to: 0.5, rain: 0, ped: false, quiet: 0, night: 0, wind: 0, n: 0, hog: -1, bar: 0, over: null };
    const hills = [0, 1, 2].map((k) => Array.from({ length: 13 }, (_, i) => 330 - k * -22 + Math.sin(i * (1.1 + k * 0.4) + k * 2) * (26 - k * 6)));
    const plant = (kind, n, v) => {
      const near = s.plants.filter((p) => p.kind === kind && p.n === n && p.max < 1.7).at(-1); if (near && r() < 0.4) { near.max += 0.16; near.g = Math.min(near.g, 0.8); return; }
      const z = kind === 'tree' ? r() * 0.3 : kind === 'bush' ? 0.25 + r() * 0.4 : kind === 'thorn' ? 0.55 + r() * 0.4 : 0.35 + r() * 0.65, sp = kind === 'tree' ? 170 : 54, pal = s.to > 0.5 ? WARM : COOL;
      s.plants.push({ kind, n, x: clamp(env.keyX(n) * W + (r() - 0.5) * sp, 20, W - 20), y: 392 + z * 136, z, g: 0, max: 0.6 + 0.75 * v / 127, c: pal[Math.floor(r() * pal.length)], seed: r(), type: Math.floor(r() * 3) });
      if (s.plants.length > 170) { const o = s.plants.find((p) => p.kind !== 'tree') || s.plants[0]; o.die = o.die ?? 1; } s.plants.sort((a, b) => a.y - b.y);
    };
    const tree = (g, len, w, a, d, p, tips) => { const x = Math.cos(a) * len, y = Math.sin(a) * len; line(g, [[0, 0], [x, y]], '#5d3f33', w); g.save(); g.translate(x, y); if (d) { const k = 0.42 + 0.16 * Math.sin(p.seed * 40 + d); tree(g, len * 0.74, w * 0.66, a - k, d - 1, p, tips); tree(g, len * 0.7, w * 0.62, a + k * 0.9, d - 1, p, tips); } else { const m = g.getTransform(); tips.push([m.e, m.f]); } g.restore(); };
    return {
      s,
      noteOn(n, v) {
        s.quiet = 0; s.n++; const pcs = new Set([...s.held.keys()].map(pc)); s.wind = Math.min(1, s.wind + v / 420);
        const clash = [...s.held.keys()].some((m) => { const d = Math.abs(m - n); return d === 1 || d === 6 || d === 13; }); s.held.set(n, v); pcs.add(pc(n));
        if (has(pcs, [0, 4, 7]) || (pcs.size === 2 && has(pcs, [0, 4]) && !has(pcs, [0, 3]))) s.to = Math.min(1, s.to + 0.45); else if (has(pcs, [0, 3, 7]) || (pcs.size === 2 && has(pcs, [0, 3]))) s.to = Math.max(0, s.to - 0.45);
        const kind = clash ? 'thorn' : n < 54 ? 'tree' : n < 64 ? 'bush' : 'flower'; plant(kind, n, v); fx.burst(env.keyX(n) * W, 532, 5, clash ? '#5b3a56' : '#fff4c4', { speed: 70, grav: -160, size: 3, life: 0.9 });
        if (n > 78 && s.fly.length < 14) s.fly.push({ x: env.keyX(n) * W, y: 420, a: r() * TAU, c: (s.to > 0.5 ? WARM : COOL)[s.n % 5], p: r() * 9 }); if (s.n === 40) s.hog = 0;
      },
      noteOff(n) { s.held.delete(n); }, pedal(on) { s.ped = on; }, tint: () => null,
      bot(dt) {
        sc.update(dt); if (!sc.idle) return; const b = s.bar++, B = 2.5, e = B / 8;
        const seq = [[48, 52, 55, 64, 72, [76, 79, 81]], [53, 57, 60, 69, 72, [77, 76, 72]], [50, 53, 57, 65, 69, [74, 77, 81]], [55, 59, 62, 67, 71, [79, 74, 71]], [45, 52, 57, 60, 64, [72, 76, 81]], [41, 53, 57, 60, 65, [72, 69, 77]], [52, 53, 58, 64, 65, [70, 76]], [45, 52, 57, 60, 69, [76, 72, 81]], [53, 57, 60, 65, 72, [81, 79, 77]], [55, 59, 62, 67, 74, [79, 83, 79]], [48, 52, 55, 64, 72, [76, 79, 84]], [48, 55, 60, 64, 67, [72, 76, 84]]], c = seq[b]; if (!c) { sc.at(99, () => {}); return; }
        if (b === 3) sc.at(0, () => env.pedal(true)); if (b === 6) sc.at(0, () => env.pedal(false));
        c.slice(0, 5).forEach((n, i) => sc.at(i * e, () => env.press(n, 52 + i * 4 + (b > 7 ? 14 : 0), B - i * e - 0.1))); c[5].forEach((n, i) => sc.at((i * 2 + 2.5) * e, () => env.press(n, 78 + (b > 7 ? 14 : 0), e * 1.8))); sc.at(B, () => {});
      },
      update(dt) {
        s.t += dt; fx.update(dt); s.quiet += dt; s.mood += (s.to - s.mood) * dt * 0.9; s.rain += ((s.ped ? 1 : 0) - s.rain) * dt * 2; s.night += ((s.quiet > 4 ? 1 : 0) - s.night) * dt * (s.quiet > 4 ? 0.5 : 1.6); s.wind = Math.max(0.12, s.wind - dt * 0.25);
        for (const p of s.plants) { p.g = Math.min(1, p.g + dt * (0.75 + s.rain * 0.8)); if (p.die) p.die -= dt; } s.plants = s.plants.filter((p) => !p.die || p.die > 0); if (s.hog >= 0) s.hog += dt * 34;
        for (const f of s.fly) { f.a += (Math.sin(s.t * 1.3 + f.p) * 2) * dt; f.x += Math.cos(f.a) * 46 * dt; f.y += Math.sin(f.a) * 30 * dt; if (f.x < 20 || f.x > W - 20 || f.y < 170 || f.y > 480) f.a = Math.atan2(330 - f.y, W / 2 - f.x); }
      },
      draw(g) {
        const m = s.mood, nt = s.night, col = (d, dusk, nn) => { const a = mix(dusk, d, m), q = a.match(/[\d.]+/g).map(Number), h = '#' + q.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''); return mix(h, nn, nt); };
        const sky = g.createLinearGradient(0, 0, 0, 360); sky.addColorStop(0, col('#58b7e8', '#3b2f78', '#0b1238')); sky.addColorStop(0.6, col('#bfe9ef', '#c56a94', '#26356e')); sky.addColorStop(1, col('#fff0c2', '#ffb27d', '#4b5b95')); g.fillStyle = sky; g.fillRect(0, 0, W, H);
        const st = clamp(nt + (0.35 - m) * 1.5); if (st > 0) for (let i = 0; i < 60; i++) { g.globalAlpha = st * (0.5 + 0.5 * Math.sin(s.t * 2 + i)); circ(g, (i * 167) % W, (i * 71) % 230, 1 + (i % 3) * 0.6, '#fff'); } g.globalAlpha = 1;
        const sy = lerp(280, 96, m) + nt * 260; glow(g, 720, sy, 190, m > 0.5 ? '#fff3b0' : '#ffb06b', 0.8 * (1 - nt)); circ(g, 720, sy, 42, col('#fff6cf', '#ff9e5e', '#ffffff')); if (nt > 0.05) { g.globalAlpha = nt; circ(g, 220, 100, 32, '#fdf6d8'); circ(g, 232, 92, 28, col('#58b7e8', '#3b2f78', '#141c4c')); g.globalAlpha = 1; }
        for (let i = 0; i < 5; i++) { const x = (i * 260 + s.t * 9) % 1240 - 140, y = 60 + (i * 53) % 110; g.fillStyle = col('#ffffff', '#f2a7b5', '#46548c').replace(',1)', ',.8)'); g.beginPath(); g.ellipse(x, y, 64, 14, 0, 0, TAU); g.ellipse(x - 20, y - 14, 28, 18, 0, 0, TAU); g.ellipse(x + 16, y - 17, 34, 22, 0, 0, TAU); g.fill(); }
        if (s.rain > 0.15 && m > 0.45) ['#ff6f61', '#ffb03a', '#fff07a', '#7ed98a', '#5aa9ff', '#9b7be0'].forEach((c, i) => { g.globalAlpha = s.rain * 0.4 * (1 - nt); g.beginPath(); g.arc(330, 400, 292 - i * 9, Math.PI, TAU); g.strokeStyle = c; g.lineWidth = 9; g.stroke(); }); g.globalAlpha = 1;
        [['#8fcf9a', '#6b5a8c', '#1f3260'], ['#6cbb7c', '#574a80', '#182a52'], ['#57a868', '#3f4b70', '#142446']].forEach((c, k) => { g.beginPath(); g.moveTo(0, H); hills[k].forEach((y, i) => { const x = i * 80; if (!i) g.lineTo(0, y); else g.quadraticCurveTo(x - 40, hills[k][i - 1], x, y); }); g.lineTo(W, H); g.fillStyle = col(...c); g.fill(); });
        const gr = g.createLinearGradient(0, 378, 0, H); gr.addColorStop(0, col('#4f9f55', '#3b5f64', '#12283f')); gr.addColorStop(1, col('#2c7240', '#233f4c', '#0a1a2c')); shapeGround(g, gr);
        const sway = Math.sin(s.t * 1.7) * 0.02 + Math.sin(s.t * 3.1) * 0.05 * s.wind; let hog = s.hog >= 0 && s.hog < W + 120;
        for (const p of s.plants) { if (hog && p.y > 486) { hedgehog(g, s.hog - 40, 486); hog = false; } drawPlant(g, p, sway); } if (hog) hedgehog(g, s.hog - 40, 486);
        for (const f of s.fly) { const w = Math.abs(Math.sin(s.t * 12 + f.p)); g.save(); g.translate(f.x, f.y); g.rotate(Math.cos(f.a) * 0.4); [-1, 1].forEach((d) => { oval(g, d * 9 * w, -4, 9 * w + 1, 9, f.c); oval(g, d * 6 * w, 6, 6 * w + 1, 6, f.c); }); line(g, [[0, -8], [0, 9]], '#33202b', 3); g.restore(); }
        if (nt > 0.05) { g.fillStyle = `rgba(8,14,44,${nt * 0.35})`; g.fillRect(0, 0, W, H); for (let i = 0; i < 34; i++) { const x = (i * 211 + Math.sin(s.t * 0.7 + i) * 40) % W, y = 300 + (i * 97) % 210 + Math.cos(s.t * 0.9 + i * 2) * 16, a = nt * (0.5 + 0.5 * Math.sin(s.t * 2.4 + i * 1.7)); glow(g, x, y, 20, '#f6ff8f', a * 0.8); g.globalAlpha = a; circ(g, x, y, 2.4, '#fdffd0'); g.globalAlpha = 1; } }
        if (s.rain > 0.03) { g.strokeStyle = `rgba(235,246,255,${s.rain * 0.5})`; g.lineWidth = 1.8; g.beginPath(); for (let i = 0; i < 90; i++) { const x = (i * 83 + 7) % W, y = (i * 47 + s.t * (520 + (i % 5) * 50)) % 560; g.moveTo(x, y); g.lineTo(x - 3, y + 16); } g.stroke(); }
        fx.draw(g); if (!s.n) text(g, 'Play anything', W / 2, 250, 46, '#fff', { weight: 600, stroke: 'rgba(30,70,70,.5)', lw: 8 });
      },
    };
    function shapeGround(g, fill) { g.beginPath(); g.moveTo(0, H); g.lineTo(0, 392); g.bezierCurveTo(260, 366, 420, 400, 620, 384); g.bezierCurveTo(780, 372, 880, 394, W, 380); g.lineTo(W, H); g.fillStyle = fill; g.fill(); }
    function hedgehog(g, x, y) { const b = Math.abs(Math.sin(s.t * 7)) * 3; oval(g, x, y + 3, 34, 6, 'rgba(0,0,0,.25)'); shape(g, `M${x - 32} ${y - b} Q${x - 30} ${y - 42 - b} ${x + 4} ${y - 38 - b} Q${x + 24} ${y - 32 - b} ${x + 42} ${y - 9 - b} L${x + 30} ${y - b}Z`, '#e8c39a'); for (let i = 0; i < 9; i++) { const a = Math.PI + i * 0.3; shape(g, `M${x - 2 + Math.cos(a) * 18} ${y - 14 - b + Math.sin(a) * 14} l${Math.cos(a) * 20 - 5} ${Math.sin(a) * 18} l9 5z`, '#6a4a3c', '#6a4a3c', 6); } circ(g, x + 42, y - 10 - b, 4, '#33202b'); circ(g, x + 27, y - 18 - b, 2.8, '#33202b'); }
    function drawPlant(g, p, sway) {
      const k = back(p.g) * p.max * lerp(0.75, 1.25, p.z) * (p.die ?? 1); if (k <= 0.01) return; g.save(); g.translate(p.x, p.y); oval(g, 0, 1, 16 * k * (p.kind === 'tree' ? 1.8 : 1), 4 * k, 'rgba(0,0,0,.18)'); g.rotate(sway * (p.kind === 'tree' ? 0.4 : 1.6) * (0.7 + p.seed)); g.scale(k, k); g.lineCap = 'round';
      if (p.kind === 'tree') { const tips = [], inv = g.getTransform().inverse(); tree(g, 62, 13, -Math.PI / 2, 3, p, tips); tips.forEach(([a, b], i) => { const q = inv.transformPoint(new DOMPoint(a, b)); circ(g, q.x, q.y, 25, mix(p.c, '#3c8a4c', p.type ? 0.72 : 0.12)); if (!(i % 2)) circ(g, q.x - 7, q.y - 8, 11, mix(p.c, '#ffffff', 0.35, 0.55)); }); }
      else if (p.kind === 'bush') { if (p.type === 0) for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.33; shape(g, `M0 0 Q${Math.cos(a) * 34} ${Math.sin(a) * 58} ${Math.cos(a) * 62} ${Math.sin(a) * 58 + Math.abs(i - 3) * 5}`, null, i % 2 ? '#2f8a56' : '#49a865', 6); } else { [[-22, -16, 21], [20, -15, 20], [0, -30, 26]].forEach(([a, b, q], i) => circ(g, a, b, q, ['#2f8a56', '#3b9a5e', '#4fae6b'][i])); for (let i = 0; i < 7; i++) circ(g, Math.cos(i * 2.4) * 25, -23 + Math.sin(i * 2.4) * 17, 4.4, p.c); } }
      else if (p.kind === 'thorn') { [[-1, 30], [1, 42], [-1, 54]].forEach(([d, h]) => { shape(g, `M0 0 C${d * 46} -8 ${d * 38} -${h} ${-d * 6} -${h} C${-d * 34} -${h} ${-d * 26} -${h * 0.35} ${d * 12} -${h * 0.4}`, null, '#4a2b48', 5); }); for (let i = 0; i < 10; i++) { const a = i * 2.2, x = Math.cos(a) * 24, y = -26 + Math.sin(a) * 20; line(g, [[x, y], [x + Math.cos(a) * 10, y + Math.sin(a) * 10]], '#6e3f63', 3); } }
      else { const h = 46 + p.seed * 26; shape(g, `M0 0 Q${p.seed * 14 - 7} ${-h / 2} 0 ${-h}`, null, '#2f8a4c', 4); oval(g, 8, -h * 0.35, 10, 4, '#3fa35c', null, 0, -0.5); g.translate(0, -h);
        if (p.type === 0) { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; oval(g, Math.cos(a) * 11, Math.sin(a) * 11, 9, 6, p.c, null, 0, a); } circ(g, 0, 0, 6.5, '#ffe27a'); } else if (p.type === 1) { shape(g, 'M-14 -4 L-15 -24 L-7 -15 L0 -28 L7 -15 L15 -24 L14 -4 Q0 12 -14 -4Z', p.c); } else { for (let i = 0; i < 9; i++) circ(g, (i % 2 ? 6 : -6) * (1 - i / 12), 8 - i * 5, 6 - i * 0.35, p.c); } }
      g.restore();
    }
  },
};
