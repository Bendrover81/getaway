// ---------------------------------------------------------------------------
// Ramp.js  -  A jump ramp. Any contact launches the van.
//
//   * Hitting the ramp — centre, edge, sideways, or mid-drift — LAUNCHES.
//     Full speed is kept and a small kick is added. No damage, no spin.
//     Airtime grows with speed (see airTimeFor in Airborne.js).
//   * Below RAMP.minLaunchSpeed the launch is only a tiny hop, still with
//     no damage and no speed loss.
//   * Missing the ramp entirely (no overlap) does nothing. A croc-river
//     jump that comes down in the water is still game over.
//
// Cop cars do not use this path: CopCar.hitRamp can still botch a jump.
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

  /**
   * Any overlap launches. Entry angle is ignored: a side hit or a drift
   * still leaves the ramp at full speed (plus RAMP.launchSpeedBoost).
   */
  tryLaunch(vehicle, game) {
    const speed = Math.hypot(vehicle.vel.x, vehicle.vel.f);
    const boost = RAMP.launchSpeedBoost;
    if (speed > 1) {
      vehicle.vel.x *= boost;
      vehicle.vel.f *= boost;
    }
    vehicle.rampCooldown = 0.8;
    const hop = speed < RAMP.minLaunchSpeed;
    vehicle.launch(speed * boost, { hop, big: this.big && !hop });
    game.onRamp(this, hop ? 'hop' : 'launch');
  }
}
