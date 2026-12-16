// ---------------------------------------------------------------------------
// RoadPath.js  -  The shape of the road as pure functions of distance `d`.
//
// Everything (road drawing, scenery, traffic, spawner, car physics) asks these
// functions where the road centre is, so they always agree with each other.
// ---------------------------------------------------------------------------
import { CURVES, DIRT_ROAD } from '../config.js';
import { TAU, lerp, smoothstep } from '../utils/math.js';
import { difficultyAt } from './Zones.js';

/** 0 (opening) -> 1 (hard plateau). See DIFFICULTY in config.js. */
export function difficulty(d) {
  return difficultyAt(d);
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

/** Sideways offset of the dirt road from the bitumen centre. Long sine = long X crossings. */
export function dirtOffset(d) {
  return Math.sin((TAU * d) / DIRT_ROAD.waveLength + DIRT_ROAD.phase) * DIRT_ROAD.amplitude;
}

/** World x of the dirt-road centre at distance d. */
export function dirtCenterX(d) {
  return centerX(d) + dirtOffset(d);
}

export function dirtSlope(d) {
  return (dirtCenterX(d + 6) - dirtCenterX(d - 6)) / 12;
}

export function dirtAngle(d) {
  return Math.atan(dirtSlope(d));
}

export function dirtCurvature(d) {
  return dirtSlope(d + 48) - dirtSlope(d - 48);
}

/** Distance of crossing n (1-based). The roads cross twice per weave. */
export function crossingDistance(n) {
  return (n - 0.5) * DIRT_ROAD.waveLength / 2;
}
