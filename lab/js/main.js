// The Lab: menu, levels, stage, on-screen piano and the loop shared by the games.
import { W, H, keyX, isBlack } from './util.js';
import { Sound } from './sound.js';
import { Input, drawPiano, guessLayout, currentLayout, pianoLayout, setLayout } from './input.js';
import { burger } from './burger.js';
import { pianissimo } from './pianissimo.js';
import { sail } from './sail.js';
import { duel } from './duel.js';
import { garden } from './garden.js';

const GAMES = [burger, pianissimo, sail, duel, garden];
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C'], STEPS = [0, 2, 4, 5, 7, 9, 11, 12];
const $ = (id) => document.getElementById(id);
const stage = $('stage'), keys = $('piano');
let range = [48, 83], sound = null, input = null, cur = null, last = 0, hintsOn = true, clickOn = true, demoOn = false, choices = [];
const held = new Map();

// ---- what is kept between visits
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(`etude.lab.${k}`)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(`etude.lab.${k}`, JSON.stringify(v)); } catch { /* private window */ } } };
const saves = {};
const saveOf = (game) => (saves[game.id] ??= { stars: {}, bank: 0, own: [], ...store.get(game.id, {}) });

const audio = () => { if (!sound) { const C = window.AudioContext || window.webkitAudioContext; if (C) sound = new Sound(new C()); } if (sound?.ctx.state === 'suspended') sound.ctx.resume().catch(() => {}); return sound; };

// How late the player hears the band: what the browser reports, plus Ghost
// Jam's saved sync test, plus a trim learnt from the player's own hits.
let trim = Number(store.get('trim', 0)) || 0;
function lag() {
  if (!sound) return 0; const rep = (sound.ctx.outputLatency || sound.ctx.baseLatency || 0); let extra = 0;
  try { const s = JSON.parse(localStorage.getItem('ghostJam.sync') || '[]').find((x) => Math.abs(x.reported - rep) < 0.03); if (s) extra = s.offset; } catch { /* none saved */ }
  return Math.min(0.5, rep + extra) + trim;
}
const hits = [];
function learn(off) { if (Math.abs(off) > 0.2) return; hits.push(off); if (hits.length >= 12) { const m = [...hits].sort((a, b) => a - b)[hits.length >> 1]; hits.length = 0; if (Math.abs(m) > 0.02) { trim = Math.max(-0.08, Math.min(0.25, trim + m * 0.6)); store.set('trim', trim); } } }

// One running game. `io` receives the sounds, so posters stay silent and the
// video recorder can log them. Times are game times, in seconds.
export function session(game, { demo = false, io = {}, keyRange = () => range, level = 0, save = { stars: {}, bank: 0, own: [] }, keep = () => {}, live = false } = {}) {
  const S = { game, demo, level, held: new Map(), pend: [], t: 0 };
  const env = {
    demo, level, save, keep, get hints() { return S.hints ?? hintsOn; }, get click() { return S.click ?? clickOn; }, get midi() { return live && !!input?.midi; }, keyX: (n) => keyX(n, keyRange()),
    // seconds between the last frame and the note being handled, minus the audio delay
    get skew() { return live && S.src !== 'bot' ? Math.min(0.05, (performance.now() - last) / 1000) - lag() : 0; }, learn: (off) => { if (live && S.src !== 'bot') learn(off); },
    sfx: (n, delay = 0) => io.sfx?.(n, S.t + delay), voice: (inst, n, v, dur, delay = 0) => io.voice?.(inst, n, v, dur, S.t + delay),
    press: (n, v, d) => { S.on(n, v, 'bot'); S.pend.push({ n, t: S.t + d }); }, pedal: (on) => S.pedal(on), release: (n) => { S.pend = S.pend.filter((p) => p.n !== n); if (S.held.has(n)) S.off(n); },
  };
  S.on = (n, v, src) => { S.src = src; S.held.set(n, { color: game.keyColor?.(n) || '#ffb52e' }); io.on?.(n, v, S.t); S.g.noteOn(n, v, src); S.src = null; };
  S.off = (n) => { S.held.delete(n); io.off?.(n, S.t); S.g.noteOff(n); };
  S.pedal = (on) => { io.pedal?.(on, S.t); S.g.pedal(on); };
  S.step = (dt) => { S.t += dt; for (const p of S.pend.filter((q) => q.t <= S.t)) if (S.held.has(p.n) && !S.pend.some((q) => q.n === p.n && q.t > S.t)) S.off(p.n); S.pend = S.pend.filter((q) => q.t > S.t); if (demo) S.g.bot(dt); S.g.update(dt); };
  S.g = game.create(env); return S;
}
// Game time to audio time. The offset is smoothed: frames are uneven, the band must not be.
const when = (t) => { const now = sound.ctx.currentTime, off = now - cur.t; if (cur.lead === undefined || Math.abs(off - cur.lead) > 0.05) cur.lead = off; else cur.lead += (off - cur.lead) * 0.01; return Math.max(now, t + cur.lead); };
const io = { on: (n, v) => audio()?.on(n, v), off: (n) => sound?.off(n), pedal: (on) => sound?.pedal(on), sfx: (n, t) => cur && sound?.sfx(n, when(t)), voice: (i, n, v, d, t) => cur && sound?.voice(i, n, v, d, when(t)) };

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
  if (!cur) return; const dt = Math.max(0, Math.min(0.05, (now - last) / 1000 || 0.016)); last = now;
  if (!cur.paused) cur.step(dt); render();
  if (cur.g.s.over && !cur.done) cur.done = now; if (cur.done && now - cur.done > 1100 && $('card').hidden) result();
  requestAnimationFrame(loop);
}

function hush() { cur?.held.forEach((_, n) => sound?.off(n)); sound?.pedal(false); held.clear(); }
function play(game, level = 0, demo = false) {
  const was = cur; hush(); const save = saveOf(game);
  cur = session(game, { demo, io, level, live: true, save: demo ? { stars: {}, bank: 0, own: [] } : save, keep: () => { if (!demo) store.set(game.id, save); } }); demoOn = demo; hideCard();
  $('demoTag').hidden = !demo; $('demo').textContent = demo ? 'Play it myself' : 'Watch a demo'; $('click').hidden = !game.beat; $('levels').hidden = !game.levels;
  document.body.classList.add('in-game'); document.body.style.setProperty('--ground', game.ground); document.body.style.setProperty('--accent', game.accent); $('name').textContent = game.title; size();
  if (!was) { last = performance.now(); requestAnimationFrame(loop); }
}

// ---- cards: every choice sits on a piano key, C first
function card({ title, lines = [], note, picks, extra, foot }) {
  choices = picks; const keysRow = el('div', '', picks.map((p, i) => { const b = el('button', '', [el('strong', p.name), ...(p.sub ? [el('span', p.sub)] : []), ...(p.stars !== undefined ? [stars(p.stars)] : []), el('kbd', LETTERS[i])]); b.className = 'key'; if (p.main) b.classList.add('main'); b.onclick = () => { audio(); p.go(); }; return b; }), 'keys');
  $('card').replaceChildren(el('h2', title), ...(note ? [note] : []), ...(lines.length ? [el('ul', '', lines.map((l) => el('li', l)))] : []), keysRow, ...(extra || []), el('p', foot || 'Click, or play the note on the key.'));
  $('card').hidden = false; $('card').scrollTop = 0;
}
const hideCard = () => { $('card').hidden = true; choices = []; };
function stars(n) { const e = el('i', '★★★'.slice(0, n) + '☆☆☆'.slice(n)); e.className = 'stars'; e.setAttribute('aria-label', `${n} of 3 stars`); return e; }
function el(tag, txt, kids = [], cls) { const e = document.createElement(tag); if (txt) e.textContent = txt; e.append(...kids); if (cls) e.className = cls; return e; }

function intro(game) {
  const sv = saveOf(game), first = game.levels ? Math.max(0, game.levels.findIndex((_, i) => !sv.stars[i])) : 0; play(game, first); cur.paused = true;
  const shop = game.shop ? [el('p', `Tips in the jar: ${sv.bank}`, [], 'bank'), el('div', '', game.shop.map((u) => { const own = sv.own.includes(u.id), b = el('button', '', [el('strong', u.name), el('span', u.text), el('em', own ? 'Yours' : `${u.cost} tips`)]); b.disabled = own || sv.bank < u.cost; if (own) b.classList.add('own'); b.onclick = () => { sv.bank -= u.cost; sv.own.push(u.id); store.set(game.id, sv); audio()?.sfx('cash'); intro(game); }; return b; }), 'shop')] : null;
  const picks = game.levels ? game.levels.map((l, i) => ({ name: l.name, sub: l.sub, stars: sv.stars[i] || 0, main: i === first, go: () => play(game, i) })) : [{ name: 'Walk in', sub: sv.plants?.length ? 'Your garden is kept' : '', main: true, go: () => play(game) }, { name: 'New garden', sub: 'Start from bare grass', go: () => { game.fresh(sv); store.set(game.id, sv); play(game); } }];
  const guide = game.guide && el('div', '', game.guide.map(([id, name, hint]) => { const on = sv.found?.includes(id); return el('span', '', [el('strong', on ? name : '?'), document.createTextNode(hint)], on ? 'on' : ''); }), 'guide');
  card({ title: game.title, lines: game.how, picks, extra: [...(guide ? [guide] : []), ...(shop || []), el('div', '', [link('Watch a demo', () => play(game, first, true))], 'row')] });
}
const link = (t, fn) => { const b = el('button', t); b.onclick = () => { audio(); fn(); }; return b; };
function result() {
  const { title, lines, stars: n } = cur.g.s.over, { game, level } = cur, sv = saveOf(game), next = game.levels?.[level + 1];
  if (!demoOn && n !== undefined) { sv.stars[level] = Math.max(sv.stars[level] || 0, n); store.set(game.id, sv); }
  const again = { name: demoOn ? 'Play it' : 'Play again', go: () => play(game, level) }, all = { name: game.levels ? 'Levels' : 'Back', go: () => intro(game) };
  card({ title, lines, note: n !== undefined ? stars(n) : null, picks: next && !demoOn && n > 0 ? [{ name: 'Next', sub: next.name, main: true, go: () => play(game, level + 1) }, again, all] : [{ ...again, main: true }, all, { name: 'All games', go: menu }] });
}
function pause() { if (!cur || cur.paused || cur.done) return; hush(); cur.paused = true; card({ title: 'Paused', picks: [{ name: 'Resume', main: true, go: resume }, { name: 'Restart', go: () => play(cur.game, cur.level, demoOn) }, { name: 'All games', go: menu }] }); }
function resume() { hideCard(); cur.paused = false; cur.lead = undefined; last = performance.now(); }
function menu() { hush(); cur = null; hideCard(); document.body.classList.remove('in-game'); document.body.style.removeProperty('--ground'); totals(); scrollTo(0, 0); }
function totals() { [...$('list').children].forEach((b, i) => { const g = GAMES[i], n = Object.values(saveOf(g).stars).reduce((a, x) => a + x, 0); b.querySelector('i').textContent = g.levels ? `★ ${n} / ${g.levels.length * 3}` : g.progress(saveOf(g)); }); }

function onNote(n, v, src) {
  audio(); if (src === 'midi' && (n < range[0] || n > range[1])) range = n < 36 || n > 96 ? [21, 108] : [36, 96];
  if (!cur || !$('card').hidden) { // choosing: the note picks a key, in any octave
    sound?.on(n, v); held.set(n, 1); const list = cur ? choices : GAMES.map((g) => ({ go: () => intro(g) })); let i = STEPS.indexOf(n % 12); if (i === 0 && list.length > 7 && n >= 72) i = 7; const p = list[i]; if (p) { const x = performance.now(); if (x - (onNote.t || 0) > 350) { onNote.t = x; p.go(); } } return;
  }
  if (cur.done) { sound?.on(n, v); held.set(n, 1); return; }
  if (demoOn) { play(cur.game, cur.level); return; }
  cur.on(n, v, src);
}
const offNote = (n) => { if (held.delete(n)) sound?.off(n); if (cur?.held.has(n) && !demoOn) cur.off(n); };

function showLayout(save) {
  $('layout').textContent = currentLayout(); $('layout').title = 'Letters shown on the piano. Click to change.';
  if (save) try { localStorage.setItem('etude.lab.layout', currentLayout()); } catch { /* private window */ }
}

const POSTER = { burger: 21, pianissimo: 9, sail: 12, duel: 15, garden: 27 };
function boot() {
  let saved; try { saved = localStorage.getItem('etude.lab.layout'); } catch { /* private window */ }
  setLayout(guessLayout({ saved, languages: navigator.languages, zone: Intl.DateTimeFormat().resolvedOptions().timeZone })); showLayout();
  $('layout').onclick = (e) => { setLayout(currentLayout() === 'AZERTY' ? 'QWERTY' : 'AZERTY'); showLayout(true); e.currentTarget.blur(); };
  input = new Input({
    onLayout: () => showLayout(true), on: onNote, off: offNote, pedal: (on) => { if (cur && !demoOn && !cur.paused) cur.pedal(on); $('ped').classList.toggle('on', on); },
    status: (st, name) => { $('layout').hidden = st === 'on'; $('midi').classList.toggle('on', st === 'on'); $('midi').textContent = st === 'on' ? name : 'Connect MIDI'; $('midiNote').textContent = { none: 'No keyboard found yet. Plug it in, it will appear here.', denied: 'This page may not use MIDI. Allow it for the site, or open the downloaded file.', unsupported: 'This browser has no Web MIDI. Try Chrome or Edge.' }[st] || ''; if (st === 'on') range = [36, 96]; },
  });
  const toggle = (id, fn) => { $(id).onclick = (e) => { $(id).setAttribute('aria-pressed', fn()); e.currentTarget.blur(); }; };
  $('midi').onclick = (e) => { audio(); input.connect(); e.currentTarget.blur(); }; $('back').onclick = menu; $('levels').onclick = () => intro(cur.game); $('demo').onclick = (e) => { e.currentTarget.blur(); play(cur.game, cur.level, !demoOn); };
  toggle('hints', () => (hintsOn = !hintsOn)); toggle('click', () => (clickOn = !clickOn));
  addEventListener('keydown', (e) => { if (e.code !== 'Escape' || !cur) return; if (!$('card').hidden) { if (cur.paused && cur.t > 0) resume(); else menu(); } else pause(); }); addEventListener('resize', () => cur && size()); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  const ped = $('ped'); ped.onpointerdown = (e) => { e.preventDefault(); input.pedal(true); }; ped.onpointerup = ped.onpointercancel = ped.onpointerleave = () => input.pedal(false);
  const touch = new Map(), at = (e) => { const b = keys.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; const k = pianoLayout(range, b.width, b.height).filter((q) => x >= q.x && x < q.x + q.w && y >= 0 && y <= q.h).at(-1); return k && { n: k.n, v: Math.round(18 + 100 * (y / k.h) ** 1.4) }; };
  keys.onpointerdown = (e) => { e.preventDefault(); const k = at(e); if (k) { try { keys.setPointerCapture(e.pointerId); } catch { /* fine */ } touch.set(e.pointerId, k.n); onNote(k.n, k.v, 'touch'); } };
  keys.onpointermove = (e) => { if (!touch.has(e.pointerId)) return; const k = at(e), o = touch.get(e.pointerId); if (k && k.n !== o) { offNote(o); touch.set(e.pointerId, k.n); onNote(k.n, k.v, 'touch'); } }; keys.onpointerup = keys.onpointercancel = (e) => { offNote(touch.get(e.pointerId)); touch.delete(e.pointerId); };
  $('list').append(...GAMES.map((game, i) => { const c = el('canvas'); c.width = 960; c.height = 540; const b = el('button', '', [el('div', '', [c, el('kbd', LETTERS[i])]), el('strong', game.title), el('span', game.line), el('em', `${game.trains} · `, [el('i')])], 'game'); b.style.setProperty('--c', game.ground); b.style.setProperty('--a', game.accent); b.onclick = () => { audio(); intro(game); }; b.poster = () => { const s = session(game, { demo: true, level: game.poster || 0, keyRange: () => [36, 96] }); for (let t = 0; t < POSTER[game.id]; t += 1 / 30) s.step(1 / 30); s.g.draw(c.getContext('2d')); }; return b; })); totals();
  const posters = () => [...$('list').children].forEach((b, i) => setTimeout(b.poster, i * 30)); posters(); document.fonts?.ready.then(() => Promise.all(['26px "Lilita One"', '26px Limelight', '700 26px "Josefin Sans"', '600 26px "Cormorant Garamond"', 'italic 700 26px "Cormorant Garamond"'].map((f) => document.fonts.load(f)))).then(posters).catch(() => {});
  if (navigator.permissions?.query) navigator.permissions.query({ name: 'midi' }).then((p) => { if (p.state === 'granted') input.connect(); }).catch(() => {});
}
// Hooks for tools/lab-video.mjs and the tests.
window.lab = { GAMES, session, Sound, drawPiano, isBlack, play: (i, l, d) => play(GAMES[i], l, d), get cur() { return cur; } };
boot();
