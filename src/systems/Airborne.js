// ---------------------------------------------------------------------------
// Airborne.js  -  Reusable "jump" state for ANY vehicle (player now, cops later).
//
// Usage:  air.start(duration, peakHeight)  ...  air.update(dt)  ...
//   air.active  true while in the air
//   air.height  0..peak px (a parabola: up fast, hang, down)
//   air.update  returns true on the frame the vehicle lands
//
// A pursuing cop can use the same object: when it hits a ramp, give it a
// worse `duration` / `canLand` roll so it can fail the jump and crash.
// ---------------------------------------------------------------------------
import { AIR, RAMP } from '../config.js';

export default class Airborne {
  constructor() {
    this.active = false;
    this.t = 0;
    this.duration = 0;
    this.peak = 0;
  }

  start(duration, peak) {
    this.active = true;
    this.t = 0;
    this.duration = duration;
    this.peak = peak;
  }

  /** 0..1 progress through the jump. */
  get progress() {
    return this.active ? this.t / this.duration : 0;
  }

  /** Height above the ground in px. */
  get height() {
    if (!this.active) return 0;
    const u = this.progress;
    return this.peak * 4 * u * (1 - u);
  }

  update(dt) {
    if (!this.active) return false;
    this.t += dt;
    if (this.t >= this.duration) {
      this.active = false;
      this.t = 0;
      return true; // landed!
    }
    return false;
  }
}


/** Seconds of air for a given launch speed (faster = longer jump). */
export function airTimeFor(speed) {
  const t = AIR.baseTime + Math.max(0, speed - RAMP.minLaunchSpeed) * AIR.perSpeed;
  return Math.min(AIR.maxTime, t);
}

/** Visual peak height (px) of a jump of the given length. */
export function peakHeightFor(airTime) {
  return AIR.peakHeightBase + AIR.peakHeightPerSec * airTime;
}
