// ---------------------------------------------------------------------------
// CameraRig.js  -  Controls the main camera.
//
//   * LOCKED to the car: the car always stays at the same spot on screen
//     (horizontally centred) and the world scrolls past it.
//   * ZOOMS OUT as speed rises (and extra for turbo) so you still see enough
//     road ahead, and it feels like a wider field of view = speed.
//   * SHAKE: impulses (crashes, landings) + a rumble near top speed +
//     jitter on dirt.
//
// Phaser zooms about the middle of the screen, so to put the car at
// `playerScreenY` we offset the camera centre accordingly.
// ---------------------------------------------------------------------------
import { GAME_WIDTH, GAME_HEIGHT, ROAD, CAMERA, TURBO, OFFROAD, ROUGH } from '../config.js';
import { clamp, lerp, damp, rand } from '../utils/math.js';

export default class CameraRig {
  constructor(scene, player) {
    this.cam = scene.cameras.main;
    this.player = player;
    this.zoom = CAMERA.zoomSlow;
    this.shake = 0;       // impulse shake in px (decays)
    this.view = { cx: 0, cy: 0, halfW: 0, halfH: 0 }; // visible world rectangle
    this.apply(0);
  }

  /** Add an impulse of shake (px). */
  kick(amount) {
    this.shake = Math.max(this.shake, amount);
  }

  /** Punchy FOV kick when turbo starts: snap zoomed out, ease back. */
  turboKick() {
    this.fovKick = TURBO.kickZoom;
  }

  update(dt) {
    const p = this.player;
    const speed01 = clamp(p.vel.f / CAMERA.zoomSpeedRef, 0, 1);

    // --- zoom out with speed
    let targetZoom = lerp(CAMERA.zoomSlow, CAMERA.zoomFast, speed01);
    if (p.turboActive) targetZoom -= TURBO.zoomOut;
    this.fovKick = (this.fovKick ?? 0) * Math.exp(-TURBO.kickDecay * dt);
    targetZoom -= this.fovKick;
    if (p.air.active) targetZoom -= 0.05 * Math.sin(Math.PI * p.air.progress);
    this.zoom = damp(this.zoom, targetZoom, CAMERA.zoomRate, dt);

    this.apply(dt);
  }

  apply(dt) {
    const p = this.player;
    const zoom = this.zoom;

    // --- shake
    this.shake *= Math.exp(-CAMERA.shakeDecay * dt);
    const top = clamp((p.vel.f / CAMERA.zoomSpeedRef - CAMERA.speedShakeStart) / (1.5 - CAMERA.speedShakeStart), 0, 1);
    let amp = this.shake + top * CAMERA.speedShakeAmp;
    amp += OFFROAD.camJitter * Math.max(p.offroad, p.far * 1.6) * clamp(p.vel.f / 400, 0, 1);
    if (p.onRough) amp += ROUGH.extraJitter;
    const sx = rand(-1, 1) * amp, sy = rand(-1, 1) * amp;

    // --- lock onto the car. The view centre is above the car by this much:
    // At speed the van sits slightly lower so more of the road ahead is on screen.
    // When cops are right behind you (`chaseView` 0..1, set by CopManager) that
    // look-ahead eases back up to chaseViewScreenY so you can see them and your drops.
    this.chaseLerp = damp(this.chaseLerp ?? 0, this.chaseView ?? 0, CAMERA.chaseViewRate, dt);
    const speed01 = clamp(p.vel.f / CAMERA.zoomSpeedRef, 0, 1);
    const aheadY = ROAD.playerScreenY + CAMERA.speedLookAhead * speed01;
    const screenY = lerp(aheadY, CAMERA.chaseViewScreenY, this.chaseLerp);
    const centerY = p.y - (screenY - 0.5) * GAME_HEIGHT / zoom;
    this.cam.setZoom(zoom);
    this.cam.setScroll(p.x + sx - GAME_WIDTH / 2, centerY + sy - GAME_HEIGHT / 2);

    const v = this.view;
    v.cx = p.x;
    v.cy = centerY;
    v.halfW = GAME_WIDTH / 2 / zoom + 30;
    v.halfH = GAME_HEIGHT / 2 / zoom + 30;
  }
}
