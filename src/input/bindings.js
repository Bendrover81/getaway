// ---------------------------------------------------------------------------
// bindings.js  -  Keyboard and controller bindings saved per player.
//
// Every action has one primary key. A few defaults also keep a second key
// (Shift turbo, Esc pause, 1/2/4 for the old gear row) until something else
// claims that key. Two actions never share a key: picking a used key swaps
// the two actions so neither is left unbound.
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'getaway.controls';
const PAD_STORAGE_KEY = 'getaway.controls.pad';

export const ACTIONS = [
  { id: 'gas', label: 'Gas', def: 'UP', pad: 12 },
  { id: 'brake', label: 'Brake', def: 'DOWN', pad: 6 },
  { id: 'left', label: 'Steer left', def: 'LEFT', pad: 14 },
  { id: 'right', label: 'Steer right', def: 'RIGHT', pad: 15 },
  { id: 'drift', label: 'Drift', def: 'SPACE', pad: 0 },
  { id: 'oil', label: 'Oil', def: 'A', pad: 2 },
  { id: 'turbo', label: 'Turbo', def: 'D', pad: 5 },
  { id: 'gun', label: 'Gun (hold)', def: 'F', pad: 4 },
  { id: 'pause', label: 'Pause', def: 'P', pad: 9 },
  { id: 'restart', label: 'Restart', def: 'Y', pad: 8 },
  { id: 'mute', label: 'Mute', def: 'M', pad: null },
  { id: 'radio', label: 'Radio', def: 'R', pad: null },
];

// Extra default keys. Dropped automatically if any primary binding takes them.
const EXTRAS = {
  turbo: ['SHIFT'],
  pause: ['ESC'],
  oil: ['ONE'],
  gun: ['FOUR'],
};

// Extra default controller buttons. Same rule as extra keys.
const PAD_EXTRAS = {
  brake: [1, 13],
  turbo: [7],
};

const RESERVED = new Set(['CTRL', 'ALT', 'META']);

const SPECIAL = {
  ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT',
  Space: 'SPACE', Escape: 'ESC', Enter: 'ENTER', Tab: 'TAB', Backspace: 'BACKSPACE',
  ShiftLeft: 'SHIFT', ShiftRight: 'SHIFT',
};

const DIGITS = ['ZERO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE'];

const ALLOWED = new Set([
  ...ACTIONS.map((a) => a.def),
  'SHIFT', 'ESC', 'ENTER', 'TAB', 'BACKSPACE',
  ...DIGITS,
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
]);

const SHORT = {
  UP: '↑', DOWN: '↓', LEFT: '←', RIGHT: '→',
  SPACE: 'SPACE', ESC: 'ESC', SHIFT: 'SHIFT', ENTER: 'ENTER', TAB: 'TAB', BACKSPACE: 'BKSP',
  ZERO: '0', ONE: '1', TWO: '2', THREE: '3', FOUR: '4',
  FIVE: '5', SIX: '6', SEVEN: '7', EIGHT: '8', NINE: '9',
};

export const PAD_BUTTONS = {
  0: 'A', 1: 'B', 2: 'X', 3: 'Y',
  4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT',
  8: 'BACK', 9: 'START', 10: 'LS', 11: 'RS',
  12: 'D-UP', 13: 'D-DOWN', 14: 'D-LEFT', 15: 'D-RIGHT',
};

const listeners = new Set();
let menus = 0;
let capturing = false;

function readRaw(key) {
  try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) { return {}; }
}

function defaults() {
  const map = {};
  for (const a of ACTIONS) map[a.id] = a.def;
  return map;
}

function padDefaults() {
  const map = {};
  for (const a of ACTIONS) map[a.id] = a.pad;
  return map;
}

function validPad(n) {
  return Number.isInteger(n) && n >= 0 && n <= 15;
}

export function loadBindings() {
  const raw = readRaw(STORAGE_KEY);
  const map = {};
  const used = new Set();
  for (const a of ACTIONS) {
    let key = ALLOWED.has(raw[a.id]) ? raw[a.id] : a.def;
    if (used.has(key)) key = a.def;
    if (used.has(key)) {
      key = [...ALLOWED].find((k) => !used.has(k) && !RESERVED.has(k)) || a.def;
    }
    used.add(key);
    map[a.id] = key;
  }
  return map;
}

export function loadPadBindings() {
  const raw = readRaw(PAD_STORAGE_KEY);
  const map = {};
  const used = new Set();
  for (const a of ACTIONS) {
    let btn = raw[a.id] === null ? null : (validPad(raw[a.id]) ? raw[a.id] : a.pad);
    if (btn != null && used.has(btn)) btn = a.pad;
    if (btn != null && used.has(btn)) btn = null;
    if (btn != null) used.add(btn);
    map[a.id] = btn;
  }
  return map;
}

function save(map) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(map)); } catch (e) { /* private mode */ }
  notify();
}

function savePad(map) {
  try { localStorage.setItem(PAD_STORAGE_KEY, JSON.stringify(map)); } catch (e) { /* private mode */ }
  notify();
}

function notify() {
  const map = loadBindings();
  for (const fn of listeners) fn(map);
}

export function onBindingsChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function primaryKey(id) {
  return loadBindings()[id];
}

export function primaryPad(id) {
  return loadPadBindings()[id];
}

export function keyLabel(code) {
  if (!code) return '—';
  return SHORT[code] || code;
}

export function padLabel(btn) {
  if (btn == null || btn === '') return '—';
  return PAD_BUTTONS[btn] || `B${btn}`;
}

export function keysFor(id) {
  const map = loadBindings();
  const taken = new Set(Object.values(map));
  const primary = map[id];
  const extras = (EXTRAS[id] || []).filter((k) => k !== primary && !taken.has(k));
  return [primary, ...extras];
}

export function padsFor(id) {
  const map = loadPadBindings();
  const taken = new Set(Object.values(map).filter((v) => v != null));
  const primary = map[id];
  const extras = (PAD_EXTRAS[id] || []).filter((b) => b !== primary && !taken.has(b));
  const out = [];
  if (primary != null) out.push(primary);
  out.push(...extras);
  return out;
}

export function bindingLabel(id) {
  const keys = keysFor(id).map(keyLabel).join(' / ');
  const pads = padsFor(id).map(padLabel);
  return pads.length ? `${keys}  ·  ${pads.join(' / ')}` : keys;
}

export function hudBindingLabel(id) {
  const key = keyLabel(primaryKey(id));
  const pad = primaryPad(id);
  return pad == null ? key : `${key}·${padLabel(pad)}`;
}

export function keyBindingLabel(id) {
  return keysFor(id).map(keyLabel).join(' / ');
}

export function padBindingLabel(id) {
  const pads = padsFor(id).map(padLabel);
  return pads.length ? pads.join(' / ') : '—';
}

export function isPrimary(code) {
  return Object.values(loadBindings()).includes(code);
}

function ownerOfKey(map, code, exceptId) {
  for (const a of ACTIONS) {
    if (a.id !== exceptId && map[a.id] === code) return a.id;
  }
  return null;
}

function ownerOfPad(map, btn, exceptId) {
  for (const a of ACTIONS) {
    if (a.id !== exceptId && map[a.id] === btn) return a.id;
  }
  return null;
}

/**
 * Bind `code` to `id`. Reserved modifiers are refused. If another action
 * already owns the key, the two actions swap so neither is left unbound.
 */
export function setBinding(id, code) {
  if (!ACTIONS.some((a) => a.id === id)) return { ok: false, reason: 'unknown' };
  if (!ALLOWED.has(code) || RESERVED.has(code)) return { ok: false, reason: 'reserved' };
  const map = loadBindings();
  const prev = map[id];
  if (prev === code) return { ok: true, swapped: null };
  const other = ownerOfKey(map, code, id);
  map[id] = code;
  if (other) map[other] = prev;
  save(map);
  return { ok: true, swapped: other };
}

export function setPadBinding(id, btn) {
  if (!ACTIONS.some((a) => a.id === id)) return { ok: false, reason: 'unknown' };
  if (btn != null && !validPad(btn)) return { ok: false, reason: 'reserved' };
  const map = loadPadBindings();
  const prev = map[id];
  if (prev === btn) return { ok: true, swapped: null };
  const other = btn == null ? null : ownerOfPad(map, btn, id);
  map[id] = btn;
  if (other) map[other] = prev;
  savePad(map);
  return { ok: true, swapped: other };
}

export function resetBindings() {
  const map = defaults();
  save(map);
  savePad(padDefaults());
  return map;
}

export function resetPadBindings() {
  const map = padDefaults();
  savePad(map);
  return map;
}

export function codeFromEvent(e) {
  if (!e || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return null;
  if (e.code && SPECIAL[e.code]) return SPECIAL[e.code];
  if (e.code && /^Key[A-Z]$/.test(e.code)) return e.code.slice(3);
  if (e.code && /^Digit[0-9]$/.test(e.code)) return DIGITS[Number(e.code.slice(5))];
  if (e.code === 'BracketRight' || e.key === ']') return 'BracketRight';
  return null;
}

export function matchesAction(id, e) {
  const code = codeFromEvent(e);
  if (!code) return false;
  return keysFor(id).includes(code);
}

export function pushMenu() { menus += 1; }
export function popMenu() { menus = Math.max(0, menus - 1); }
export function resetMenuStack() { menus = 0; capturing = false; }
export function menuDepth() { return menus; }
export function setCapturing(on) { capturing = !!on; }
export function menuIsOpen() { return menus > 0 || capturing; }

export function controlsHint() {
  const k = (id) => keyLabel(primaryKey(id));
  return `${k('left')} ${k('gas')} ${k('right')} ${k('brake')} drive    ${k('drift')} drift    ${k('oil')} oil    ${k('turbo')} turbo    ${k('gun')} gun (hold)    ${k('pause')} pause    ${k('mute')} mute    ${k('radio')} radio    ${k('restart')} restart`;
}
