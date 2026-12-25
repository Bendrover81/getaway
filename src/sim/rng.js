// ---------------------------------------------------------------------------
// Seeded PRNG for the simulation. Visual effects keep Math.random so they
// never consume the replay stream.
// ---------------------------------------------------------------------------

let state = 1;
let seeded = false;

/** Mix a 32-bit seed so nearby week ids do not produce nearby streams. */
export function mixSeed(n) {
  let x = (n >>> 0) || 1;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b);
  x ^= x >>> 16;
  return x >>> 0;
}

export function hashString(str) {
  let h = 2166136261;
  const s = String(str);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function setSimSeed(seed) {
  const n = typeof seed === 'string' ? hashString(seed) : (Number(seed) >>> 0);
  state = mixSeed(n || 1);
  seeded = true;
  return state;
}

export function simSeeded() {
  return seeded;
}

/** Mulberry32. Returns [0, 1). */
export function simRandom() {
  if (!seeded) setSimSeed(1);
  state = (state + 0x6D2B79F5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const simRand = (a, b) => a + simRandom() * (b - a);
export const simRandInt = (a, b) => Math.floor(simRand(a, b + 1));
export const simPick = (arr) => arr[Math.floor(simRandom() * arr.length)];
export const simChance = (p) => simRandom() < p;

/** Fresh 32-bit seed for a practice run. */
export function randomSeed() {
  const buf = new Uint32Array(1);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(buf);
  else buf[0] = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
  return buf[0] >>> 0 || 1;
}
