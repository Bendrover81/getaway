// ---------------------------------------------------------------------------
// bindings.js  -  Keyboard bindings saved per player in localStorage.
//
// Every action has one primary key. A few defaults also keep a second key
// (Shift turbo, Esc pause, 1/2/4 for the old gear row) until something else
// claims that key. Two actions never share a key.
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'getaway.controls';

export const ACTIONS = [
  { id: 'gas', label: 'Gas', def: 'UP' },
  { id: 'brake', label: 'Brake', def: 'DOWN' },
  { id: 'left', label: 'Steer left', def: 'LEFT' },
  { id: 'right', label: 'Steer right', def: 'RIGHT' },
  { id: 'drift', label: 'Drift', def: 'SPACE' },
  { id: 'oil', label: 'Oil', def: 'A' },
  { id: 'spikes', label: 'Spikes', def: 'S' },
  { id: 'turbo', label: 'Turbo', def: 'D' },
  { id: 'gun', label: 'Gun', def: 'F' },
  { id: 'pause', label: 'Pause', def: 'P' },
  { id: 'restart', label: 'Restart', def: 'Y' },
  { id: 'mute', label: 'Mute', def: 'M' },
];

// Extra default keys. Dropped automatically if any primary binding takes them.
const EXTRAS = {
  turbo: ['SHIFT'],
  pause: ['ESC'],
  oil: ['ONE'],
  spikes: ['TWO'],
  gun: ['FOUR'],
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

const listeners = new Set();
let menus = 0;
let capturing = false;

function readRaw() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); } catch (e) { return {}; }
}

function defaults() {
  const map = {};
  for (const a of ACTIONS) map[a.id] = a.def;
  return map;
}

export function loadBindings() {
  const raw = readRaw();
  const map = {};
  const used = new Set();
  for (const a of ACTIONS) {
    let key = ALLOWED.has(raw[a.id]) ? raw[a.id] : a.def;
    if (used.has(key)) key = a.def;
    if (used.has(key)) key = a.def;
    used.add(key);
    map[a.id] = key;
  }
  return map;
}

function save(map) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(map)); } catch (e) { /* private mode */ }
  for (const fn of listeners) fn(map);
}

export function onBindingsChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function primaryKey(id) {
  return loadBindings()[id];
}

export function keyLabel(code) {
  if (!code) return '—';
  return SHORT[code] || code;
}

export function keysFor(id) {
  const map = loadBindings();
  const taken = new Set(Object.values(map));
  const primary = map[id];
  const extras = (EXTRAS[id] || []).filter((k) => k !== primary && !taken.has(k));
  return [primary, ...extras];
}

export function bindingLabel(id) {
  return keysFor(id).map(keyLabel).join(' / ');
}

export function isPrimary(code) {
  return Object.values(loadBindings()).includes(code);
}

/**
 * Bind `code` to `id`. Rejects reserved modifiers and keys already used as
 * another action's primary. Taking a default extra (Shift, Esc, 1/2/4) just
 * removes that extra from the old action.
 */
export function setBinding(id, code) {
  if (!ALLOWED.has(code) || RESERVED.has(code)) return { ok: false, reason: 'reserved' };
  const map = loadBindings();
  for (const a of ACTIONS) {
    if (a.id !== id && map[a.id] === code) return { ok: false, reason: 'duplicate', other: a.label };
  }
  map[id] = code;
  save(map);
  return { ok: true };
}

export function resetBindings() {
  const map = defaults();
  save(map);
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
export function setCapturing(on) { capturing = !!on; }
export function menuIsOpen() { return menus > 0 || capturing; }

export function controlsHint() {
  const k = (id) => keyLabel(primaryKey(id));
  return `${k('left')} ${k('gas')} ${k('right')} ${k('brake')} drive    ${k('drift')} drift    ${k('oil')} oil    ${k('spikes')} spikes    ${k('turbo')} turbo    ${k('gun')} gun (hold)    ${k('pause')} pause    ${k('mute')} mute    ${k('restart')} restart`;
}
