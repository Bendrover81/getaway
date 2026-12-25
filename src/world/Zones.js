// ---------------------------------------------------------------------------
// Zones.js  -  Lap of Australia.
//
//   Red Centre -> Top End -> Kimberley gorges -> Pilbara mining town
//   -> Nullarbor -> Coastal highway -> Snowy Mountains
//   -> Queensland cattle country -> (next lap) Red Centre -> ...
//
// One zone is about 6 minutes at typical speed. One lap is one in-game day.
// Nothing here names the zone that comes next. Callers ask where the car is
// now. The first-visit banner is raised by GameScene, not by this file.
// ---------------------------------------------------------------------------
import { LAP, LAP_LEN, ZONE_LEN, ZONES, DIFFICULTY, DAY } from '../config.js';
import { clamp, lerp, smoothstep } from '../utils/math.js';
import { demoOn } from '../demo.js';

/** Demo lookups stay inside the Red Centre and before the next-landscape blend. */
function lookupD(d) {
  const n = Math.max(0, d);
  if (!demoOn()) return n;
  const cap = Math.max(0, ZONE_LEN - ZONES.blend - 1);
  return n > cap ? cap : n;
}

// Bitumen stays in the grey family in every zone so the road still reads.
// `train` is the chance a traffic pattern is a road train.
// `traffic` scales how often traffic is chosen versus ramps and scrub.
// `paints` indexes CIV_PAINTS in Spawner.js (omitted = any colour).
export const ZONE_LIST = [
  {
    id: 'red',
    name: 'RED CENTRE',
    weather: 'dust',
    ground: 0xb2572f, groundAlt: 0xa64e29,
    dirtA: 0xcf6332, dirtB: 0xc1592c,
    asphaltA: 0x837893, asphaltB: 0x7b7089,
    speckleA: 0x9a4a26, speckleB: 0xdd7a45,
    dust: 0xe0743f,
    detail: 'none', detailColor: 0x000000,
    farTint: 0xffffff,
    train: 0.2, traffic: 1,
    paints: [0, 1, 2, 6],
    spacing: [48, 110],
    scenery: [
      { key: 'gum', w: 0.34 },
      { key: 'bush', w: 0.22 },
      { key: 'rock', w: 0.18 },
      { key: 'mound', w: 0.16 },
      { key: 'windmill', w: 0.1 },
    ],
  },
  {
    id: 'topend',
    name: 'TOP END',
    weather: 'rain',
    ground: 0x8a5236, groundAlt: 0x7e4a30,
    dirtA: 0x9a5b3a, dirtB: 0x8f5436,
    asphaltA: 0x6e7468, asphaltB: 0x656b60,
    speckleA: 0x6a8a3a, speckleB: 0xc4a060,
    dust: 0xc4b48a,
    detail: 'grass', detailColor: 0x5f8f3a,
    farTint: 0xd5e2b8,
    train: 0.1, traffic: 0.9,
    paints: [4, 5, 6, 7],
    spacing: [50, 120],
    scenery: [
      { key: 'gum', w: 0.22 },
      { key: 'pandanus', w: 0.22 },
      { key: 'bush', w: 0.16 },
      { key: 'cathedral', w: 0.16 },
      { key: 'billabong', w: 0.12 },
      { key: 'rock', w: 0.12 },
    ],
  },
  {
    id: 'kimberley',
    name: 'KIMBERLEY GORGES',
    weather: 'haze',
    ground: 0x8a3e28, groundAlt: 0x6e3424,
    dirtA: 0xa04a30, dirtB: 0x7a3824,
    asphaltA: 0x7a6e78, asphaltB: 0x6e646c,
    speckleA: 0x4a2a22, speckleB: 0xc46a40,
    dust: 0xd47848,
    detail: 'rock', detailColor: 0x4a2a22,
    farTint: 0xe0b09a,
    train: 0.08, traffic: 0.7,
    paints: [6, 4, 0],
    spacing: [70, 160],
    scenery: [
      { key: 'rock', w: 0.34 },
      { key: 'cathedral', w: 0.28 },
      { key: 'mound', w: 0.16 },
      { key: 'gum', w: 0.14 },
      { key: 'bush', w: 0.08 },
    ],
  },
  {
    id: 'pilbara',
    name: 'PILBARA MINING TOWN',
    weather: 'reddust',
    ground: 0xc4512a, groundAlt: 0xa84322,
    dirtA: 0xd46532, dirtB: 0xb84e28,
    asphaltA: 0x8a756e, asphaltB: 0x7d6a64,
    speckleA: 0x8a3018, speckleB: 0xe07040,
    dust: 0xe07040,
    detail: 'none', detailColor: 0x000000,
    farTint: 0xffb090,
    train: 0.42, traffic: 0.85,
    paints: [1, 2, 0],
    propTint: 0xffb090,
    spacing: [55, 130],
    scenery: [
      { key: 'rock', w: 0.32 },
      { key: 'mound', w: 0.22 },
      { key: 'windmill', w: 0.24 },
      { key: 'gum', w: 0.1 },
      { key: 'bush', w: 0.12 },
    ],
  },
  {
    id: 'nullarbor',
    name: 'NULLARBOR',
    weather: 'wind',
    ground: 0xcbb892, groundAlt: 0xb7a480,
    dirtA: 0xd4c4a4, dirtB: 0xc2b090,
    asphaltA: 0x8a8490, asphaltB: 0x7e7884,
    speckleA: 0xa89878, speckleB: 0xe4d8c0,
    dust: 0xd8d0c0,
    detail: 'none', detailColor: 0x000000,
    farTint: 0xf0e6d4,
    train: 0.14, traffic: 0.5,
    paints: [6, 0, 3],
    spacing: [160, 320],
    scenery: [
      { key: 'bush', w: 0.46 },
      { key: 'rock', w: 0.36 },
      { key: 'gum', w: 0.06 },
      { key: 'mound', w: 0.12 },
    ],
  },
  {
    id: 'coastal',
    name: 'COASTAL HIGHWAY',
    weather: 'mist',
    ground: 0xc4a56a, groundAlt: 0xb09058,
    dirtA: 0xd4b67a, dirtB: 0xc4a468,
    asphaltA: 0x7d8490, asphaltB: 0x727a86,
    speckleA: 0xe6d2a8, speckleB: 0x8aa0a8,
    dust: 0xe6d2a8,
    detail: 'sand', detailColor: 0xe6d8b0,
    farTint: 0xf0e2c0,
    train: 0.06, traffic: 1.12,
    paints: [6, 3, 7, 0],
    spacing: [55, 130],
    scenery: [
      { key: 'pandanus', w: 0.34 },
      { key: 'bush', w: 0.28 },
      { key: 'rock', w: 0.16 },
      { key: 'gum', w: 0.14 },
      { key: 'mound', w: 0.08 },
    ],
  },
  {
    id: 'snowy',
    name: 'SNOWY MOUNTAINS',
    weather: 'snow',
    ground: 0xd5d8dc, groundAlt: 0xc5ccd2,
    dirtA: 0xe4e7ea, dirtB: 0xcfd4d8,
    asphaltA: 0x6e7480, asphaltB: 0x656b76,
    speckleA: 0xf4f7fb, speckleB: 0xb7c0c8,
    dust: 0xf4f7fa,
    detail: 'snow', detailColor: 0xf7fbff,
    farTint: 0xe7eef5,
    propTint: 0xdfe7ef,
    train: 0.1, traffic: 0.58,
    paints: [6, 3, 7],
    spacing: [70, 150],
    scenery: [
      { key: 'gum', w: 0.4 },
      { key: 'rock', w: 0.28 },
      { key: 'bush', w: 0.22 },
      { key: 'mound', w: 0.1 },
    ],
  },
  {
    id: 'queensland',
    name: 'QUEENSLAND CATTLE COUNTRY',
    weather: 'storm',
    ground: 0xa67c3a, groundAlt: 0x8f6a32,
    dirtA: 0xb88a44, dirtB: 0x9a7438,
    asphaltA: 0x7d786c, asphaltB: 0x726c62,
    speckleA: 0x7a9a3e, speckleB: 0xd4b070,
    dust: 0xd4b070,
    detail: 'grass', detailColor: 0x7a9a3e,
    farTint: 0xe4d2a0,
    train: 0.16, traffic: 1.05,
    paints: [6, 4, 0, 1],
    spacing: [50, 120],
    scenery: [
      { key: 'gum', w: 0.3 },
      { key: 'bush', w: 0.22 },
      { key: 'cattle', w: 0.16 },
      { key: 'windmill', w: 0.12 },
      { key: 'mound', w: 0.12 },
      { key: 'rock', w: 0.08 },
    ],
  },
];

const N = ZONE_LIST.length;

export function lapIndex(d) {
  const n = lookupD(d);
  if (n <= 0) return 0;
  return Math.floor(n / LAP_LEN);
}

/** 0..7 inside the current lap. */
export function zoneOrdinal(d) {
  const n = lookupD(d);
  const into = n - lapIndex(n) * LAP_LEN;
  return clamp(Math.floor(Math.max(0, into) / ZONE_LEN), 0, N - 1);
}

/** Zone definition for distance d. Switches on the boundary, not mid-blend. */
export function zoneAt(d) {
  const abs = Math.floor(lookupD(d) / ZONE_LEN);
  const index = ((abs % N) + N) % N;
  return ZONE_LIST[index];
}

export function zoneName(d) {
  return zoneAt(d).name;
}

/** Distance where the current zone ends and the next one begins. */
export function zoneEnd(d) {
  if (demoOn()) return ZONE_LEN;
  return (Math.floor(Math.max(0, d) / ZONE_LEN) + 1) * ZONE_LEN;
}

/**
 * Start of a zone for the dev skip. `which` is a 1-based number or an id
 * such as "pilbara". Unknown values return null.
 */
export function zoneStartDistance(which) {
  if (which == null || which === '') return null;
  const raw = String(which).trim().toLowerCase();
  const asNum = parseInt(raw, 10);
  if (String(asNum) === raw && asNum >= 1 && asNum <= N) return (asNum - 1) * ZONE_LEN;
  const i = ZONE_LIST.findIndex((z) => z.id === raw || z.name.toLowerCase() === raw);
  if (i < 0) return null;
  return i * ZONE_LEN;
}

/**
 * Visual blend across a boundary. `t` is 0 at `zone` and 1 at `next`.
 * Gameplay (banner, weather, music) uses zoneAt(), which flips on the line.
 */
export function blendAt(d) {
  const len = ZONE_LEN;
  const b = ZONES.blend;
  const n = lookupD(d);
  const abs = Math.floor(n / len);
  const into = n - abs * len;
  const index = ((abs % N) + N) % N;
  const zone = ZONE_LIST[index];
  const next = ZONE_LIST[(index + 1) % N];
  const prev = ZONE_LIST[(index - 1 + N) % N];
  if (abs > 0 && into < b) {
    return { zone: prev, next: zone, t: smoothstep(0, b, into) };
  }
  if (into > len - b) {
    return { zone, next, t: smoothstep(len - b, len, into) };
  }
  return { zone, next: zone, t: 0 };
}

const PAL = {
  ground: 0, groundAlt: 0, dirtA: 0, dirtB: 0,
  asphaltA: 0, asphaltB: 0, speckleA: 0, speckleB: 0, dust: 0,
  detail: 'none', detailColor: 0, detailAmt: 0,
};

/** Write the blended palette for distance d into `out` (reused; no alloc). */
export function paletteAt(d, out = PAL) {
  const b = blendAt(d);
  const t = b.t;
  out.ground = mixColor(b.zone.ground, b.next.ground, t);
  out.groundAlt = mixColor(b.zone.groundAlt, b.next.groundAlt, t);
  out.dirtA = mixColor(b.zone.dirtA, b.next.dirtA, t);
  out.dirtB = mixColor(b.zone.dirtB, b.next.dirtB, t);
  out.asphaltA = mixColor(b.zone.asphaltA, b.next.asphaltA, t);
  out.asphaltB = mixColor(b.zone.asphaltB, b.next.asphaltB, t);
  out.speckleA = mixColor(b.zone.speckleA, b.next.speckleA, t);
  out.speckleB = mixColor(b.zone.speckleB, b.next.speckleB, t);
  out.dust = mixColor(b.zone.dust, b.next.dust, t);
  if (b.zone.detail === b.next.detail) {
    out.detail = b.zone.detail;
    out.detailColor = mixColor(b.zone.detailColor, b.next.detailColor, t);
    out.detailAmt = b.zone.detail === 'none' ? 0 : 1;
  } else if (t < 0.5) {
    out.detail = b.zone.detail;
    out.detailColor = b.zone.detailColor;
    out.detailAmt = b.zone.detail === 'none' ? 0 : 1 - t * 2;
  } else {
    out.detail = b.next.detail;
    out.detailColor = b.next.detailColor;
    out.detailAmt = b.next.detail === 'none' ? 0 : (t - 0.5) * 2;
  }
  return out;
}

/** 0 in every zone except the Top End, where croc rivers are placed. */
export function topEndMix(d) {
  const b = blendAt(d);
  const a = b.zone.id === 'topend' ? 1 : 0;
  const c = b.next.id === 'topend' ? 1 : 0;
  return a + (c - a) * b.t;
}

/** Top End stretches that overlap [from, to], as [{start, end}]. */
export function topEndSegments(from, to) {
  if (demoOn()) return [];
  const out = [];
  const len = ZONE_LEN;
  let i = Math.floor(from / len) - 1;
  const last = Math.floor(to / len) + 1;
  for (; i <= last; i++) {
    if (i < 0) continue;
    if (ZONE_LIST[i % N].id !== 'topend') continue;
    const start = i * len;
    const end = start + len;
    if (end < from || start > to) continue;
    out.push({ start, end });
  }
  return out;
}

/** 0 (easy) -> 1 (plateau). See DIFFICULTY in config.js. */
export function difficultyAt(d) {
  const minutes = Math.max(0, d) / (LAP.typicalSpeed * 60);
  const keys = DIFFICULTY.keys;
  if (minutes <= keys[0].min) return keys[0].d;
  for (let i = 1; i < keys.length; i++) {
    if (minutes <= keys[i].min) {
      const a = keys[i - 1];
      const b = keys[i];
      const t = smoothstep(0, 1, (minutes - a.min) / (b.min - a.min));
      return lerp(a.d, b.d, t);
    }
  }
  return 1;
}

/** Lap 1 is x1. Each later lap adds SCORE.lapStep. */
export function lapMultiplier(lap) {
  return 1 + Math.max(0, lap) * 0.5;
}

/**
 * Hour 0..24. Red Centre opens at sunrise, Top End crosses midday,
 * Pilbara runs into dusk, the Nullarbor is night, dawn breaks on the
 * Coastal highway, and Queensland is afternoon. Night does not linger
 * through Coastal, Snowy, or Queensland.
 */
export function hourOfDay(d) {
  const len = ZONE_LEN;
  const n = lookupD(d);
  const intoLap = ((n % LAP_LEN) + LAP_LEN) % LAP_LEN;
  const zi = clamp(Math.floor(intoLap / len), 0, 7);
  const t = clamp((intoLap - zi * len) / len, 0, 1);
  const span = DAY.hours[zi] || DAY.hours[0];
  let h = span[0] + (span[1] - span[0]) * t;
  h = ((h % 24) + 24) % 24;
  return h;
}

/** -1 deep night, 0 on the horizon, 1 at noon. */
export function sunHeight(d) {
  const ang = ((hourOfDay(d) - 6) / 24) * Math.PI * 2;
  return Math.sin(ang);
}

/** 0 full day .. 1 full night. Headlights follow this. */
export function nightAmount(d) {
  return clamp((0.22 - sunHeight(d)) / 0.55, 0, 1);
}

/** Blend two colours (0xRRGGBB) by t (0 = a, 1 = b). */
export function mixColor(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  const r = ar + (br - ar) * t;
  const g = ag + (bg - ag) * t;
  const bl = ab + (bb - ab) * t;
  return ((r << 16) | (g << 8) | bl) | 0;
}
