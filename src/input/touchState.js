// Shared touch input. The overlay writes it, GameScene reads it.
export const touchState = {
  left: false,
  right: false,
  brake: false,
  handbrake: false,
  turbo: false,
  useOil: false,
  useSpikes: false,
  shoot: false,
  pause: false,
  any: false,       // any driving finger down (acts as the gas pedal)
  used: false,      // true once the player has ever touched the screen
};

/** Drop driving fingers. Leaves `used` alone so the touch buttons stay on screen. */
export function clearDrivingTouch() {
  touchState.left = false;
  touchState.right = false;
  touchState.brake = false;
  touchState.handbrake = false;
  touchState.turbo = false;
  touchState.useOil = false;
  touchState.useSpikes = false;
  touchState.shoot = false;
  touchState.pause = false;
  touchState.any = false;
}

export function applyTouchMap(mapped) {
  const m = mapped || {};
  touchState.left = !!m.left;
  touchState.right = !!m.right;
  touchState.brake = !!m.brake;
  touchState.handbrake = !!m.handbrake;
  touchState.turbo = !!m.turbo;
  touchState.useOil = !!m.oil;
  touchState.useSpikes = !!m.spikes;
  touchState.shoot = !!m.gun;
  touchState.pause = !!m.pause;
  touchState.any = !!m.any;
  if (m.any || m.pause) touchState.used = true;
}
