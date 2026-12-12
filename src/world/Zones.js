// ---------------------------------------------------------------------------
// Zones.js  -  Which landscape are we in at distance d?
//
//   Red Centre  ->  Top End  ->  Red Centre  ->  ...   (see ZONES in config.js)
//
// `topEndMix(d)` returns 0 in the Red Centre, 1 in the Top End, and a smooth
// value in between so colours can fade from one to the other.
// ---------------------------------------------------------------------------
import { ZONES } from '../config.js';
import { smoothstep } from '../utils/math.js';

/** 0 = Red Centre, 1 = Top End. */
export function topEndMix(d) {
  if (d < ZONES.firstTopEndD - ZONES.blend / 2) return 0;
  // position inside the repeating pair of segments (Top End first)
  const rel = d - (ZONES.firstTopEndD - ZONES.blend / 2);
  const period = ZONES.segmentLen * 2;
  const x = ((rel % period) + period) % period; // 0 .. period
  const b = ZONES.blend;
  const topLen = ZONES.segmentLen;
  if (x < b) return smoothstep(0, b, x);                        // into Top End
  if (x < topLen) return 1;                                      // Top End
  if (x < topLen + b) return 1 - smoothstep(0, b, x - topLen);   // back to Red Centre
  return 0;
}

export function zoneName(d) {
  return topEndMix(d) >= 0.5 ? 'TOP END' : 'RED CENTRE';
}

/** All Top End segments that overlap [from, to], as [{start, end}] in distance. */
export function topEndSegments(from, to) {
  const out = [];
  const period = ZONES.segmentLen * 2;
  const first = ZONES.firstTopEndD;
  let k = Math.floor((from - first) / period) - 1;
  for (;; k++) {
    const start = first + k * period;
    const end = start + ZONES.segmentLen;
    if (start > to) break;
    if (end < from) continue;
    out.push({ start, end });
  }
  return out;
}

/** Blend two colours (0xRRGGBB) by t (0 = a, 1 = b). */
export function mixColor(a, b, t) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return ((ar + (br - ar) * t) << 16 | (ag + (bg - ag) * t) << 8 | (ab + (bb - ab) * t)) | 0;
}
