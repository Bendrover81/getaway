// ---------------------------------------------------------------------------
// TouchOverlay.js  -  Viewport overlay for two-thumb driving. Buttons can be
// dragged in layout-edit mode and saved as portrait / landscape percentages.
// Auto-Gas hides the GAS pedal. Tilt hides the STEER pad. Toggle gun keeps
// a GUN ON highlight until the run pauses or ends.
// ---------------------------------------------------------------------------
import {
  TOUCH_PARTS, orientationOf, loadTouchLayout, setTouchPart, resetTouchLayout,
  touchControlsEnabled, partSize,
} from '../input/touchLayout.js';
import { mapTouchPointers } from '../input/touchMap.js';
import { applyTouchMap, clearDrivingTouch } from '../input/touchState.js';
import { gamepadActive } from '../input/gamepad.js';
import { loadTouchPreference } from '../input/touchLayout.js';
import { loadMobileGas, loadMobileSteer, loadMobileGun } from '../input/mobileControls.js';
import { updateGunToggle, gunToggleOn, mobileGunLabelText } from '../input/gunToggle.js';

const pointers = new Map();
let root = null;
let editing = false;
let drag = null;
let visible = false;
let onPause = null;
let pauseWas = false;
let layoutEditWanted = false;

function viewport() {
  return {
    width: Math.max(1, window.innerWidth || 1),
    height: Math.max(1, window.innerHeight || 1),
  };
}

function orient() {
  const v = viewport();
  return orientationOf(v.width, v.height);
}

function hiddenParts() {
  if (editing) return {};
  return {
    gas: loadMobileGas() !== 'button',
    steer: loadMobileSteer() === 'tilt',
  };
}

function ensureRoot() {
  if (root || typeof document === 'undefined') return root;
  root = document.createElement('div');
  root.id = 'touch-controls';
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  for (const part of TOUCH_PARTS) {
    const btn = document.createElement('div');
    btn.className = `tc-btn ${part.id}`;
    btn.dataset.part = part.id;
    if (part.id === 'steer') {
      btn.innerHTML = '<div class="tc-steer-half left">◀</div><div class="tc-steer-half right">▶</div><span class="tc-handle"></span>';
    } else {
      btn.innerHTML = `<span class="tc-label">${part.label}</span><span class="tc-handle"></span>`;
    }
    root.appendChild(btn);
  }
  const bar = document.createElement('div');
  bar.className = 'tc-edit-bar';
  bar.innerHTML = '<span>DRAG BUTTONS</span><button type="button" data-act="reset">RESET LAYOUT</button><button type="button" data-act="done">DONE</button>';
  bar.addEventListener('pointerdown', (e) => e.stopPropagation());
  bar.addEventListener('click', (e) => {
    const act = e.target?.dataset?.act;
    if (act === 'reset') {
      resetTouchLayout(orient());
      paint();
    } else if (act === 'done') {
      setLayoutEdit(false);
    }
  });
  root.appendChild(bar);
  root.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('resize', () => paint());
  window.addEventListener('orientationchange', () => {
    setTimeout(() => paint(), 60);
  });
  document.body.appendChild(root);
  return root;
}

function paint() {
  if (!root) return;
  const v = viewport();
  const layout = loadTouchLayout(orient(), v);
  const hidden = hiddenParts();
  for (const part of TOUCH_PARTS) {
    const el = root.querySelector(`[data-part="${part.id}"]`);
    if (!el) continue;
    const size = partSize(part.id);
    el.style.width = `${Math.round(size.w * v.width)}px`;
    el.style.height = `${Math.round(size.h * v.height)}px`;
    el.style.left = `${layout[part.id].x * 100}%`;
    el.style.top = `${layout[part.id].y * 100}%`;
    el.style.display = hidden[part.id] ? 'none' : 'flex';
    if (part.id === 'gun') {
      const label = el.querySelector('.tc-label');
      if (label) label.textContent = mobileGunLabelText();
      const on = loadMobileGun() === 'toggle' && gunToggleOn();
      el.classList.toggle('gun-on', on);
      if (!on) el.classList.remove('held');
    }
  }
}

function syncFromPointers() {
  if (editing) {
    clearDrivingTouch();
    return;
  }
  const list = [...pointers.values()];
  const mapped = mapTouchPointers(
    list,
    loadTouchLayout(orient(), viewport()),
    viewport(),
    { hidden: hiddenParts() },
  );
  mapped.gun = updateGunToggle({ held: mapped.gun, mode: loadMobileGun() });
  applyTouchMap(mapped);
  if (root) {
    for (const part of TOUCH_PARTS) {
      const el = root.querySelector(`[data-part="${part.id}"]`);
      if (!el) continue;
      const held = part.id === 'steer' ? (mapped.left || mapped.right)
        : part.id === 'drift' ? mapped.handbrake
          : part.id === 'gun' ? (loadMobileGun() === 'toggle' ? gunToggleOn() : mapped.gun)
            : part.id === 'oil' ? mapped.oil
              : part.id === 'spikes' ? mapped.spikes
                : part.id === 'gas' ? mapped.gas
                  : !!mapped[part.id];
      el.classList.toggle('held', held);
      if (part.id === 'gun') {
        const label = el.querySelector('.tc-label');
        if (label) label.textContent = mobileGunLabelText();
        el.classList.toggle('gun-on', loadMobileGun() === 'toggle' && gunToggleOn());
      }
    }
  }
  if (mapped.pause && !pauseWas && typeof onPause === 'function') onPause();
  pauseWas = !!mapped.pause;
}

function onPointerDown(e) {
  if (!visible && !editing) return;
  const partEl = e.target.closest?.('[data-part]');
  if (editing && partEl) {
    e.preventDefault();
    drag = { id: partEl.dataset.part, pointerId: e.pointerId };
    try { partEl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    return;
  }
  if (e.target.closest?.('.tc-edit-bar')) return;
  e.preventDefault();
  pointers.set(e.pointerId, { id: e.pointerId, x: e.clientX, y: e.clientY });
  syncFromPointers();
}

function onPointerMove(e) {
  if (editing && drag && drag.pointerId === e.pointerId) {
    e.preventDefault();
    const v = viewport();
    setTouchPart(orient(), drag.id, { x: e.clientX / v.width, y: e.clientY / v.height }, v);
    paint();
    return;
  }
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { id: e.pointerId, x: e.clientX, y: e.clientY });
  syncFromPointers();
}

function onPointerUp(e) {
  if (drag && drag.pointerId === e.pointerId) drag = null;
  if (pointers.has(e.pointerId)) {
    pointers.delete(e.pointerId);
    syncFromPointers();
  }
}

export function setTouchPauseHandler(fn) {
  onPause = fn;
}

export function setLayoutEdit(on) {
  layoutEditWanted = !!on;
  editing = !!on;
  pointers.clear();
  clearDrivingTouch();
  ensureRoot();
  if (!root) return;
  root.classList.toggle('editing', editing);
  if (editing) {
    visible = true;
    root.classList.add('on');
    paint();
  } else {
    refreshTouchOverlay();
  }
}

export function layoutEditOn() {
  return editing || layoutEditWanted;
}

export function refreshTouchOverlay(opts = {}) {
  if (typeof document === 'undefined') return;
  ensureRoot();
  if (!root) return;
  if (editing) {
    root.classList.add('on', 'editing');
    visible = true;
    paint();
    return;
  }
  const enabled = touchControlsEnabled();
  const autoHidePad = loadTouchPreference() === 'auto' && gamepadActive();
  const show = enabled && !!opts.active && !autoHidePad;
  visible = show;
  root.classList.toggle('on', show);
  root.classList.toggle('editing', false);
  if (!show) {
    pointers.clear();
    pauseWas = false;
    clearDrivingTouch();
    for (const part of TOUCH_PARTS) {
      const el = root.querySelector(`[data-part="${part.id}"]`);
      if (!el) continue;
      el.classList.remove('held', 'gun-on');
      if (part.id === 'gun') {
        const label = el.querySelector('.tc-label');
        if (label) label.textContent = 'GUN';
      }
    }
  } else {
    paint();
    syncFromPointers();
  }
}

export function touchOverlayVisible() {
  return visible;
}

export function bootTouchOverlay() {
  if (typeof document === 'undefined') return;
  ensureRoot();
  refreshTouchOverlay({ active: false });
}
