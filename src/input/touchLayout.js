// ---------------------------------------------------------------------------
// touchLayout.js  -  On-screen button positions as viewport percentages.
// Portrait and landscape are stored separately so rotating the phone keeps
// both custom layouts. Positions are clamped so a button cannot leave the
// visible viewport.
// ---------------------------------------------------------------------------

export const TOUCH_LAYOUT_KEY = 'getaway.touchLayout';
export const TOUCH_PREF_KEY = 'getaway.touchControls';

export const TOUCH_PARTS = [
  { id: 'steer', label: 'STEER', w: 0.24, h: 0.20 },
  { id: 'drift', label: 'DRIFT', w: 0.12, h: 0.12 },
  { id: 'brake', label: 'BRAKE', w: 0.12, h: 0.12 },
  { id: 'gas', label: 'GAS', w: 0.12, h: 0.12 },
  { id: 'turbo', label: 'TURBO', w: 0.12, h: 0.12 },
  { id: 'gun', label: 'GUN', w: 0.12, h: 0.12 },
  { id: 'oil', label: 'OIL', w: 0.12, h: 0.12 },
  { id: 'pause', label: 'PAUSE', w: 0.11, h: 0.07 },
];

const DEFAULTS = {
  landscape: {
    steer: { x: 0.14, y: 0.82 },
    brake: { x: 0.14, y: 0.60 },
    gas: { x: 0.93, y: 0.62 },
    drift: { x: 0.33, y: 0.72 },
    oil: { x: 0.70, y: 0.62 },
    turbo: { x: 0.93, y: 0.46 },
    gun: { x: 0.93, y: 0.34 },
    pause: { x: 0.94, y: 0.07 },
  },
  portrait: {
    steer: { x: 0.20, y: 0.88 },
    brake: { x: 0.20, y: 0.68 },
    gas: { x: 0.82, y: 0.56 },
    drift: { x: 0.40, y: 0.88 },
    oil: { x: 0.58, y: 0.80 },
    turbo: { x: 0.82, y: 0.88 },
    gun: { x: 0.82, y: 0.72 },
    pause: { x: 0.88, y: 0.07 },
  },
};

export function orientationOf(width, height) {
  const w = Number(width) || 0;
  const h = Number(height) || 0;
  return h > w ? 'portrait' : 'landscape';
}

export function partSize(id) {
  return TOUCH_PARTS.find((p) => p.id === id) || { w: 0.12, h: 0.12 };
}

export function clamp01(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0.5;
  return Math.max(0, Math.min(1, v));
}

/** Keep the whole button inside the viewport. `w`/`h` are fractions of the viewport. */
export function clampButton(pos, size, viewport) {
  const vw = Math.max(1, Number(viewport?.width) || 1);
  const vh = Math.max(1, Number(viewport?.height) || 1);
  const bw = Math.max(8, (size?.w || 0.12) * vw) + 8;
  const bh = Math.max(8, (size?.h || 0.12) * vh) + 8;
  const halfW = Math.min(0.49, (bw / 2) / vw);
  const halfH = Math.min(0.49, (bh / 2) / vh);
  return {
    x: Math.max(halfW, Math.min(1 - halfW, clamp01(pos?.x))),
    y: Math.max(halfH, Math.min(1 - halfH, clamp01(pos?.y))),
  };
}

export function defaultLayout(orientation = 'landscape') {
  const src = DEFAULTS[orientation] || DEFAULTS.landscape;
  const out = {};
  for (const part of TOUCH_PARTS) out[part.id] = { ...src[part.id] };
  return out;
}

function readStore() {
  try { return JSON.parse(localStorage.getItem(TOUCH_LAYOUT_KEY) || '{}'); } catch (e) { return {}; }
}

function writeStore(data) {
  try { localStorage.setItem(TOUCH_LAYOUT_KEY, JSON.stringify(data)); } catch (e) { /* private mode */ }
}

function sanitizeLayout(raw, orientation, viewport) {
  const base = defaultLayout(orientation);
  const out = {};
  // Old saved layouts still have a spikes button. Drop it and keep the rest.
  const srcLayout = raw && typeof raw === 'object' ? raw : {};
  for (const part of TOUCH_PARTS) {
    const src = srcLayout[part.id] ? srcLayout[part.id] : base[part.id];
    out[part.id] = viewport
      ? clampButton(src, part, viewport)
      : { x: clamp01(src.x), y: clamp01(src.y) };
  }
  return out;
}

export function loadTouchLayout(orientation = 'landscape', viewport = null) {
  const store = readStore();
  return sanitizeLayout(store[orientation], orientation, viewport);
}

export function saveTouchLayout(orientation, layout, viewport = null) {
  const store = readStore();
  store.portrait = sanitizeLayout(store.portrait, 'portrait', orientation === 'portrait' ? viewport : null);
  store.landscape = sanitizeLayout(store.landscape, 'landscape', orientation === 'landscape' ? viewport : null);
  store[orientation] = sanitizeLayout(layout, orientation, viewport);
  writeStore(store);
  return store[orientation];
}

export function setTouchPart(orientation, id, pos, viewport = null) {
  const layout = loadTouchLayout(orientation, viewport);
  if (!layout[id]) return layout;
  layout[id] = viewport ? clampButton(pos, partSize(id), viewport) : { x: clamp01(pos.x), y: clamp01(pos.y) };
  return saveTouchLayout(orientation, layout, viewport);
}

export function resetTouchLayout(orientation = null) {
  const store = readStore();
  if (!orientation) {
    try { localStorage.removeItem(TOUCH_LAYOUT_KEY); } catch (e) { /* private mode */ }
    return { portrait: defaultLayout('portrait'), landscape: defaultLayout('landscape') };
  }
  store[orientation] = defaultLayout(orientation);
  if (!store.portrait) store.portrait = defaultLayout('portrait');
  if (!store.landscape) store.landscape = defaultLayout('landscape');
  writeStore(store);
  return store[orientation];
}

export function loadTouchPreference() {
  try {
    const v = localStorage.getItem(TOUCH_PREF_KEY);
    if (v === 'on' || v === 'off') return v;
  } catch (e) { /* private mode */ }
  return 'auto';
}

export function saveTouchPreference(value) {
  const v = value === 'on' || value === 'off' ? value : 'auto';
  try {
    if (v === 'auto') localStorage.removeItem(TOUCH_PREF_KEY);
    else localStorage.setItem(TOUCH_PREF_KEY, v);
  } catch (e) { /* private mode */ }
  return v;
}

export function detectTouchDevice() {
  try {
    if (typeof window === 'undefined') return false;
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
    if (navigator.maxTouchPoints > 0) return true;
    if ('ontouchstart' in window) return true;
  } catch (e) { /* ignore */ }
  return false;
}

export function forceTouchFromUrl(search = '') {
  try {
    const q = String(search || (typeof location !== 'undefined' ? location.search : ''));
    return /(?:^|[?&])touch(?:=1|=true|=)?(?:&|$)/.test(q);
  } catch (e) {
    return false;
  }
}

export function touchControlsEnabled(opts = {}) {
  const pref = opts.preference || loadTouchPreference();
  if (pref === 'on') return true;
  if (pref === 'off') return false;
  if (opts.force || forceTouchFromUrl(opts.search)) return true;
  if (opts.touchDevice != null) return !!opts.touchDevice;
  return detectTouchDevice();
}
