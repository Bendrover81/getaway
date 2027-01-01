// Compact tick-indexed input log. Only mask changes are stored.

export const ACTION = {
  throttle: 1,
  brake: 2,
  left: 4,
  right: 8,
  handbrake: 16,
  turbo: 32,
  oil: 64,
  spikes: 128, // retired weapon; kept so old replay masks still unpack
  gun: 256,
};

export function packInput(input = {}) {
  let m = 0;
  if (input.throttle) m |= ACTION.throttle;
  if (input.brake) m |= ACTION.brake;
  if (input.steer < 0 || input.left) m |= ACTION.left;
  if (input.steer > 0 || input.right) m |= ACTION.right;
  if (input.handbrake) m |= ACTION.handbrake;
  if (input.turbo) m |= ACTION.turbo;
  if (input.oil) m |= ACTION.oil;
  if (input.gun) m |= ACTION.gun;
  return m;
}

export function unpackInput(mask = 0) {
  const m = mask | 0;
  const left = !!(m & ACTION.left);
  const right = !!(m & ACTION.right);
  return {
    throttle: !!(m & ACTION.throttle),
    brake: !!(m & ACTION.brake),
    left,
    right,
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    handbrake: !!(m & ACTION.handbrake),
    turbo: !!(m & ACTION.turbo),
    oil: !!(m & ACTION.oil),
    spikes: false,
    gun: !!(m & ACTION.gun),
  };
}

export class InputRecorder {
  constructor() {
    this.changes = [];
    this.last = -1;
  }

  capture(tick, input) {
    const mask = packInput(input);
    if (mask === this.last) return;
    this.changes.push([tick, mask]);
    this.last = mask;
  }

  snapshot() {
    return this.changes.map((row) => [row[0], row[1]]);
  }
}

/** Expand a change list into the mask that should be held on `tick`. */
export function maskAt(changes, tick) {
  let mask = 0;
  if (!Array.isArray(changes)) return mask;
  for (let i = 0; i < changes.length; i++) {
    const row = changes[i];
    if (!row || row[0] > tick) break;
    mask = row[1] | 0;
  }
  return mask;
}

export function inputAt(changes, tick) {
  return unpackInput(maskAt(changes, tick));
}
