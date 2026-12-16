// ---------------------------------------------------------------------------
// dev.js  -  Hidden skip tools. Not shown in the controls menu or the HUD.
//
//   ?dev=1            enables the skip key  ]  (BracketRight)
//   ?dev=1&zone=3     start in zone 3 (1 = Red Centre ... 8 = Queensland)
//   ?dev=1&zone=pilbara
//
// The key jumps to just before the next zone boundary so the darker music
// cue, the placeholder boss theme, and the next zone can be heard in one go.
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
