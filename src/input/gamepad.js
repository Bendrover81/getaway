// Gamepad poll. Marks the pad "active" when a stick or button actually moves,
// so a connected idle controller does not hide the touch overlay.
const DEAD = 0.28;
const ACTIVE_HOLD = 2.4;

export const padState = {
  connected: false,
  active: false,
  activeT: 0,
  steer: 0,
  throttle: false,
  brake: false,
  handbrake: false,
  turbo: false,
  oil: false,
  spikes: false,
  gun: false,
};

function buttonsDown(pad) {
  if (!pad?.buttons) return false;
  for (const b of pad.buttons) {
    if (b && (b.pressed || b.value > 0.4)) return true;
  }
  return false;
}

function axis(pad, i) {
  const v = pad?.axes?.[i] || 0;
  return Math.abs(v) > DEAD ? v : 0;
}

export function pollGamepad(dt = 1 / 60) {
  const pads = (typeof navigator !== 'undefined' && navigator.getGamepads)
    ? navigator.getGamepads()
    : [];
  let pad = null;
  for (const p of pads) {
    if (p) { pad = p; break; }
  }
  padState.connected = !!pad;
  if (!pad) {
    padState.activeT = Math.max(0, padState.activeT - dt);
    padState.active = padState.activeT > 0;
    padState.steer = 0;
    padState.throttle = padState.brake = padState.handbrake = false;
    padState.turbo = padState.oil = padState.spikes = padState.gun = false;
    return padState;
  }

  const lx = axis(pad, 0);
  const lt = pad.buttons?.[6]?.value || 0;
  const rt = pad.buttons?.[7]?.value || 0;
  const used = Math.abs(lx) > 0 || buttonsDown(pad) || Math.abs(axis(pad, 1)) > 0;
  if (used) padState.activeT = ACTIVE_HOLD;
  else padState.activeT = Math.max(0, padState.activeT - dt);
  padState.active = padState.activeT > 0;

  let steer = 0;
  if (lx < 0 || pad.buttons?.[14]?.pressed) steer -= 1;
  if (lx > 0 || pad.buttons?.[15]?.pressed) steer += 1;
  padState.steer = steer;
  padState.throttle = rt > 0.2 || !!pad.buttons?.[0]?.pressed || !!pad.buttons?.[12]?.pressed;
  padState.brake = lt > 0.2 || !!pad.buttons?.[1]?.pressed || !!pad.buttons?.[13]?.pressed;
  padState.handbrake = !!pad.buttons?.[2]?.pressed || !!pad.buttons?.[5]?.pressed;
  padState.turbo = !!pad.buttons?.[3]?.pressed || !!pad.buttons?.[4]?.pressed;
  padState.oil = !!pad.buttons?.[8]?.pressed;
  padState.spikes = !!pad.buttons?.[9]?.pressed;
  padState.gun = !!pad.buttons?.[10]?.pressed || !!pad.buttons?.[11]?.pressed;
  return padState;
}

export function gamepadActive() {
  return !!padState.active;
}
