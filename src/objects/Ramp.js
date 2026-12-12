// ---------------------------------------------------------------------------
// Ramp.js  -  A jump ramp. Hit it fast and in the middle to fly.
//
//   * speed >= RAMP.minLaunchSpeed and centre of the car on the ramp -> LAUNCH
//     (airtime grows with speed; see airTimeFor in Airborne.js)
//   * clipping the outer edge of the ramp -> damage + spin
//   * too slow -> only a tiny hop
//
// Later, cop cars can call `tryLaunch(vehicle)` too, with a "jump skill"
// roll, so a pursuer can fail the jump or lose you in the air.
// ---------------------------------------------------------------------------
import { RAMP } from '../config.js';
import Entity, { GROUPS } from './Entity.js';

export default class Ramp extends Entity {
  constructor(scene, o) {
    // big = croc-river bank ramp: launches much further (see RAMP.bigAirMult)
    super(scene, { group: GROUPS.RAMP, x: o.x, d: o.d, tex: o.big ? 'ramp-big' : 'ramp', hitW: RAMP.width, hitH: RAMP.length, depth: 3 });
    this.big = !!o.big;
    this.solid = false;
  }

  onPlayerHit(player, game) {
    if (player.rampCooldown > 0 || player.dead) return;
    this.tryLaunch(player, game);
  }

  /** Works for any vehicle that has x, vel.f, air, launch() and takeHit(). */
  tryLaunch(vehicle, game) {
    const dx = vehicle.x - this.x;
    const half = RAMP.width / 2;
    vehicle.rampCooldown = 0.8;
    if (vehicle.vel.f < RAMP.minLaunchSpeed) {
      vehicle.launch(vehicle.vel.f, { hop: true });          // too slow: little hop
      game.onRamp(this, 'hop');
    } else if (Math.abs(dx) > half * RAMP.edgeFrac) {
      // Missed the ramp's centre: clip the edge and get thrown sideways.
      vehicle.takeHit({ damage: RAMP.edgeDamage, speedLoss: RAMP.edgeSpeedLoss, x: this.x, y: this.y });
      vehicle.heading += Math.sign(dx) * 0.5;
      vehicle.vel.x += Math.sign(dx) * 140;
      game.onRamp(this, 'clip');
    } else {
      vehicle.vel.f *= RAMP.launchSpeedBoost;
      vehicle.launch(vehicle.vel.f, { big: this.big });
      game.onRamp(this, 'launch');
    }
  }
}
