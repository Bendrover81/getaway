// Small math helpers used all over the game.

export const TAU = Math.PI * 2;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/** 0 below edge0, 1 above edge1, smooth in between. */
export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}
/** Move `v` toward `target` by at most `step`. */
export function approach(v, target, step) {
  if (v < target) return Math.min(v + step, target);
  if (v > target) return Math.max(v - step, target);
  return v;
}
/** Frame-rate independent smoothing: ease `v` toward `target` with rate `k` (per second). */
export const damp = (v, target, k, dt) => lerp(v, target, 1 - Math.exp(-k * dt));
/** Same as damp, but `target` is an angle in radians (takes the short way around). */
export function dampAngle(v, target, k, dt) {
  let d = target - v;
  if (!Number.isFinite(d) || !Number.isFinite(v)) return Number.isFinite(v) ? v : 0;
  let guard = 0;
  while (d > Math.PI && guard++ < 8) d -= TAU;
  guard = 0;
  while (d < -Math.PI && guard++ < 8) d += TAU;
  return v + d * (1 - Math.exp(-k * dt));
}
export const rand = (a, b) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const chance = (p) => Math.random() < p;
/** Deterministic pseudo-random 0..1 from an integer (so scenery is stable). */
export function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
