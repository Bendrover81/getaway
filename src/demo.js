// ---------------------------------------------------------------------------
// demo.js  -  Free Zone 1 demo. On when the page is demo.html or ?demo=1.
// The demo never leaves the Red Centre and never shows later zones or bosses.
// ---------------------------------------------------------------------------

let forced = null;

/** Test helper. Pass null to read the real page / URL again. */
export function setDemoMode(on) {
  forced = on == null ? null : !!on;
}

export function demoOn() {
  if (forced != null) return forced;
  try {
    if (typeof window !== 'undefined' && window.__GETAWAY_DEMO__) return true;
    if (typeof location === 'undefined') return false;
    const path = String(location.pathname || '');
    if (/(?:^|\/)demo\.html$/i.test(path)) return true;
    const q = String(location.search || '');
    return /(?:^|[?&])demo(?:=1|=true|=)?(?:&|$)/.test(q);
  } catch (e) {
    return false;
  }
}

/** Competitive pot, wallet, and leaderboard chrome stay off in the demo. */
export function competitiveUiOn() {
  return !demoOn();
}

/** GitHub Pages base-aware link to a sibling HTML page. */
export function pageHref(name) {
  const file = String(name || '').replace(/^\//, '');
  try {
    const base = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || './';
    return `${base}${file}`;
  } catch (e) {
    return file;
  }
}

export function howItWorksHref() {
  return pageHref('how-it-works.html');
}

export function openHowItWorks() {
  try {
    window.location.href = howItWorksHref();
  } catch (e) { /* Node tests have no window */ }
}

export function openExternal(url) {
  const href = String(url || '').trim();
  if (!href) return false;
  try {
    window.open(href, '_blank', 'noopener,noreferrer');
    return true;
  } catch (e) {
    return false;
  }
}

/**
 * Demo + ?dev=1 may still use skip / boss keys, but never a start zone past 1.
 * Unknown or later zones collapse to the Red Centre.
 */
export function demoSafeZoneParam(zone) {
  if (!demoOn()) return zone;
  if (zone == null || zone === '') return null;
  const raw = String(zone).trim().toLowerCase();
  if (raw === '1' || raw === 'red' || raw === 'red centre' || raw === 'redcenter') return '1';
  return '1';
}
