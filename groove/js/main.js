// Groove Quest: screens, input and the game loop.
//
// Clocks: the engine schedules on the Web Audio clock and gives the song
// time (0 = top of bar 0) of what you hear. MIDI note-ons carry a
// performance.now() stamp; engine.inputTime() turns it into song time, so
// the judge compares like with like.

import { WORLDS, findStage, buildLevel, BEATS_PER_BAR } from './level.js';
import { Run, GRADE_LABEL, GROOVE_STEPS, FEVER, multiplier, LIFE_MAX } from './judge.js';
import { Engine } from './synth.js';
import { Stage, PC_COLOURS, noteLabel } from './render.js';
import { connectMidi } from '../../sightreading/js/midi.js';
import { attachComputerKeyboard } from '../../arpeggio/js/midi.js';
import { renderMidiHint, gateCopy, DENIED_HELP_HTML } from '../../js/midi/midiHelp.js';
import { track, logRun } from '../../js/stats/log.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

const LS = { progress: 'grooveQuest.progress', midi: 'grooveQuest.midiAuto' };
const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

// { stars: { '1-1': 2 }, best: { '1-1': 12345 } }
const progress = read(LS.progress, { stars: {}, best: {} });

const GROOVE_NAMES = ['Bass', 'Claps', 'Stabs', 'Arp', 'Fever'];
const GROOVE_COLOURS = ['#2ff3e0', '#7dff4a', '#ffe83a', '#ff6a3d', '#ff3fa4'];
const SECTION_BANNER = {
  play: ['Play!', 'Hit every note on the beat'],
  echo: ['Echo', 'Listen to the lick, then play it back'],
  solo: ['Solo!', null],
  outro: ['Land it', null],
};

// ---- Screens ----

function show(view) {
  for (const id of ['viewMap', 'viewGame', 'viewResult']) $(id).hidden = id !== view;
  document.body.dataset.view = view;
}

function stageUnlocked(world, i) {
  return i === 0 || (progress.stars[world.stages[i - 1].id] || 0) > 0;
}

const starsHtml = (n, cls = '') => [0, 1, 2].map((i) => `<span class="${i < n ? 'on' : ''}${cls}">★</span>`).join('');

function renderMap() {
  $('worlds').innerHTML = WORLDS.map((w, wi) => {
    const head = `<div class="world-num">World ${wi + 1}</div>
      <h2 class="world-name">${w.name}</h2>
      <div class="world-notion">${w.notion}</div>
      <span class="world-hand">${w.hand}</span>`;
    if (w.soon) return `<article class="world soon">${head}<div class="soon-tag">Coming soon</div></article>`;
    const stages = w.stages.map((s, i) => {
      const key = w.pool[i];
      const open = stageUnlocked(w, i);
      return `<button type="button" class="stage-btn" data-stage="${s.id}" ${open ? '' : 'disabled'} title="${open ? `Play ${noteLabel(key)} to start` : 'Clear the stage before to open it'}">
        <span class="stage-key" style="--k:${PC_COLOURS[key % 12]}">${noteLabel(key)}</span>
        <span class="stage-name">${s.id} · ${s.name}<small>${s.tempo} bpm</small></span>
        <span class="stage-stars">${starsHtml(progress.stars[s.id] || 0)}</span>
      </button>`;
    }).join('');
    return `<article class="world">${head}<div class="stages">${stages}</div></article>`;
  }).join('');
}

$('worlds').addEventListener('click', (e) => {
  const b = e.target.closest('.stage-btn');
  if (b && !b.disabled) startStage(b.dataset.stage);
});

// ---- MIDI ----

let midiState = 'off';
const held = new Set();

function midiStatus({ state, names }) {
  midiState = state === 'none' ? 'nodevice' : state;
  const btn = $('midiBtn');
  btn.classList.toggle('is-connected', state === 'connected');
  btn.classList.toggle('is-error', ['none', 'denied', 'unsupported'].includes(state));
  $('midiLabel').textContent = state === 'connected' ? names.join(' · ') : 'Connect MIDI';
  const status = $('midiStatus');
  status.hidden = state === 'connected' || state === 'off';
  if (state === 'none') renderMidiHint(status, 'No device found');
  else if (state === 'unsupported') renderMidiHint(status, 'MIDI not supported here');
  else if (state === 'denied') renderMidiHint(status, 'MIDI access denied', { html: DENIED_HELP_HTML });
  $('midiGate').hidden = state === 'connected';
  const copy = gateCopy(state);
  $('gateTitle').textContent = state === 'off' ? 'This game listens to a MIDI keyboard.' : copy.title;
  $('gateSub').textContent = copy.sub;
  if (state === 'connected') write(LS.midi, true);
}

function connect() {
  engine.audio(); // unlock audio on the same click
  connectMidi({ onNoteOn, onNoteOff, onStatus: midiStatus });
}
$('midiBtn').addEventListener('click', () => { if (midiState !== 'connected') connect(); });
$('gateConnectBtn').addEventListener('click', connect);

function onNoteOn(midi, velocity = 90, tPerf = performance.now()) {
  held.add(midi);
  paintKey(midi, true);
  const view = document.body.dataset.view;
  if (view === 'viewGame' && game && !game.paused && !game.over) return play(midi, velocity, tPerf);
  engine.audio();
  engine.playLead(midi, { vel: velocity });
  if (view === 'viewMap') return mapKey(midi);
  if (view === 'viewResult') return resultKey(midi);
}

function onNoteOff(midi) {
  held.delete(midi);
  paintKey(midi, false);
}

// The piano drives the menus: on the map, a stage's key starts it.
function mapKey(midi) {
  for (const w of WORLDS) {
    if (w.soon) continue;
    const i = w.pool.findIndex((m) => m % 12 === midi % 12);
    if (i >= 0 && i < w.stages.length && stageUnlocked(w, i)) {
      startStage(w.stages[i].id);
      return;
    }
  }
}

let resultKeys = {};
function resultKey(midi) {
  resultKeys[midi % 12]?.();
}

// ---- Keys under the stage ----

const KEY_LO = 60;
const KEY_HI = 72;
const isBlack = (m) => [1, 3, 6, 8, 10].includes(m % 12);
const keyEls = new Map();

function renderKeys(level) {
  const box = $('keys');
  box.innerHTML = '';
  keyEls.clear();
  let lastWhite = null;
  for (let m = KEY_LO; m <= KEY_HI; m++) {
    const el = document.createElement('div');
    if (isBlack(m)) {
      el.className = 'key-b';
      lastWhite?.appendChild(el);
    } else {
      el.className = 'key-w';
      const lane = level.lanes.includes(m);
      if (lane) {
        el.classList.add('lane');
        el.textContent = noteLabel(m);
      }
      box.appendChild(el);
      lastWhite = el;
    }
    el.style.setProperty('--k', PC_COLOURS[m % 12]);
    keyEls.set(m, el);
  }
}

function paintKey(midi, down) {
  // Any octave lights the key of the same name on the strip.
  let m = midi;
  while (m < KEY_LO) m += 12;
  while (m > KEY_HI) m -= 12;
  keyEls.get(m)?.classList.toggle('down', down);
}

function paintScale(level, on) {
  for (const [m, el] of keyEls) el.classList.toggle('scale', on && level.scale.includes(m % 12) && !isBlack(m));
}

// ---- Game ----

const engine = new Engine();
let stage = null;
let game = null;

function startStage(id) {
  if (midiState !== 'connected') {
    const gate = $('midiGate');
    gate.classList.remove('shake');
    void gate.offsetWidth;
    gate.classList.add('shake');
    if (midiState === 'off') connect();
    return;
  }
  const level = buildLevel(id);
  show('viewGame');
  if (!stage) {
    stage = new Stage($('stage'));
    window.addEventListener('resize', () => stage.resize());
  }
  $('stageWrap').scrollIntoView({ block: 'start', behavior: 'smooth' });
  stage.resize();
  stage.setLevel(level);
  renderKeys(level);
  for (const m of held) paintKey(m, true);
  $('keyName').textContent = level.keyName;
  $('groovePips').innerHTML = GROOVE_NAMES.map((n, i) => `<span class="pip${i === FEVER ? ' fever' : ''}" style="--c:${GROOVE_COLOURS[i]}">${n}</span>`).join('');
  game = {
    id, level, run: new Run(level),
    bar: -1, section: null, groove: -1, paused: false, over: false,
    barOk: 0, barMiss: 0, startedAt: Date.now(),
    hud: {},
  };
  engine.groove = 0;
  engine.start(level, { onEnd: () => finish() });
  banner('Get ready', `${level.worldName} · ${level.name}`);
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(frame);
}

function play(midi, velocity, tPerf) {
  const g = game;
  const t = engine.inputTime(tPerf);
  const res = g.run.noteOn(midi, t);
  if (res.type === 'hit') {
    engine.playLead(midi, { vel: velocity });
    if (res.grade === 'perfect') engine.sparkle(midi);
    stage.hit(res.target, res.grade);
    stage.popup(GRADE_LABEL[res.grade], stage.heroX + 34, stage.laneY(stage.laneOf(midi)) - 26, gradeColour(res.grade), res.grade === 'perfect' ? 1.15 : 0.95);
    g.barOk++;
  } else if (res.type === 'wrong') {
    engine.playLead(midi, { vel: velocity, sour: true });
    stage.wrong(midi);
    stage.popup(GRADE_LABEL.wrong, stage.heroX + 34, stage.laneY(stage.laneOf(midi)) - 26, '#b9a3d4', 0.9);
    g.barMiss++;
  } else if (res.type === 'solo') {
    engine.playLead(midi, { vel: velocity, sour: res.grade === 'sour' });
    stage.solo(midi, res.grade, t);
    if (res.points || res.grade === 'sour') stage.popup(GRADE_LABEL[res.grade], stage.heroX + 34, stage.laneY(stage.laneOf(midi)) - 26, gradeColour(res.grade), res.grade === 'sweet' ? 1 : 0.75);
    if (res.grade === 'sour') g.barMiss++; else if (res.points) g.barOk++;
  } else {
    engine.playLead(midi, { vel: velocity });
  }
}

const gradeColour = (g) => ({ perfect: '#ffe83a', great: '#7dff4a', good: '#2ff3e0', sweet: '#ff3fa4', ok: '#d9b8ff', sour: '#ff4d6d', miss: '#ff4d6d' }[g] || '#fff');

let raf = 0;
function frame() {
  raf = requestAnimationFrame(frame);
  const g = game;
  if (!g || g.paused) return;
  const t = engine.songTime();
  const level = g.level;

  if (!g.over) {
    for (const m of g.run.update(t)) {
      stage.miss(m);
      engine.thud();
      g.barMiss++;
    }
    if (g.run.dead) return gameOver();
  }

  const bar = Math.max(0, Math.floor(t / (level.beatSec * BEATS_PER_BAR)));
  const b = level.bars[Math.min(bar, level.bars.length - 1)];
  if (bar !== g.bar && t >= 0) {
    g.bar = bar;
    onBar(b);
  }

  const groove = g.run.groove;
  if (groove !== g.groove) {
    if (groove === FEVER && g.groove < FEVER && g.groove >= 0) {
      engine.riser();
      banner('Fever!', 'Score ×8');
    }
    g.groove = groove;
    engine.groove = groove;
    $('groovePips').querySelectorAll('.pip').forEach((p, i) => p.classList.toggle('on', i <= groove));
  }
  engine.setLife(g.run.life / LIFE_MAX);
  hud(g, t);
  stage.draw({ t, run: g.run, groove, life: g.run.life / LIFE_MAX, section: b.type, bar });
}

function onBar(b) {
  const g = game;
  // The practice log, a bar at a time (one write per bar, not per note).
  if (g.barOk || g.barMiss) {
    track('groove', { n: g.barOk + g.barMiss, ok: g.barOk, miss: g.barMiss, maxGap: 20000 });
    g.barOk = 0;
    g.barMiss = 0;
  }
  if (b.type !== g.section) {
    g.section = b.type;
    const text = SECTION_BANNER[b.type];
    if (text) banner(text[0], b.type === 'solo' ? `Improvise in ${g.level.keyName}` : text[1]);
    paintScale(g.level, b.type === 'solo');
  }
  if (b.type === 'intro' && b.inSection === 1) banner('3 · 2 · 1', 'Here we go');
}

function hud(g, t) {
  const r = g.run;
  const h = g.hud;
  if (h.score !== r.score) $('score').textContent = (h.score = r.score).toLocaleString('en');
  if (h.combo !== r.combo) {
    const up = r.combo > (h.combo || 0);
    $('comboNum').textContent = h.combo = r.combo;
    if (up) {
      const c = $('combo');
      c.classList.remove('pop');
      void c.offsetWidth;
      c.classList.add('pop');
    }
    const m = multiplier(r.combo);
    $('mult').textContent = `×${m}`;
    $('mult').classList.toggle('fever', r.groove >= FEVER);
  }
  if (h.life !== r.life) {
    h.life = r.life;
    $('lifeFill').style.width = `${r.life}%`;
    $('lifeFill').classList.toggle('low', r.life < 30);
  }
  const bar = Math.max(0, Math.min(g.level.bars.length - 1, Math.floor(t / (g.level.beatSec * BEATS_PER_BAR))));
  const chord = g.level.bars[bar].chord.name;
  if (h.chord !== chord) $('chordName').textContent = h.chord = chord;
  const p = Math.max(0, Math.min(1, t / (g.level.totalBars * BEATS_PER_BAR * g.level.beatSec)));
  $('progressFill').style.width = `${(p * 100).toFixed(1)}%`;
}

let bannerTimer = 0;
function banner(title, sub) {
  const el = $('banner');
  el.innerHTML = `${title}${sub ? `<small>${sub}</small>` : ''}`;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.remove('show'), 2300);
}

// ---- Pause ----

function pause() {
  if (!game || game.over || game.paused) return;
  game.paused = true;
  engine.ctx?.suspend();
  $('pauseVeil').hidden = false;
}

function resume() {
  if (!game || !game.paused) return;
  game.paused = false;
  engine.ctx?.resume();
  $('pauseVeil').hidden = true;
}

function quit() {
  if (game) {
    game.over = true;
    engine.stop();
    engine.ctx?.resume();
  }
  $('pauseVeil').hidden = true;
  cancelAnimationFrame(raf);
  game = null;
  renderMap();
  show('viewMap');
}

$('pauseBtn').addEventListener('click', pause);
$('resumeBtn').addEventListener('click', resume);
$('quitBtn').addEventListener('click', quit);
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || document.body.dataset.view !== 'viewGame') return;
  if (game?.paused) resume(); else pause();
});
// Leaving the tab pauses the song, so you do not come back to a game over.
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ---- End ----

function gameOver() {
  const g = game;
  g.over = true;
  engine.tapeStop();
  stage.shake = 0.6;
  banner('Groove lost', 'The Silence wins this round');
  setTimeout(() => { if (game === g) result(g); }, 1800);
}

function finish() {
  const g = game;
  if (!g || g.over) return;
  g.over = true;
  result(g);
}

function result(g) {
  cancelAnimationFrame(raf);
  const s = g.run.summary();
  const id = g.id;
  const prevBest = progress.best[id] || 0;
  if (s.alive) {
    progress.stars[id] = Math.max(progress.stars[id] || 0, s.stars);
    progress.best[id] = Math.max(prevBest, s.score);
    write(LS.progress, progress);
  }
  if (g.barOk || g.barMiss) track('groove', { n: g.barOk + g.barMiss, ok: g.barOk, miss: g.barMiss, maxGap: 20000 });
  logRun('groove', {
    stage: id, score: s.score, accuracy: Math.round(s.accuracy * 1000) / 1000,
    stars: s.stars, rank: s.rank, alive: s.alive, maxCombo: s.maxCombo,
    ms: Date.now() - g.startedAt,
  });

  const { world, stage: st } = findStage(id);
  const idx = world.stages.findIndex((x) => x.id === id);
  const next = world.stages[idx + 1];
  const nextOpen = next && stageUnlocked(world, idx + 1);

  $('resultCard').classList.toggle('dead', !s.alive);
  $('resultKicker').textContent = s.alive ? 'Stage clear' : 'Groove lost';
  $('resultTitle').textContent = `${id} · ${st.name}`;
  $('resultRank').textContent = s.rank;
  $('resultStars').innerHTML = starsHtml(s.stars);
  const c = s.counts;
  const isBest = s.alive && s.score > prevBest && prevBest > 0;
  $('resultFacts').innerHTML = `
    <dt>Score</dt><dd class="${isBest ? 'best' : ''}">${s.score.toLocaleString('en')}${isBest ? ' · best!' : ''}</dd>
    <dt>Accuracy</dt><dd>${Math.round(s.accuracy * 100)}%</dd>
    <dt>Best combo</dt><dd>${s.maxCombo}</dd>
    <dt>Funky · Groovy · OK</dt><dd>${c.perfect} · ${c.great} · ${c.good}</dd>
    <dt>Missed · Sour</dt><dd>${c.miss} · ${c.wrong}</dd>
    <dt>Solo notes</dt><dd>${c.sweet + c.ok}${c.sweet ? ` (${c.sweet} sweet)` : ''}</dd>`;

  // Each action has a key: play it on the piano, or click.
  const actions = [
    { pc: 0, label: 'Again', run: () => startStage(id) },
    ...(nextOpen ? [{ pc: 2, label: 'Next stage', run: () => startStage(next.id) }] : []),
    { pc: 7, label: 'Map', ghost: true, run: () => { renderMap(); show('viewMap'); } },
  ];
  resultKeys = Object.fromEntries(actions.map((a) => [a.pc, a.run]));
  $('resultActions').innerHTML = actions.map((a, i) => `<button type="button" class="funk-btn${a.ghost ? ' ghosty' : ''}" data-i="${i}">${a.label}<kbd>${noteLabel(a.pc)}</kbd></button>`).join('');
  $('resultActions').onclick = (e) => {
    const b = e.target.closest('button');
    if (b) actions[Number(b.dataset.i)].run();
  };
  game = null;
  show('viewResult');
}

// ---- Boot ----

renderMap();
show('viewMap');
if (params.has('keys')) {
  attachComputerKeyboard({ onNoteOn, onNoteOff });
  midiStatus({ state: 'connected', names: ['Computer keyboard (dev)'] });
} else if (read(LS.midi, false)) {
  connectMidi({ onNoteOn, onNoteOff, onStatus: midiStatus });
} else {
  midiStatus({ state: 'off', names: [] });
}

// ?debug exposes hooks for automated tests.
if (params.has('debug')) {
  window.__groove = { engine, get game() { return game; }, get stage() { return stage; }, onNoteOn, onNoteOff, startStage, finish };
}
