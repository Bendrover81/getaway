// ---------------------------------------------------------------------------
// dev.js  -  Hidden skip tools. Not shown in the controls menu or the HUD
// unless ?dev=1 is on the URL.
//
//   ?dev=1                 skip key ] and boss key B
//   ?dev=1&zone=3          start in zone 3 (1 = Red Centre ... 8 = Queensland)
//   ?dev=1&zone=pilbara
//   ?dev=1&zone=3&boss=1   start in that zone's boss fight
// ---------------------------------------------------------------------------

export function devOn() {
  try {
    return /(?:^|[?&])dev(?:=[^&]*)?(?:&|$)/.test(location.search);
  } catch (e) {
    return false;
  }
}

export function devZoneParam() {
  if (!devOn()) return null;
  try {
    return new URLSearchParams(location.search).get('zone');
  } catch (e) {
    return null;
  }
}

export function devBossParam() {
  if (!devOn()) return false;
  try {
    const v = new URLSearchParams(location.search).get('boss');
    return v === '1' || v === 'true' || v === '';
  } catch (e) {
    return false;
  }
}
