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
    this.shortcut = !!o.shortcut;
    this.safe = !!o.safe; // crossing jumps: cops land them, they do not botch
    this.kind = o.kind || (o.big ? 'river' : o.shortcut ? 'curve' : o.safe ? 'cross' : 'jump');
    this.aim = o.aim || null;
    this.solid = false;
    if (this.aim) {
      const ang = Math.atan2(this.aim.x - this.x, this.aim.d - this.d) * (180 / Math.PI);
      this.sprite.setAngle(ang);
    }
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
    if (typeof vehicle.applyJumpKick === 'function') vehicle.applyJumpKick();
    else if (speed > 1) {
      vehicle.vel.x *= RAMP.launchSpeedBoost;
      vehicle.vel.f *= RAMP.launchSpeedBoost;
    }
    const hop = speed < RAMP.minLaunchSpeed;
    // Aimed shortcut: keep every bit of that speed, but point it across the
    // cut so the landing comes back down on the road. Angle never damages you.
    if (this.aim && !hop) {
      const dx = this.aim.x - vehicle.x;
      const dd = this.aim.d - vehicle.d;
      if (dd > 60) {
        const dist = Math.hypot(dx, dd);
        const mag = Math.hypot(vehicle.vel.x, vehicle.vel.f);
        vehicle.vel.x = (dx / dist) * mag;
        vehicle.vel.f = (dd / dist) * mag;
        vehicle.heading = Math.atan2(vehicle.vel.x, Math.max(1, vehicle.vel.f));
      }
    }
    vehicle.rampCooldown = 0.8;
    const launched = Math.hypot(vehicle.vel.x, vehicle.vel.f);
    vehicle.launch(launched, { hop, big: this.big && !hop, guide: !!this.aim && !hop });
    game.onRamp(this, hop ? 'hop' : 'launch');
  }
}
