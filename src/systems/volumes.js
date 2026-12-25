// ---------------------------------------------------------------------------
// volumes.js  -  Music (Radio) and SFX (Engine & Chase) levels.
// Both persist in localStorage and both go silent when Mute (M) is on.
// ---------------------------------------------------------------------------

const MUSIC_KEY = 'getaway.musicVolume';
const SFX_KEY = 'getaway.sfxVolume';
const MUTE_KEY = 'getaway.muted';

const listeners = new Set();

function readNum(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null || raw === '') return fallback;
    const n = Number(raw);
    if (!Number.isFinite(n)) return fallback;
    return clamp01(n);
  } catch (e) {
    return fallback;
  }
}

function write(key, value) {
  try { localStorage.setItem(key, String(value)); } catch (e) { /* private mode */ }
}

export function clamp01(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

export function isMuted() {
  try { return localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { return false; }
}

let musicVolume = readNum(MUSIC_KEY, 0.72);
let sfxVolume = readNum(SFX_KEY, 1);

function notify() {
  for (const fn of listeners) fn({ musicVolume, sfxVolume, muted: isMuted() });
}

export function onVolumeChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getMusicVolume() { return musicVolume; }
export function getSfxVolume() { return sfxVolume; }

export function setMusicVolume(v) {
  musicVolume = clamp01(v);
  write(MUSIC_KEY, musicVolume);
  notify();
  return musicVolume;
}

export function setSfxVolume(v) {
  sfxVolume = clamp01(v);
  write(SFX_KEY, sfxVolume);
  notify();
  return sfxVolume;
}

/** Effective radio gain after mute. */
export function musicGain() {
  return isMuted() ? 0 : musicVolume;
}

/** Effective chase / engine / one-shot gain after mute. */
export function sfxGain() {
  return isMuted() ? 0 : sfxVolume;
}

export function reloadVolumes() {
  musicVolume = readNum(MUSIC_KEY, 0.72);
  sfxVolume = readNum(SFX_KEY, 1);
  notify();
  return { musicVolume, sfxVolume };
}
