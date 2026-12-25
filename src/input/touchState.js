// Shared touch input. The overlay writes it, GameScene reads it.
import { resetGunToggle } from './gunToggle.js';

export const touchState = {
  left: false,
  right: false,
  brake: false,
  gas: false,
  handbrake: false,
  turbo: false,
  useOil: false,
  useSpikes: false,
  shoot: false,
  pause: false,
  any: false,       // any driving finger down
  used: false,      // true once the player has ever touched the screen
};

/** Drop driving fingers. Leaves `used` alone so the touch buttons stay on screen. */
export function clearDrivingTouch() {
  touchState.left = false;
  touchState.right = false;
  touchState.brake = false;
  touchState.gas = false;
  touchState.handbrake = false;
  touchState.turbo = false;
  touchState.useOil = false;
  touchState.useSpikes = false;
  touchState.shoot = false;
  touchState.pause = false;
  touchState.any = false;
  resetGunToggle();
}

export function applyTouchMap(mapped) {
  const m = mapped || {};
  touchState.left = !!m.left;
  touchState.right = !!m.right;
  touchState.brake = !!m.brake;
  touchState.gas = !!m.gas;
  touchState.handbrake = !!m.handbrake;
  touchState.turbo = !!m.turbo;
  touchState.useOil = !!m.oil;
  touchState.useSpikes = !!m.spikes;
  touchState.shoot = !!m.gun;
  touchState.pause = !!m.pause;
  touchState.any = !!m.any;
  if (m.any || m.pause) touchState.used = true;
}
