// ---------------------------------------------------------------------------
// RoadPath.js  -  The shape of the road as pure functions of distance `d`.
//
// Everything (road drawing, scenery, traffic, spawner, car physics) asks these
// functions where the road centre is, so they always agree with each other.
// ---------------------------------------------------------------------------
import { CURVES, DIFFICULTY } from '../config.js';
import { TAU, clamp, lerp, smoothstep } from '../utils/math.js';

/** 0 (start) -> 1 (hardest). */
export function difficulty(d) {
  return clamp(d / DIFFICULTY.rampDistance, 0, 1);
}

/** World x of the road centre line at distance d. */
export function centerX(d) {
  const amp = lerp(CURVES.amplitudeStart, CURVES.amplitudeEnd, difficulty(d));
  const intro = smoothstep(CURVES.introStart, CURVES.introEnd, d);
  let sum = 0;
  for (const w of CURVES.waves) {
    sum += w.amp * Math.sin((TAU * d) / w.length + w.phase);
  }
  return sum * amp * intro;
}

/** Sideways travel of the road per px forward (the slope). */
export function roadSlope(d) {
  return (centerX(d + 6) - centerX(d - 6)) / 12;
}

/** Direction of the road as a heading angle (rad, + = to the right). */
export function roadAngle(d) {
  return Math.atan(roadSlope(d));
}

/**
 * How hard the road is bending at d.
 * Positive = turning right (the inside of the bend is on the right).
 */
export function roadCurvature(d) {
  return roadSlope(d + 48) - roadSlope(d - 48);
}
