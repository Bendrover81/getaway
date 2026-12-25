// ---------------------------------------------------------------------------
// gunToggle.js  -  On-screen GUN can fire while held, or toggle on tap.
// Keyboard and controller stay hold-to-fire. Toggle always drops off when
// the run pauses, restarts, or ends so the gun never sticks on.
// ---------------------------------------------------------------------------
import { loadMobileGun } from './mobileControls.js';

let toggledOn = false;
let gunWasHeld = false;

export function gunToggleOn() {
  return toggledOn;
}

export function resetGunToggle() {
  toggledOn = false;
  gunWasHeld = false;
  return false;
}

/**
 * Advance the mobile gun state machine.
 * `held` is whether a finger is currently on the GUN button.
 * `reset` forces OFF (pause, restart, crash, new run).
 * Returns whether the gun should fire this frame.
 */
export function updateGunToggle({
  held = false,
  mode = loadMobileGun(),
  reset = false,
} = {}) {
  if (reset) {
    resetGunToggle();
    return false;
  }
  if (mode !== 'toggle') {
    toggledOn = false;
    gunWasHeld = !!held;
    return !!held;
  }
  const down = !!held;
  if (down && !gunWasHeld) toggledOn = !toggledOn;
  gunWasHeld = down;
  return toggledOn;
}

export function mobileGunLabelText(mode = loadMobileGun(), on = toggledOn) {
  if (mode === 'toggle' && on) return 'GUN ON';
  return 'GUN';
}
