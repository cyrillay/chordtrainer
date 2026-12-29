// Notes from a MIDI keyboard, the computer keyboard or the on-screen piano.
import { isBlack, whitePos } from './util.js';

// Two rows, two octaves: Z row = C3 up, Q row = C4 up (by position, so AZERTY works).
const LOW = ['KeyZ', 'KeyS', 'KeyX', 'KeyD', 'KeyC', 'KeyV', 'KeyG', 'KeyB', 'KeyH', 'KeyN', 'KeyJ', 'KeyM'];
const HIGH = ['KeyQ', 'Digit2', 'KeyW', 'Digit3', 'KeyE', 'KeyR', 'Digit5', 'KeyT', 'Digit6', 'KeyY', 'Digit7', 'KeyU', 'KeyI', 'Digit9', 'KeyO', 'Digit0', 'KeyP'];
const CODES = new Map([...LOW.map((c, i) => [c, 48 + i]), ...HIGH.map((c, i) => [c, 60 + i])]);
const AZERTY = { KeyQ: 'A', KeyW: 'Z', KeyA: 'Q', KeyZ: 'W', KeyM: ',' };
export const keyLabels = new Map();
let layout = 'QWERTY';
export const currentLayout = () => layout;
export function setLayout(name) { layout = name; for (const [c, n] of CODES) keyLabels.set(n, (name === 'AZERTY' && AZERTY[c]) || c.replace(/Key|Digit/, '')); }

// The keys are read by position, so only the printed letters depend on the
// layout. First guess: the last one used, then the browser's languages and
// time zone. A real key press then settles it.
export function guessLayout({ saved, languages = [], zone = '' } = {}) {
  if (saved === 'AZERTY' || saved === 'QWERTY') return saved;
  return languages.some((l) => /^fr(-(FR|BE))?$/i.test(l)) || /Europe\/(Paris|Brussels)/.test(zone) ? 'AZERTY' : 'QWERTY';
}
export function layoutFromKey(code, key) {
  const k = (key || '').toUpperCase(), a = { KeyQ: 'A', KeyW: 'Z', KeyA: 'Q', KeyZ: 'W' }[code];
  return !a ? null : k === a ? 'AZERTY' : k === code[3] ? 'QWERTY' : null;
}
setLayout('QWERTY');

export class Input {
  constructor({ on, off, pedal, status, onLayout }) {
    Object.assign(this, { on, off, pedal, status });
    const use = (name) => { if (name && name !== layout) { setLayout(name); onLayout(name); } }; this.typed = new Map(); this.midi = false;
    navigator.keyboard?.getLayoutMap?.().then((m) => use(layoutFromKey('KeyQ', m.get('KeyQ')))).catch(() => {});
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      use(layoutFromKey(e.code, e.key));
      if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) this.pedal(true); return; }
      const n = CODES.get(e.code); if (n === undefined || e.repeat || this.typed.has(e.code)) return;
      e.preventDefault(); this.typed.set(e.code, n); this.on(n, e.shiftKey ? 22 : 64, 'keys');
    });
    addEventListener('keyup', (e) => {
      if (e.code === 'Space') { this.pedal(false); return; }
      const n = this.typed.get(e.code); if (n !== undefined) { this.typed.delete(e.code); this.off(n); }
    });
    addEventListener('blur', () => { for (const n of this.typed.values()) this.off(n); this.typed.clear(); this.pedal(false); });
  }
  async connect() {
    if (!navigator.requestMIDIAccess) return this.status('unsupported');
    let access; try { access = await navigator.requestMIDIAccess(); } catch { return this.status('denied'); }
    const attach = () => {
      const names = []; access.inputs.forEach((i) => { names.push(i.name || 'MIDI keyboard'); i.onmidimessage = (e) => this.message(e.data); });
      this.midi = names.length > 0; this.status(this.midi ? 'on' : 'none', names.join(' · '));
    };
    access.onstatechange = attach; attach(); setTimeout(attach, 500); return undefined;
  }
  message([s, a, b]) {
    const c = s & 0xf0;
    if (c === 0x90 && b > 0) this.on(a, b, 'midi'); else if (c === 0x80 || c === 0x90) this.off(a); else if (c === 0xb0 && a === 64) this.pedal(b >= 64);
  }
}

// The on-screen piano: shows held notes and coloured hints, and can be played
// by touch. Lower on the key is louder.
export function pianoLayout([lo, hi], w, h) {
  const a = whitePos(lo), kw = w / (whitePos(hi) + 1 - a), keys = [];
  for (let n = lo; n <= hi; n++) if (!isBlack(n)) keys.push({ n, x: (whitePos(n) - a) * kw, w: kw, h });
  for (let n = lo; n <= hi; n++) if (isBlack(n)) keys.push({ n, x: (whitePos(n) - a + 0.1) * kw, w: kw * 0.62, h: h * 0.62, black: true });
  return keys;
}
export function drawPiano(g, w, h, range, held, tint, showKeys) {
  g.fillStyle = '#15110f'; g.fillRect(0, 0, w, h);
  for (const k of pianoLayout(range, w, h)) {
    const on = held.get(k.n), t = tint?.(k.n), y = on ? 3 : 0;
    g.fillStyle = k.black ? '#1c1a1d' : '#f6f1e6'; g.beginPath(); g.roundRect(k.x + 0.75, y, k.w - 1.5, k.h - 3 - (on ? 0 : 3), [0, 0, 5, 5]); g.fill();
    if (on || t) { g.globalAlpha = on ? 0.95 : k.black ? 0.8 : 0.5; g.fillStyle = on?.color || t?.color || '#ffb52e'; g.fill(); g.globalAlpha = 1; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; const cx = k.x + k.w / 2, fs = Math.min(15, k.w * (k.black ? 0.55 : 0.42));
    if (t?.label) { g.font = `700 ${fs}px "Josefin Sans", sans-serif`; g.fillStyle = k.black ? '#fff' : '#1b1512'; g.fillText(t.label, cx, k.h - fs * 2.5); }
    if (showKeys && keyLabels.has(k.n)) { g.font = `600 ${fs * 0.9}px "Josefin Sans", sans-serif`; g.fillStyle = k.black ? '#e6dfd3' : '#574d43'; g.fillText(keyLabels.get(k.n), cx, k.h - fs * 1.1); }
  }
}
