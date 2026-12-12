// Shared touch input. UIScene writes it every frame, GameScene reads it.
export const touchState = {
  left: false,      // finger on left half
  right: false,     // finger on right half
  handbrake: false, // on-screen DRIFT button held
  turbo: false,     // on-screen NITRO button held
  useOil: false, useSpikes: false, shoot: false, // inventory boxes tapped (turbo uses `turbo`)
  any: false,       // any finger down (acts as the gas pedal)
  used: false,      // true once the player has ever touched the screen
};

/** Drop driving fingers. Leaves `used` alone so the touch buttons stay on screen. */
export function clearDrivingTouch() {
  touchState.left = false;
  touchState.right = false;
  touchState.handbrake = false;
  touchState.turbo = false;
  touchState.useOil = false;
  touchState.useSpikes = false;
  touchState.shoot = false;
  touchState.any = false;
}
