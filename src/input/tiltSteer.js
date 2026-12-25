// ---------------------------------------------------------------------------
// tiltSteer.js  -  Device-orientation steering for phones.
// Tilting the left edge down steers left, and the right edge down steers
// right, in portrait and both landscape holds. A deadzone keeps a slightly
// uneven grip from twitching the car. Discrete left/right feed the same
// input bitmask as the touch pad, keyboard, and controller.
// ---------------------------------------------------------------------------
import { loadMobileSteer, loadTiltSensitivity } from './mobileControls.js';

const SAMPLE_WAIT_MS = 900;

let listening = false;
let lastSample = null;
let neutral = null;
let pendingCalibrate = true;
let permission = 'unknown';
let lastEventAt = 0;
let waitTimer = 0;
let status = '';

function finite(n) {
  const v = Number(n);
  return Number.isFinite(v) ? v : 0;
}

export function normalizeOrientationAngle(angle) {
  let a = finite(angle);
  a = ((a % 360) + 360) % 360;
  if (a > 315 || a <= 45) return 0;
  if (a <= 135) return 90;
  if (a <= 225) return 180;
  return 270;
}

export function screenOrientationAngle(scr, win) {
  const fromScreen = scr?.orientation?.angle;
  if (Number.isFinite(fromScreen)) return fromScreen;
  const fromWindow = win?.orientation;
  if (Number.isFinite(fromWindow)) return fromWindow;
  return 0;
}

/**
 * Left/right tilt in degrees for the current hold.
 * Portrait uses gamma. Landscape-left (90) and landscape-right (270 / -90)
 * use beta with opposite signs so screen-left is always negative.
 */
export function tiltSteerAxis(beta, gamma, angle) {
  const a = normalizeOrientationAngle(angle);
  const b = finite(beta);
  const g = finite(gamma);
  if (a === 90) return b;
  if (a === 270) return -b;
  if (a === 180) return -g;
  return g;
}

/** Comfortable deadzone around 6–8 degrees, nudged by sensitivity. */
export function tiltDeadzone(sensitivity = 'medium') {
  if (sensitivity === 'low') return 8;
  if (sensitivity === 'high') return 6;
  return 7;
}

export function angleDelta(current, origin) {
  let d = finite(current) - finite(origin);
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

/**
 * Map a calibrated tilt sample onto discrete left/right.
 * Inside the deadzone the car drives straight.
 */
export function steerFromTilt({
  beta = 0,
  gamma = 0,
  angle = 0,
  neutral: origin = 0,
  sensitivity = 'medium',
} = {}) {
  const axis = tiltSteerAxis(beta, gamma, angle);
  const delta = angleDelta(axis, origin);
  const deadzone = tiltDeadzone(sensitivity);
  if (delta <= -deadzone) return { left: true, right: false, delta, axis, deadzone };
  if (delta >= deadzone) return { left: false, right: true, delta, axis, deadzone };
  return { left: false, right: false, delta, axis, deadzone };
}

export function tiltPermissionNeeded() {
  try {
    return typeof DeviceOrientationEvent !== 'undefined'
      && typeof DeviceOrientationEvent.requestPermission === 'function';
  } catch (e) {
    return false;
  }
}

export function tiltSensorsPresent() {
  try {
    return typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
  } catch (e) {
    return false;
  }
}

function setStatus(text) {
  status = text || '';
}

export function tiltStatus() {
  return status;
}

export function clearTiltStatus() {
  status = '';
}

export function tiltPermissionState() {
  return permission;
}

function onOrientation(event) {
  if (!event) return;
  const beta = event.beta;
  const gamma = event.gamma;
  if (!Number.isFinite(beta) && !Number.isFinite(gamma)) return;
  const angle = screenOrientationAngle(
    typeof screen !== 'undefined' ? screen : null,
    typeof window !== 'undefined' ? window : null,
  );
  lastSample = { beta: finite(beta), gamma: finite(gamma), angle };
  lastEventAt = Date.now();
  if (pendingCalibrate || neutral == null) {
    neutral = tiltSteerAxis(lastSample.beta, lastSample.gamma, lastSample.angle);
    pendingCalibrate = false;
  }
  if (waitTimer) {
    clearTimeout(waitTimer);
    waitTimer = 0;
  }
  if (status && status.indexOf('Waiting') === 0) setStatus('');
}

export function startTiltListen() {
  if (typeof window === 'undefined') return false;
  if (!tiltSensorsPresent()) {
    permission = 'unavailable';
    setStatus('Tilt sensors are not available on this device. Staying on Touch Pad.');
    return false;
  }
  if (listening) return true;
  window.addEventListener('deviceorientation', onOrientation);
  listening = true;
  return true;
}

export function stopTiltListen() {
  if (!listening || typeof window === 'undefined') {
    listening = false;
    return;
  }
  window.removeEventListener('deviceorientation', onOrientation);
  listening = false;
}

export function calibrateTilt() {
  pendingCalibrate = true;
  if (lastSample) {
    neutral = tiltSteerAxis(lastSample.beta, lastSample.gamma, lastSample.angle);
    pendingCalibrate = false;
    setStatus('Tilt recalibrated. Hold the phone how you want to drive straight.');
    return true;
  }
  setStatus('Hold the phone steady to set the straight-ahead angle.');
  return false;
}

export function tiltNeutral() {
  return neutral;
}

export function tiltSteerState() {
  if (loadMobileSteer() !== 'tilt' || !lastSample || neutral == null) {
    return { left: false, right: false, ready: false };
  }
  const mapped = steerFromTilt({
    ...lastSample,
    neutral,
    sensitivity: loadTiltSensitivity(),
  });
  return { left: mapped.left, right: mapped.right, ready: true, delta: mapped.delta };
}

/**
 * Ask for motion permission inside a tap handler (required on iOS).
 * Resolves { ok, reason, message }.
 */
export async function requestTiltPermission() {
  if (!tiltSensorsPresent()) {
    permission = 'unavailable';
    const message = 'Tilt sensors are not available on this device. Staying on Touch Pad.';
    setStatus(message);
    return { ok: false, reason: 'unavailable', message };
  }
  if (tiltPermissionNeeded()) {
    try {
      const result = await DeviceOrientationEvent.requestPermission();
      if (result !== 'granted') {
        permission = 'denied';
        const message = 'Tilt needs motion permission. Staying on Touch Pad.';
        setStatus(message);
        return { ok: false, reason: 'denied', message };
      }
    } catch (e) {
      permission = 'denied';
      const message = 'Tilt needs motion permission. Staying on Touch Pad.';
      setStatus(message);
      return { ok: false, reason: 'denied', message };
    }
  }
  permission = 'granted';
  startTiltListen();
  calibrateTilt();
  if (!lastSample) {
    setStatus('Waiting for tilt sensors…');
    if (typeof window !== 'undefined') {
      if (waitTimer) clearTimeout(waitTimer);
      waitTimer = window.setTimeout(() => {
        waitTimer = 0;
        if (!lastSample && loadMobileSteer() === 'tilt') {
          permission = 'unavailable';
          setStatus('Tilt sensors did not respond. Staying on Touch Pad.');
        }
      }, SAMPLE_WAIT_MS);
    }
  } else {
    setStatus('Tilt steering on. Hold the phone how you want to drive straight.');
  }
  return { ok: true, reason: 'granted', message: status };
}

export function tiltHasSample() {
  return !!lastSample && lastEventAt > 0;
}

/** Drop live steer without forgetting the saved Touch Pad / Tilt choice. */
export function clearTiltSteer() {
  return { left: false, right: false };
}

export function bootTiltSteer() {
  if (loadMobileSteer() === 'tilt' && permission !== 'denied') {
    startTiltListen();
    pendingCalibrate = true;
  }
}

export function syncTiltForRun() {
  if (loadMobileSteer() !== 'tilt') {
    stopTiltListen();
    return;
  }
  startTiltListen();
  pendingCalibrate = true;
  if (lastSample) {
    neutral = tiltSteerAxis(lastSample.beta, lastSample.gamma, lastSample.angle);
    pendingCalibrate = false;
  }
}
