// ---------------------------------------------------------------------------
// runtime.js  -  Gamepad connect toasts, edge detection, and a shared poll
// used by title, play, and the controls menu. Safe in Node / headless.
// ---------------------------------------------------------------------------
import { pollGamepad, emptyPadState, pressedPadButton } from './gamepad.js';
import { menuIsOpen } from './bindings.js';

const listeners = new Set();
let started = false;
let last = emptyPadState();
let prevButtons = [];
let toastEl = null;
let toastTimer = 0;
let raf = 0;

function ensureToast() {
  if (typeof document === 'undefined') return null;
  if (toastEl) return toastEl;
  toastEl = document.createElement('div');
  toastEl.id = 'pad-toast';
  toastEl.setAttribute('role', 'status');
  document.body.appendChild(toastEl);
  return toastEl;
}

export function showPadToast(text) {
  const el = ensureToast();
  if (!el) return;
  el.textContent = text;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.classList.remove('show'); }, 2200);
}

function onConnect() {
  last = pollGamepad();
  showPadToast('Controller connected');
}

function onDisconnect() {
  last = pollGamepad();
  showPadToast(last.connected ? 'Controller changed' : 'Controller disconnected');
}

function tick() {
  const next = pollGamepad();
  const pressed = [];
  const buttons = next.buttons || [];
  for (let i = 0; i < Math.max(buttons.length, prevButtons.length); i++) {
    if (buttons[i] && !prevButtons[i]) pressed.push(i);
  }
  prevButtons = buttons.slice();
  last = next;
  for (const fn of listeners) {
    try { fn(next, pressed); } catch (e) { /* never break the frame */ }
  }
  if (typeof requestAnimationFrame === 'function') raf = requestAnimationFrame(tick);
}

export function startInputRuntime() {
  if (started) return;
  started = true;
  if (typeof window === 'undefined') return;
  try {
    window.addEventListener('gamepadconnected', onConnect);
    window.addEventListener('gamepaddisconnected', onDisconnect);
  } catch (e) { /* ignore */ }
  if (typeof requestAnimationFrame === 'function') raf = requestAnimationFrame(tick);
}

export function stopInputRuntime() {
  started = false;
  if (typeof cancelAnimationFrame === 'function' && raf) cancelAnimationFrame(raf);
  raf = 0;
}

export function currentPad() {
  return last || emptyPadState();
}

export function onPadFrame(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function padCaptureButton() {
  if (!menuIsOpen()) return null;
  return pressedPadButton(last);
}

export function padWasPressed(action, pressedButtons) {
  const state = last;
  if (!state) return false;
  if (action === 'pause') return !!state.pause && pressedButtons?.some((b) => b === 9 || state.buttons[b]);
  return false;
}
