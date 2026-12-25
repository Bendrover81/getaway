// Shared "fly up into the camera" comedy for road animals.
// The body spins toward the lens with a shocked face, then tumbles off to
// the side so upcoming traffic and hazards stay readable. Speed is never touched.
import { clamp } from '../utils/math.js';
import { simRandom } from '../sim/rng.js';

export function beginCameraFling(entity, player, faceKey = 'face-shock') {
  entity.state = 'fling';
  entity.flingT = 0;
  entity.flingFromD = entity.d - player.d;
  entity.flingFromX = entity.x - player.x;
  entity.flingAngle = entity.sprite?.angle || 0;
  entity.flingSide = Math.sign(entity.x - player.x) || (simRandom() < 0.5 ? -1 : 1);
  entity.spinDir = simRandom() < 0.5 ? -1 : 1;
  entity.flingFace = faceKey;
  if (entity.sprite) entity.sprite.setDepth(36);
  if (entity.scene?.add) {
    entity.face = entity.scene.add.image(entity.x, entity.y, faceKey).setDepth(48).setScale(0.5);
  }
}

export function stepCameraFling(entity, dt, game, opts = {}) {
  const duration = opts.duration ?? 0.76;
  const baseScale = opts.baseScale ?? 1;
  entity.flingT += dt;
  const u = clamp(entity.flingT / duration, 0, 1);
  const p = game.player;
  const smooth = (t) => {
    const x = clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
  };

  // Rise toward the lens, offset to the hit side so the road ahead stays open.
  const k = smooth(u);
  const along = entity.flingFromD + (18 - entity.flingFromD) * k - 40 * k;
  const relX = entity.flingFromX + entity.flingSide * (70 + 150 * k);
  entity.d = p.d + along;
  entity.x = p.x + relX;

  const arc = Math.sin(Math.PI * Math.min(1, u / 0.88));
  const lift = 36 + 150 * arc;
  const scale = baseScale * (1 + 2.35 * arc);
  const fade = u < 0.74 ? 1 : clamp(1 - (u - 0.74) / 0.26, 0, 1);
  const spin = entity.flingAngle + entity.spinDir * 620 * u;
  const flail = Math.sin(u * 28) * 16;

  entity.sprite
    ?.setPosition(entity.x, entity.y - lift)
    .setScale(scale)
    .setAngle(spin + flail)
    .setAlpha(fade);

  if (entity.face) {
    entity.face
      .setPosition(entity.x + entity.flingSide * 6, entity.sprite.y - 10)
      .setScale(0.48 + arc * 1.15)
      .setAngle(Math.sin(u * 18) * 14)
      .setAlpha(fade);
  }
  if (entity.shadow) {
    entity.shadow
      .setPosition(entity.x + 10, entity.y + 8)
      .setScale(baseScale * (1 - arc * 0.5))
      .setAlpha(0.22 * fade * (1 - arc));
  }

  if (u >= 1) entity.destroy();
}

export function destroyFlingBits(entity) {
  entity.alive = false;
  entity.sprite?.destroy();
  entity.shadow?.destroy();
  entity.face?.destroy();
  entity.shadow = null;
  entity.face = null;
}
