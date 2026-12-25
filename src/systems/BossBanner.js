// ---------------------------------------------------------------------------
// BossBanner.js  -  Arcade boss-intro banner state. Presentation only:
// the fight itself never waits on this, and the van never stops.
// Demo mode may only ever show Big Kev.
// ---------------------------------------------------------------------------
import { BOSSES } from './BossCatalog.js';

export const BANNER_MS = 2200;
/** Upper HUD band. Bottom stays well above the road / traffic ahead. */
export const BANNER_BAND = { y: 44, h: 50, maxBottom: 72 };

const BY_ID = {};
for (const def of Object.values(BOSSES)) BY_ID[def.id] = def;

export function bossById(id) {
  return BY_ID[id] || null;
}

/**
 * Build the banner payload for a boss intro.
 * Demo mode returns null for every boss except Big Kev.
 */
export function bannerPayload(input, { demo = false } = {}) {
  const src = typeof input === 'string' ? (bossById(input) || { name: input }) : (input || {});
  const id = src.id || src.bossId || '';
  let def = bossById(id);
  if (!def && src.name) {
    def = Object.values(BOSSES).find((b) => b.name === src.name) || src;
  }
  if (!def) def = src;
  if (!def || !def.name) return null;
  if (demo && def.id !== 'kev') return null;
  return {
    id: def.id,
    name: def.name,
    clue: def.clue || src.clue || src.phrase || '',
    portrait: def.portrait || src.portrait || 'port-kev',
    durationMs: BANNER_MS,
    band: BANNER_BAND,
  };
}

export function bannerFitsBand(band = BANNER_BAND) {
  const y = band.y ?? BANNER_BAND.y;
  const h = band.h ?? BANNER_BAND.h;
  const maxBottom = band.maxBottom ?? BANNER_BAND.maxBottom;
  return y >= 20 && y + h / 2 <= maxBottom && maxBottom <= 80;
}
