// ---------------------------------------------------------------------------
// mobileControls.js  -  Phone driving options saved on this device.
// Auto-Gas, Touch Pad, and Hold are the defaults so existing play stays
// familiar until the player picks something else in Controls.
// ---------------------------------------------------------------------------

export const MOBILE_GAS_KEY = 'getaway.mobileGas';
export const MOBILE_STEER_KEY = 'getaway.mobileSteer';
export const TILT_SENS_KEY = 'getaway.tiltSensitivity';
export const MOBILE_GUN_KEY = 'getaway.mobileGun';

export const MOBILE_GAS_MODES = ['auto', 'button'];
export const MOBILE_STEER_MODES = ['touch', 'tilt'];
export const TILT_SENS_LEVELS = ['low', 'medium', 'high'];
export const MOBILE_GUN_MODES = ['hold', 'toggle'];

export const MOBILE_DEFAULTS = {
  gas: 'auto',
  steer: 'touch',
  tiltSensitivity: 'medium',
  gun: 'hold',
};

function read(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}

function write(key, value) {
  try { localStorage.setItem(key, value); } catch (e) { /* private mode */ }
}

function remove(key) {
  try { localStorage.removeItem(key); } catch (e) { /* private mode */ }
}

function pick(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

export function loadMobileGas() {
  return pick(read(MOBILE_GAS_KEY), MOBILE_GAS_MODES, MOBILE_DEFAULTS.gas);
}

export function saveMobileGas(value) {
  const next = pick(value, MOBILE_GAS_MODES, MOBILE_DEFAULTS.gas);
  write(MOBILE_GAS_KEY, next);
  return next;
}

export function loadMobileSteer() {
  return pick(read(MOBILE_STEER_KEY), MOBILE_STEER_MODES, MOBILE_DEFAULTS.steer);
}

export function saveMobileSteer(value) {
  const next = pick(value, MOBILE_STEER_MODES, MOBILE_DEFAULTS.steer);
  write(MOBILE_STEER_KEY, next);
  return next;
}

export function loadTiltSensitivity() {
  return pick(read(TILT_SENS_KEY), TILT_SENS_LEVELS, MOBILE_DEFAULTS.tiltSensitivity);
}

export function saveTiltSensitivity(value) {
  const next = pick(value, TILT_SENS_LEVELS, MOBILE_DEFAULTS.tiltSensitivity);
  write(TILT_SENS_KEY, next);
  return next;
}

export function loadMobileGun() {
  return pick(read(MOBILE_GUN_KEY), MOBILE_GUN_MODES, MOBILE_DEFAULTS.gun);
}

export function saveMobileGun(value) {
  const next = pick(value, MOBILE_GUN_MODES, MOBILE_DEFAULTS.gun);
  write(MOBILE_GUN_KEY, next);
  return next;
}

export function resetMobileControls() {
  remove(MOBILE_GAS_KEY);
  remove(MOBILE_STEER_KEY);
  remove(TILT_SENS_KEY);
  remove(MOBILE_GUN_KEY);
  return { ...MOBILE_DEFAULTS };
}

export function mobileGasLabel(mode = loadMobileGas()) {
  return mode === 'button' ? 'GAS Button' : 'Auto-Gas';
}

export function mobileSteerLabel(mode = loadMobileSteer()) {
  return mode === 'tilt' ? 'Tilt' : 'Touch Pad';
}

export function tiltSensitivityLabel(level = loadTiltSensitivity()) {
  if (level === 'low') return 'Low';
  if (level === 'high') return 'High';
  return 'Med';
}

export function mobileGunLabel(mode = loadMobileGun()) {
  return mode === 'toggle' ? 'Toggle' : 'Hold';
}
