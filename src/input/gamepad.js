// ---------------------------------------------------------------------------
// gamepad.js  -  Web Gamepad API polling. Never throws when no pad is
// connected or when the API is missing (Node tests, older browsers).
// Analog values become booleans after a deadzone so the sim bitmask stays
// discrete and deterministic.
// ---------------------------------------------------------------------------
import { padsFor } from './bindings.js';

export const STICK_DEADZONE = 0.22;
export const TRIGGER_THRESHOLD = 0.45;

const EMPTY = {
  connected: false,
  throttle: false,
  brake: false,
  left: false,
  right: false,
  handbrake: false,
  turbo: false,
  oil: false,
  spikes: false,
  gun: false,
  pause: false,
  restart: false,
  mute: false,
  gas: false,
  buttons: [],
  axes: [0, 0],
};

export function applyDeadzone(value, deadzone = STICK_DEADZONE) {
  const v = Number(value) || 0;
  const dz = Math.max(0, Math.min(0.95, Number(deadzone) || 0));
  if (Math.abs(v) < dz) return 0;
  const sign = v < 0 ? -1 : 1;
  return sign * ((Math.abs(v) - dz) / (1 - dz));
}

function buttonDown(pad, index) {
  if (!pad || index == null) return false;
  const b = pad.buttons && pad.buttons[index];
  if (!b) return false;
  if (typeof b === 'object') return !!(b.pressed || (b.value || 0) >= TRIGGER_THRESHOLD);
  return !!b;
}

function axis(pad, i) {
  const v = pad?.axes?.[i];
  return Number.isFinite(v) ? v : 0;
}

export function listGamepads(source) {
  try {
    const getter = source || (typeof navigator !== 'undefined' ? navigator.getGamepads : null);
    if (typeof getter !== 'function') return [];
    const raw = getter.call(source ? undefined : navigator) || [];
    return Array.from(raw).filter((p) => p && p.connected !== false);
  } catch (e) {
    return [];
  }
}

export function firstPad(source) {
  const pads = listGamepads(source);
  return pads.find((p) => p.mapping === 'standard') || pads[0] || null;
}

function held(id, pad) {
  return padsFor(id).some((btn) => buttonDown(pad, btn));
}

/** Read the current pad into a discrete action snapshot. */
export function pollGamepad(source, deadzone = STICK_DEADZONE) {
  try {
    const pad = firstPad(source);
    if (!pad) return { ...EMPTY, buttons: [], axes: [0, 0] };
    const lx = applyDeadzone(axis(pad, 0), deadzone);
    const ly = applyDeadzone(axis(pad, 1), deadzone);
    const buttons = [];
    const n = Math.min(16, pad.buttons?.length || 0);
    for (let i = 0; i < n; i++) buttons[i] = buttonDown(pad, i);

    const left = lx < 0 || held('left', pad);
    const right = lx > 0 || held('right', pad);
    const gas = ly < 0 || held('gas', pad);
    const brake = ly > 0 || held('brake', pad);
    return {
      connected: true,
      throttle: gas && !brake,
      gas,
      brake,
      left,
      right,
      handbrake: held('drift', pad),
      turbo: held('turbo', pad),
      oil: held('oil', pad),
      spikes: held('spikes', pad),
      gun: held('gun', pad),
      pause: held('pause', pad),
      restart: held('restart', pad),
      mute: held('mute', pad),
      buttons,
      axes: [lx, ly],
      id: pad.id || 'controller',
    };
  } catch (e) {
    return { ...EMPTY, buttons: [], axes: [0, 0] };
  }
}

export function pressedPadButton(padState) {
  const buttons = padState?.buttons || [];
  for (let i = 0; i < buttons.length; i++) {
    if (buttons[i]) return i;
  }
  return null;
}

export function emptyPadState() {
  return { ...EMPTY, buttons: [], axes: [0, 0] };
}
