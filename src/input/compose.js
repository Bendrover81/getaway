// ---------------------------------------------------------------------------
// compose.js  -  Merge keyboard, touch, and controller into one input object
// that packInput() can turn into the deterministic replay bitmask.
// ---------------------------------------------------------------------------

/**
 * Touch gas:
 *   Auto-Gas (default) applies throttle while touch play is live and brake
 *   is not held. GAS Button only throttles while that button is held.
 *   Keyboard and gamepad throttle stay independent of those phone options.
 *
 * Pass `mobile` from gameplay. Omit it to keep the older "any driving
 * finger is gas" merge used by existing compose checks.
 */
export function composeInput({ keys = {}, touch = {}, pad = {}, mobile } = {}) {
  const brake = !!(keys.brake || touch.brake || pad.brake);
  let left = !!(keys.left || touch.left || pad.left);
  let right = !!(keys.right || touch.right || pad.right);
  if (mobile && mobile.steerMode === 'tilt' && mobile.touchActive && !mobile.gamepadOverride) {
    left = !!(keys.left || pad.left || mobile.tiltLeft);
    right = !!(keys.right || pad.right || mobile.tiltRight);
  }
  let steer = 0;
  if (left) steer -= 1;
  if (right) steer += 1;

  let touchGas = false;
  if (mobile && typeof mobile === 'object') {
    const touchLive = !!mobile.touchActive && !mobile.gamepadOverride;
    if (touchLive) {
      if (mobile.gasMode === 'button') touchGas = !!touch.gas;
      else touchGas = mobile.autoGasAllowed !== false;
    }
  } else {
    touchGas = !!(touch.any && !touch.brake);
  }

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
