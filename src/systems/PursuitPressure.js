// ---------------------------------------------------------------------------
// PursuitPressure.js  -  The chase gap. Keeping your speed up is survival.
//
//   gap     0..maxGap  how far ahead of the chasers you are
//   pace    px/s       the speed you need to hold the gap; rises with distance
//
//   speed < pace  -> gap shrinks   (faster the further below you are)
//   speed > pace  -> gap grows
//   penalize(n)   -> take n off the gap (crashes, etc.)
//   gap near 0    -> the cops (CopManager) pull alongside and box you in;
//                    boxed in long enough = BUSTED
// ---------------------------------------------------------------------------
import { PURSUIT } from '../config.js';
import { difficulty } from '../world/RoadPath.js';
import { clamp, lerp } from '../utils/math.js';

export default class PursuitPressure {
  constructor() {
    this.gap = PURSUIT.startGap;
    this.boxedIn = false;
  }

  /** The speed (px/s) needed to keep the gap steady at distance d. */
  paceAt(d) {
    return lerp(PURSUIT.paceStart, PURSUIT.paceEnd, difficulty(d));
  }

  /** 0 (safe) .. 1 (about to be caught). */
  get danger() {
    return 1 - this.gap / PURSUIT.maxGap;
  }

  update(dt, speed, d) {
    if (this.boxedIn) return;
    const diff = speed - this.paceAt(d);
    const rate = diff < 0 ? diff * PURSUIT.shrinkRate : diff * PURSUIT.growRate;
    this.gap = clamp(this.gap + rate * dt, 0, PURSUIT.maxGap);
  }

  penalize(amount) {
    if (this.boxedIn) return;
    this.gap = clamp(this.gap - amount, 0, PURSUIT.maxGap);
  }
}
