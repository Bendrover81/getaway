// ---------------------------------------------------------------------------
// RoughPatch.js  -  Rubble on the off-road. Not solid: it just slows you and
// shakes the camera more while you drive over it. (Uses GROUPS.ZONE, the same
// group oil slicks will use next iteration.)
// ---------------------------------------------------------------------------
import Entity, { GROUPS } from './Entity.js';
import { rand } from '../utils/math.js';

export default class RoughPatch extends Entity {
  constructor(scene, o) {
    super(scene, { group: GROUPS.ZONE, x: o.x, d: o.d, tex: 'rough', hitW: 80, hitH: 100, depth: 3, angle: rand(0, 360) });
    this.solid = false;
    this.zoneType = 'rough';
  }

  onPlayerHit(player) {
    player.onRough = true;
  }
}
