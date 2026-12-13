// ---------------------------------------------------------------------------
// Pothole.js  -  A pothole in the bitumen (very Aussie).
//
//   * Drives over it (grounded): small jolt, a little speed loss, brief light
//     wobble, tiny damage. Keeps the speed flowing; does not break drifts.
//   * Airborne cars fly over it (GameScene skips hazards while airborne).
//
// Uses GROUPS.HAZARD: not solid, you drive over it, but it hurts.
// ---------------------------------------------------------------------------
import Entity, { GROUPS } from './Entity.js';
import { POTHOLE } from '../config.js';
import { rand } from '../utils/math.js';

export default class Pothole extends Entity {
  constructor(scene, o) {
    const size = POTHOLE.size;
    super(scene, {
      group: GROUPS.HAZARD, x: o.x, d: o.d, tex: 'pothole',
      hitW: size * 0.8, hitH: size * 0.8, depth: 2, angle: rand(0, 360),
      scale: rand(0.85, 1.15),
    });
    this.hit = false; // each pothole only jolts you once
  }

  onPlayerHit(player, game) {
    if (this.hit || player.dead || player.airborne) return;
    this.hit = true;
    // Flavour, not punishment: small speed loss, brief light wobble, tiny damage.
    // Does NOT break drifts, no tyre blowouts.
    player.potholeHit(POTHOLE.damage, POTHOLE.speedLoss);
    player.addWobble(POTHOLE.wobbleTime);
    game.onPothole(this);
  }
}
