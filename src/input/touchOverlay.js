// Touch overlay visibility. Auto-hides on a touch device while a gamepad is
// actively used. The Controls menu can force the overlay on or off.
const KEY = 'getaway.touchControls';

export const TOUCH_MODES = ['auto', 'on', 'off'];

export function loadTouchMode() {
  try {
    const v = localStorage.getItem(KEY);
    if (TOUCH_MODES.includes(v)) return v;
  } catch (e) { /* private mode */ }
  return 'auto';
}

export function saveTouchMode(mode) {
  const next = TOUCH_MODES.includes(mode) ? mode : 'auto';
  try { localStorage.setItem(KEY, next); } catch (e) { /* private mode */ }
  return next;
}

export function cycleTouchMode(mode = loadTouchMode()) {
  const i = TOUCH_MODES.indexOf(mode);
  return saveTouchMode(TOUCH_MODES[(i + 1) % TOUCH_MODES.length]);
}

export function touchModeLabel(mode = loadTouchMode()) {
  if (mode === 'on') return 'TOUCH: ON';
  if (mode === 'off') return 'TOUCH: OFF';
  return 'TOUCH: AUTO';
}

/**
 * Whether the on-screen DRIFT / TURBO buttons should draw.
 * `mode` on/off overrides auto-hide. Auto hides while a pad is in use.
 */
export function touchOverlayVisible({
  touchDevice = false,
  touchForced = false,
  touchUsed = false,
  gamepadActive = false,
  mode = 'auto',
} = {}) {
  if (mode === 'off') return false;
  if (mode === 'on') return true;
  if (gamepadActive) return false;
  return !!(touchDevice || touchForced || touchUsed);
}
