// ---------------------------------------------------------------------------
// compose.js  -  Merge keyboard, touch, and controller into one input object
// that packInput() can turn into the deterministic replay bitmask.
// ---------------------------------------------------------------------------

export function composeInput({ keys = {}, touch = {}, pad = {} } = {}) {
  const brake = !!(keys.brake || touch.brake || pad.brake);
  const left = !!(keys.left || touch.left || pad.left);
  const right = !!(keys.right || touch.right || pad.right);
  let steer = 0;
  if (left) steer -= 1;
  if (right) steer += 1;
  const touchGas = !!(touch.any && !touch.brake);
  const throttle = !brake && !!(keys.throttle || keys.gas || touchGas || pad.throttle || pad.gas);
  return {
    steer,
    left,
    right,
    brake,
    throttle,
    handbrake: !!(keys.handbrake || keys.drift || touch.handbrake || pad.handbrake),
    turbo: !!(keys.turbo || touch.turbo || pad.turbo),
    oil: !!(keys.oil || touch.oil || touch.useOil || pad.oil),
    spikes: !!(keys.spikes || touch.spikes || touch.useSpikes || pad.spikes),
    gun: !!(keys.gun || touch.gun || touch.shoot || pad.gun),
  };
}
