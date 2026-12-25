// ---------------------------------------------------------------------------
// touchMap.js  -  Turn pointer positions into discrete driving actions.
// Sliding a finger across the steer pad swaps left/right without lifting.
// ---------------------------------------------------------------------------
import { TOUCH_PARTS, partSize } from './touchLayout.js';

function pxBox(part, layout, viewport) {
  const size = partSize(part);
  const pos = layout[part] || { x: 0.5, y: 0.5 };
  const vw = viewport.width;
  const vh = viewport.height;
  const w = size.w * vw;
  const h = size.h * vh;
  return {
    id: part,
    x: pos.x * vw,
    y: pos.y * vh,
    w,
    h,
    l: pos.x * vw - w / 2,
    r: pos.x * vw + w / 2,
    t: pos.y * vh - h / 2,
    b: pos.y * vh + h / 2,
  };
}

export function layoutBoxes(layout, viewport) {
  const boxes = {};
  for (const part of TOUCH_PARTS) boxes[part.id] = pxBox(part.id, layout, viewport);
  return boxes;
}

export function hitBox(box, x, y, pad = 0) {
  if (!box) return false;
  return x >= box.l - pad && x <= box.r + pad && y >= box.t - pad && y <= box.b + pad;
}

export function hitPart(layout, viewport, x, y, pad = 8, hidden = null) {
  const boxes = layoutBoxes(layout, viewport);
  // Smaller buttons win over the steer pad when they overlap.
  const order = ['pause', 'gun', 'gas', 'turbo', 'oil', 'spikes', 'drift', 'brake', 'steer'];
  for (const id of order) {
    if (hidden && hidden[id]) continue;
    if (hitBox(boxes[id], x, y, pad)) return id;
  }
  return null;
}

/**
 * Map active pointers onto touch actions.
 * `pointers` is [{ id, x, y }] in viewport pixels.
 * Steer uses the current finger x inside the pad so a slide left↔right works.
 */
export function mapTouchPointers(pointers, layout, viewport, opts = {}) {
  const hidden = opts.hidden || null;
  const state = {
    left: false,
    right: false,
    brake: false,
    gas: false,
    handbrake: false,
    turbo: false,
    oil: false,
    spikes: false,
    gun: false,
    pause: false,
    any: false,
  };
  if (!Array.isArray(pointers) || !layout || !viewport) return state;
  const boxes = layoutBoxes(layout, viewport);
  for (const p of pointers) {
    if (!p) continue;
    const x = Number(p.x);
    const y = Number(p.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const part = hitPart(layout, viewport, x, y, 10, hidden);
    if (!part) continue;
    state.any = true;
    if (part === 'steer') {
      const box = boxes.steer;
      if (x < box.x) state.left = true;
      else state.right = true;
    } else if (part === 'brake') state.brake = true;
    else if (part === 'gas') state.gas = true;
    else if (part === 'drift') state.handbrake = true;
    else if (part === 'turbo') state.turbo = true;
    else if (part === 'oil') state.oil = true;
    else if (part === 'spikes') state.spikes = true;
    else if (part === 'gun') state.gun = true;
    else if (part === 'pause') state.pause = true;
  }
  return state;
}
