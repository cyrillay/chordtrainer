// The Lab: menu, stage, on-screen piano and the loop shared by the prototypes.
import { W, H, keyX, isBlack } from './util.js';
import { Sound } from './sound.js';
import { Input, drawPiano, guessLayout, currentLayout, pianoLayout, setLayout } from './input.js';
import { burger } from './burger.js';
import { pianissimo } from './pianissimo.js';
import { sail } from './sail.js';
import { duel } from './duel.js';
import { garden } from './garden.js';

const GAMES = [burger, pianissimo, sail, duel, garden];
const POSTER = { burger: 8.6, pianissimo: 8.2, sail: 9, duel: 12, garden: 26 };
const $ = (id) => document.getElementById(id);
const stage = $('stage'), keys = $('piano');
let range = [48, 83], sound = null, input = null, cur = null, last = 0, hintsOn = true, demoOn = false;
const held = new Map();

const COLORS = ['#ffb52e'];
const audio = () => { if (!sound) { const C = window.AudioContext || window.webkitAudioContext; if (C) sound = new Sound(new C()); } if (sound?.ctx.state === 'suspended') sound.ctx.resume().catch(() => {}); return sound; };

// One running game. `io` receives sounds, so posters stay silent and the
// video recorder can log them.
export function session(game, { demo = false, io = {}, keyRange = () => range } = {}) {
  const S = { game, demo, held: new Map(), pend: [], t: 0 };
  const env = {
    demo, get hints() { return S.hints ?? hintsOn; }, keyX: (n) => keyX(n, keyRange()), sfx: (n) => io.sfx?.(n),
    press: (n, v, d) => { S.on(n, v, 'bot'); S.pend.push({ n, t: S.t + d }); }, pedal: (on) => S.pedal(on),
  };
  S.on = (n, v, src) => { S.held.set(n, { color: n < 60 && game.id === 'duel' ? '#e0442e' : game.id === 'duel' ? '#3d7be0' : COLORS[0] }); io.on?.(n, v); S.g.noteOn(n, v, src); };
  S.off = (n) => { S.held.delete(n); io.off?.(n); S.g.noteOff(n); };
  S.pedal = (on) => { io.pedal?.(on); S.g.pedal(on); };
  S.step = (dt) => { S.t += dt; for (const p of S.pend.filter((q) => q.t <= S.t)) if (!S.pend.some((q) => q.n === p.n && q.t > S.t)) S.off(p.n); S.pend = S.pend.filter((q) => q.t > S.t); if (demo) S.g.bot(dt); S.g.update(dt); };
  S.g = game.create(env); return S;
}
const live = { on: (n, v) => audio()?.on(n, v), off: (n) => sound?.off(n), pedal: (on) => sound?.pedal(on), sfx: (n) => sound?.sfx(n) };

function size() {
  const dpr = Math.min(2, devicePixelRatio || 1), top = $('bar').offsetHeight, vw = innerWidth, vh = innerHeight - top;
  const ph = Math.round(Math.max(96, Math.min(170, vh * 0.23))), w = Math.min(vw, (vh - ph) * W / H), h = w * H / W;
  for (const [c, cw, ch] of [[stage, w, h], [keys, w, vw < 700 ? Math.max(ph, 150) : ph]]) { c.style.width = `${cw}px`; c.style.height = `${ch}px`; c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
  $('wrap').style.width = `${w}px`;
}
function render() {
  const g = stage.getContext('2d'), k = stage.width / W; g.setTransform(k, 0, 0, k, 0, 0); cur.g.draw(g);
  const p = keys.getContext('2d'), d = keys.width / parseFloat(keys.style.width); p.setTransform(d, 0, 0, d, 0, 0);
  drawPiano(p, keys.width / d, keys.height / d, range, cur.held, cur.g.tint, !input.midi && !matchMedia('(pointer: coarse)').matches);
}
function loop(now) {
  if (!cur) return; const dt = Math.min(0.04, (now - last) / 1000 || 0.016); last = now;
  if (!cur.paused) cur.step(dt); render();
  if (cur.g.s.over && !cur.done) { cur.done = now; } if (cur.done && now - cur.done > 900 && $('card').hidden) result();
  requestAnimationFrame(loop);
}

function play(game, demo = false) {
  const was = cur; cur?.held.forEach((_, n) => sound?.off(n)); sound?.pedal(false); held.clear();
  cur = session(game, { demo, io: live }); demoOn = demo; $('card').hidden = true; $('demoTag').hidden = !demo; $('demo').textContent = demo ? 'Play it myself' : 'Watch a demo'; document.body.classList.add('in-game'); document.body.style.setProperty('--ground', game.ground); document.body.style.setProperty('--accent', game.accent); $('name').textContent = game.title; size();
  if (!was) { last = performance.now(); requestAnimationFrame(loop); }
}
function intro(game) {
  play(game); cur.paused = true;
  card(game.title, game.how, [['Play', () => play(game)], ['Watch a demo', () => play(game, true)]], 'or play any key to start');
}
function result() {
  const { title, lines } = cur.g.s.over, game = cur.game; card(title, lines, [[demoOn ? 'Play it myself' : 'Play again', () => play(game)], ['All games', menu]]);
}
function card(title, lines, buttons, foot = '') {
  $('card').replaceChildren(el('h2', title), ...[el('ul', '', lines.map((l) => el('li', l)))], el('div', '', buttons.map(([t, fn], i) => { const b = el('button', t); if (!i) b.className = 'main'; b.onclick = () => { audio(); fn(); }; return b; }), 'row'), ...(foot ? [el('p', foot)] : [])); $('card').hidden = false; $('card').querySelector('button').focus({ preventScroll: true });
}
function el(tag, txt, kids = [], cls) { const e = document.createElement(tag); if (txt) e.textContent = txt; e.append(...kids); if (cls) e.className = cls; return e; }
function menu() { cur?.held.forEach((_, n) => sound?.off(n)); sound?.pedal(false); cur = null; $('card').hidden = true; document.body.classList.remove('in-game'); document.body.style.removeProperty('--ground'); scrollTo(0, 0); }

// Real notes: on the menu, C D E F G open the five games.
function onNote(n, v, src) {
  audio(); if (src === 'midi' && (n < range[0] || n > range[1])) { range = n < 36 || n > 96 ? [21, 108] : [36, 96]; }
  if (!cur) { sound?.on(n, v); held.set(n, 1); const i = [0, 2, 4, 5, 7].indexOf(n % 12); if (i >= 0) intro(GAMES[i]); return; }
  if (cur.paused) { play(cur.game); held.set(n, 1); sound?.on(n, v); return; }
  if (cur.done) { sound?.on(n, v); held.set(n, 1); return; }
  if (demoOn) { play(cur.game); return; }
  cur.on(n, v, src);
}
const offNote = (n) => { if (held.delete(n)) sound?.off(n); if (cur?.held.has(n) && !demoOn) cur.off(n); };

function showLayout(save) {
  $('layout').textContent = currentLayout(); $('layout').title = 'Letters shown on the piano. Click to change.';
  if (save) try { localStorage.setItem('etude.lab.layout', currentLayout()); } catch { /* private window */ }
}

function boot() {
  let saved; try { saved = localStorage.getItem('etude.lab.layout'); } catch { /* private window */ }
  setLayout(guessLayout({ saved, languages: navigator.languages, zone: Intl.DateTimeFormat().resolvedOptions().timeZone })); showLayout();
  $('layout').onclick = (e) => { setLayout(currentLayout() === 'AZERTY' ? 'QWERTY' : 'AZERTY'); showLayout(true); e.currentTarget.blur(); };
  input = new Input({
    onLayout: () => showLayout(true), on: onNote, off: offNote, pedal: (on) => { if (cur && !demoOn && !cur.paused) cur.pedal(on); $('ped').classList.toggle('on', on); },
    status: (st, name) => { $('layout').hidden = st === 'on'; $('midi').classList.toggle('on', st === 'on'); $('midi').textContent = st === 'on' ? name : 'Connect MIDI'; $('midiNote').textContent = { none: 'No keyboard found yet. Plug it in, it will appear here.', denied: 'This page may not use MIDI. Allow it for the site, or open the downloaded file.', unsupported: 'This browser has no Web MIDI. Try Chrome or Edge.' }[st] || ''; if (st === 'on') range = [36, 96]; },
  });
  $('midi').onclick = () => { audio(); input.connect(); }; $('back').onclick = menu; $('hints').onclick = () => { hintsOn = !hintsOn; $('hints').setAttribute('aria-pressed', hintsOn); }; $('demo').onclick = () => play(cur.game, !demoOn);
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && cur) menu(); }); addEventListener('resize', () => cur && size());
  const ped = $('ped'); ped.onpointerdown = (e) => { e.preventDefault(); input.pedal(true); }; ped.onpointerup = ped.onpointercancel = ped.onpointerleave = () => input.pedal(false);
  const touch = new Map(), at = (e) => { const b = keys.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; const k = pianoLayout(range, b.width, b.height).filter((q) => x >= q.x && x < q.x + q.w && y >= 0 && y <= q.h).at(-1); return k && { n: k.n, v: Math.round(18 + 100 * (y / k.h) ** 1.4) }; };
  keys.onpointerdown = (e) => { e.preventDefault(); const k = at(e); if (k) { try { keys.setPointerCapture(e.pointerId); } catch { /* fine */ } touch.set(e.pointerId, k.n); onNote(k.n, k.v, 'touch'); } };
  keys.onpointermove = (e) => { if (!touch.has(e.pointerId)) return; const k = at(e), o = touch.get(e.pointerId); if (k && k.n !== o) { offNote(o); touch.set(e.pointerId, k.n); onNote(k.n, k.v, 'touch'); } }; keys.onpointerup = keys.onpointercancel = (e) => { offNote(touch.get(e.pointerId)); touch.delete(e.pointerId); };
  $('list').append(...GAMES.map((game, i) => { const c = el('canvas'); c.width = 960; c.height = 540; const b = el('button', '', [el('div', '', [c, el('kbd', 'CDEFG'[i])]), el('strong', game.title), el('span', game.line), el('em', game.trains)], 'game'); b.style.setProperty('--c', game.ground); b.style.setProperty('--a', game.accent); b.onclick = () => { audio(); intro(game); }; b.poster = () => { const s = session(game, { demo: true, keyRange: () => [36, 96] }); for (let t = 0; t < POSTER[game.id]; t += 1 / 30) s.step(1 / 30); s.g.draw(c.getContext('2d')); }; return b; }));
  const posters = () => [...$('list').children].forEach((b, i) => setTimeout(b.poster, i * 30)); posters(); document.fonts?.ready.then(() => Promise.all(['26px "Lilita One"', '26px Limelight', '700 26px "Josefin Sans"', '600 26px "Cormorant Garamond"', 'italic 700 26px "Cormorant Garamond"'].map((f) => document.fonts.load(f)))).then(posters).catch(() => {});
  if (navigator.permissions?.query) navigator.permissions.query({ name: 'midi' }).then((p) => { if (p.state === 'granted') input.connect(); }).catch(() => {});
}
// Hooks for tools/lab-video.mjs and the tests.
window.lab = { GAMES, session, Sound, drawPiano, isBlack, play: (i, d) => play(GAMES[i], d), get cur() { return cur; } };
boot();
