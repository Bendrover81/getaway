// ---------------------------------------------------------------------------
// RoadPath.js  -  The shape of the road as pure functions of distance `d`.
//
// Everything (road drawing, scenery, traffic, spawner, car physics) asks these
// functions where the road centre is, so they always agree with each other.
// ---------------------------------------------------------------------------
import { CURVES, CURVE_JUMP, DIRT_ROAD, ROAD_HALF, DIRT_HALF } from '../config.js';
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

/** True when a dirt road / bitumen crossing sits near this distance. */
export function nearCrossing(d, margin = CURVE_JUMP.crossClear) {
  const half = DIRT_ROAD.waveLength / 2;
  const n = Math.max(1, Math.round((d / half) + 0.5));
  for (let i = n - 1; i <= n + 1; i++) {
    if (i >= 1 && Math.abs(crossingDistance(i) - d) <= margin) return true;
  }
  return false;
}

/**
 * Distance of the next bitumen bend start at or after `fromD`.
 * A start is where |curvature| rises through CURVE_JUMP.enter after a quieter stretch.
 */
export function nextCurveStart(fromD, limitD = fromD + 80000) {
  const step = CURVE_JUMP.scanStep;
  const enter = CURVE_JUMP.enter;
  let d = Math.max(CURVE_JUMP.firstD, fromD);
  d = Math.ceil(d / step) * step;
  let prev = Math.abs(roadCurvature(d - step));
  for (; d <= limitD; d += step) {
    const k = Math.abs(roadCurvature(d));
    if (prev < enter && k >= enter) return d;
    prev = k;
  }
  return null;
}

/** Apex of the bend that begins at `startD`, plus a landing past that bend. */
export function curveJumpPlan(startD) {
  let apex = startD + 400;
  let best = 0;
  for (let s = 80; s <= CURVE_JUMP.lookAhead; s += CURVE_JUMP.scanStep) {
    const k = Math.abs(roadCurvature(startD + s));
    if (k > best) {
      best = k;
      apex = startD + s;
    }
  }
  const signed = roadCurvature(apex);
  const side = Math.sign(signed) || 1;
  let landD = apex + 520;
  for (let s = 200; s <= 1400; s += CURVE_JUMP.scanStep) {
    if (Math.abs(roadCurvature(apex + s)) < CURVE_JUMP.enter * 0.65) {
      landD = apex + s + 220;
      break;
    }
  }
  return { startD, apex, landD, side, peak: best };
}

/**
 * True when a sideways offset sits on the bitumen, the dirt road, or the
 * strip between them while the two roads are crossing or running close.
 * Solid scenery must stay off this band.
 */
export function onDrivingBand(off, d, pad = 36) {
  if (Math.abs(off) <= ROAD_HALF + pad) return true;
  const dirt = dirtOffset(d);
  if (Math.abs(off - dirt) <= DIRT_HALF + pad) return true;
  const a0 = -ROAD_HALF - pad;
  const a1 = ROAD_HALF + pad;
  const b0 = dirt - DIRT_HALF - pad;
  const b1 = dirt + DIRT_HALF + pad;
  const gap = Math.max(a0, b0) <= Math.min(a1, b1)
    ? 0
    : (a1 < b0 ? b0 - a1 : a0 - b1);
  // Crossing or a short hop between the roads: keep the join clear.
  if (gap < 140) {
    const lo = Math.min(a0, b0);
    const hi = Math.max(a1, b1);
    if (off >= lo && off <= hi) return true;
  }
  return false;
}
