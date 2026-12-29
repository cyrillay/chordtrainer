// Records the self-playing demo of a /lab/ game, picture and sound.
// Usage: npm start, then: node tools/lab-video.mjs <game 0-4> <parts> out.mp4
// Parts: level@from:seconds, for example 0@0:20,3@12:15
// Needs playwright and ffmpeg.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { writeFileSync, rmSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const i = Number(process.argv[2]), out = process.argv[4], parts = process.argv[3].split(',').map((p) => { const [, level, from, secs] = p.match(/^(\d+)@([\d.]+):([\d.]+)$/); return { level: Number(level), from: Number(from), secs: Number(secs) }; });
const FPS = 30, browser = await chromium.launch(), page = await browser.newPage();
await page.goto('http://localhost:8000/lab/'); await page.waitForTimeout(3000);
await page.evaluate((n) => {
  const { GAMES, session, drawPiano } = window.lab, range = n === 4 || n === 3 ? [36, 96] : [48, 83], log = []; let s, base = 0, t0 = 0;
  const add = (type) => (...a) => { const t = a.pop() - t0 + base; if (t >= base) log.push([t, type, ...a]); };
  const c = document.createElement('canvas'); c.width = 1280; c.height = 860; const g = c.getContext('2d');
  window.rec = { log, start(level, from, at) { for (const [k] of s?.held || []) log.push([at, 'off', k]); log.push([at, 'pedal', false]); base = at; t0 = from; s = session(GAMES[n], { demo: true, level, keyRange: () => range, io: { on: add('on'), off: add('off'), pedal: add('pedal'), sfx: add('sfx'), voice: add('voice') } }); while (s.t < from - 1e-6) s.step(1 / 30); },
    batch(k) { const r = []; while (k--) { s.step(1 / 30); g.setTransform(4 / 3, 0, 0, 4 / 3, 0, 0); g.save(); g.beginPath(); g.rect(0, 0, 960, 540); g.clip(); s.g.draw(g); g.restore(); g.setTransform(1, 0, 0, 1, 0, 720); drawPiano(g, 1280, 140, range, s.held, s.g.tint, false); r.push(c.toDataURL('image/jpeg', 0.93).slice(23)); } return { r, over: !!s.g.s.over }; } };
}, i);
const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', `${out}.v.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
let frames = 0;
for (const { level, from, secs } of parts) {
  await page.evaluate(([l, f, at]) => window.rec.start(l, f, at), [level, from, frames / FPS]); let left = secs * FPS, tail = Infinity;
  while (left > 0 && tail > 0) { const { r, over } = await page.evaluate((k) => window.rec.batch(k), 15); for (const f of r) if (!ff.stdin.write(Buffer.from(f, 'base64'))) await once(ff.stdin, 'drain'); frames += r.length; left -= r.length; if (over && tail === Infinity) tail = 45; tail -= 15; }
}
ff.stdin.end(); await once(ff, 'close');
const wav = await page.evaluate(async (len) => {
  const ctx = new OfflineAudioContext(2, len * 44100, 44100), s = new window.lab.Sound(ctx); for (const [t, type, ...a] of window.rec.log.sort((x, y) => x[0] - y[0])) if (t < len) s[type](...a, t);
  const b = await ctx.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1), o = new Int16Array(L.length * 2); for (let k = 0; k < L.length; k++) { o[k * 2] = Math.max(-1, Math.min(1, L[k])) * 32767; o[k * 2 + 1] = Math.max(-1, Math.min(1, R[k])) * 32767; }
  const u = new Uint8Array(o.buffer); let str = ''; for (let k = 0; k < u.length; k += 32768) str += String.fromCharCode(...u.subarray(k, k + 32768)); return btoa(str);
}, frames / FPS);
writeFileSync(`${out}.pcm`, Buffer.from(wav, 'base64')); await browser.close();
const mux = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-i', `${out}.v.mp4`, '-f', 's16le', '-ar', '44100', '-ac', '2', '-i', `${out}.pcm`, '-af', 'loudnorm=I=-17:TP=-1.5', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', out], { stdio: 'inherit' }); await once(mux, 'close');
rmSync(`${out}.v.mp4`); rmSync(`${out}.pcm`); console.log(out, `${frames / FPS}s`);
