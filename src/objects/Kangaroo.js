// ---------------------------------------------------------------------------
// Kangaroo.js  -  A kangaroo that bounds in from the dirt and hops ACROSS the
// road. Timing is deliberately unpredictable:
//   * waits a random time between hops
//   * sometimes stops mid-road and looks around
//   * if it hasn't started and the car is close, it may turn and run away
//
// Each hop is a little arc: the sprite grows and lifts, and its shadow stays
// on the ground and separates from it. A roo only COLLIDES when it is on the
// ground or low in a hop (below ROO.lowHeight).
// ---------------------------------------------------------------------------
import { ROO, ROAD_HALF } from '../config.js';
import Entity, { GROUPS } from './Entity.js';
import { centerX, roadAngle } from '../world/RoadPath.js';
import { clamp } from '../utils/math.js';
import { simRand, simChance } from '../sim/rng.js';
import { beginCameraFling, stepCameraFling, destroyFlingBits } from './cameraFling.js';

const DEG = 180 / Math.PI;

export default class Kangaroo extends Entity {
  /**
   * @param {Phaser.Scene} scene
   * @param {object} o { side: -1|1 (starts on this side), d, offsetD }
   */
  constructor(scene, o) {
    const side = o.side;
    const startOff = side * (ROAD_HALF + ROO.startOffset);
    super(scene, {
      group: GROUPS.SOLID, x: centerX(o.d) + startOff, d: o.d, tex: 'kangaroo',
      hitW: ROO.hitW, hitH: ROO.hitH, depth: 14,
    });
    this.side = side;                 // -1 = came from the left, heading right
    this.dir = -side;                 // travel direction across the road
    this.solid = true;
    this.startOff = startOff;
    this.endOff = this.dir * (ROAD_HALF + ROO.endOffset);
    this.off = startOff;              // sideways offset from road centre
    this.startD = o.d;
    this.delay = o.delay ?? 0;        // wait before the first hop (staggers a mob)

    this.state = 'wait';              // wait | hop | done
    this.timer = this.delay + simRand(ROO.pauseMin, ROO.pauseMax);
    this.hopT = 0;
    this.hopFrom = this.off;
    this.hopTo = this.off;
    this.height = 0;
    this.paused = false;
    this.scared = false;
    this.hasHopped = false;
    this.hit = false;
    this.landT = 0;
    this.crouch = 0;

    this.sprite.setScale(ROO.drawScale);
    this.shadow = scene.add.image(this.x, this.y, 'puff').setTint(0x000000).setAlpha(0.3).setDepth(4)
      .setScale(1.1 * ROO.drawScale, 1.6 * ROO.drawScale);
  }

  update(dt, game) {
    if (!this.alive || !this.sprite) return;
    if (this.state === 'fling') {
      if (this.alive) stepCameraFling(this, dt, game, { duration: ROO.flingTime, baseScale: ROO.drawScale });
      return;
    }
    const p = game.player;
    if (this.state !== 'done') this.think(dt, p);
    this.place();
  }

  think(dt, p) {
    if (this.state === 'wait') {
      this.timer -= dt;
      this.height = 0;
      this.landT = Math.max(0, this.landT - dt);
      this.crouch = this.timer < 0.18 ? 1 - this.timer / 0.18 : 0;

      // A roo still on the shoulder may bolt away if the car is bearing down on it.
      if (!this.scared && !this.hasHopped && Math.abs(this.d - p.d) < ROO.scareRadius && Math.abs(this.x - p.x) < 700) {
        this.scared = true;
        if (simChance(ROO.scareChance)) {
          this.dir = this.side;                          // run back out into the dirt
          this.endOff = this.side * (ROAD_HALF + ROO.endOffset + 300);
        }
      }
      if (this.timer <= 0) this.startHop();
      return;
    }

    if (this.state === 'hop') {
      this.hopT += dt / ROO.hopDuration;
      const u = clamp(this.hopT, 0, 1);
      this.off = this.hopFrom + (this.hopTo - this.hopFrom) * u;
      this.d = this.hopD0 + ROO.hopForward * u;
      this.height = ROO.hopHeight * 4 * u * (1 - u);
      if (this.hopT >= 1) {
        this.height = 0;
        this.landT = 0.12;
        this.crouch = 0;
        const reachedEnd = this.dir > 0 ? this.off >= this.endOff : this.off <= this.endOff;
        if (reachedEnd) {
          this.state = 'done';
          this.solid = false;
          this.fadeOut();
        } else {
          this.state = 'wait';
          // sometimes stop and look around when in the middle of the road
          const midRoad = Math.abs(this.off) < ROAD_HALF * 0.7;
          if (midRoad && !this.paused && simChance(ROO.midRoadPauseChance)) {
            this.paused = true;
            this.timer = ROO.midRoadPauseTime * simRand(0.6, 1.4);
          } else {
            this.timer = simRand(ROO.pauseMin, ROO.pauseMax);
          }
        }
      }
    }
  }

  startHop() {
    this.hasHopped = true;
    this.state = 'hop';
    this.hopT = 0;
    this.hopFrom = this.off;
    this.hopD0 = this.d;
    const step = ROO.hopDistance * simRand(0.8, 1.2);
    this.hopTo = this.dir > 0 ? Math.min(this.off + step, this.endOff) : Math.max(this.off - step, this.endOff);
  }

  fadeOut() {
    this.scene.tweens.add({ targets: [this.sprite, this.shadow], alpha: 0, duration: 500, onComplete: () => { this.alive = false; this.destroy(); } });
  }

  place() {
    if (!this.sprite || !this.shadow) return;
    this.x = centerX(this.d) + this.off;
    const face = (this.dir > 0 ? 90 : -90) + roadAngle(this.d) * DEG; // facing across the road
    const lift = this.height;
    const base = ROO.drawScale;
    const stretch = this.state === 'hop' ? 1 + lift * 0.016 : 1;
    const squash = this.landT > 0 ? 1.12 : 1 - this.crouch * 0.16;
    const scaleX = base * squash * (this.state === 'hop' ? 0.94 : 1);
    const scaleY = base * stretch * (this.landT > 0 ? 0.86 : 1 + this.crouch * 0.08);
    const sh = 1 - lift * 0.012;
    this.sprite.setPosition(this.x, this.y - lift * 0.6).setAngle(face).setScale(scaleX, scaleY);
    this.shadow.setPosition(this.x + lift * 0.35, this.y + lift * 0.5).setAngle(face)
      .setScale(1.1 * base * sh * (1.15 - lift * 0.004), 1.6 * base * sh);
    this.shadow.setAlpha((0.34 - lift * 0.002) * this.sprite.alpha);
  }

  /** Only collides while on the ground or low in the hop. */
  get hittable() {
    return this.solid && this.height < ROO.lowHeight;
  }

  onPlayerHit(player, game) {
    if (!this.hittable || this.hit) return;
    // soft: don't cancel a drift. A roo is a light bump, not a crash.
    player.takeHit({
      damage: ROO.damage, speedLoss: 0, x: this.x, y: this.y, roo: true, soft: true,
    });
    this.hit = true;
    this.solid = false;
    game.onRooHit(this);
    beginCameraFling(this, player, 'face-roo');
  }

  destroy() {
    destroyFlingBits(this);
    this.sprite?.destroy();
    this.shadow?.destroy();
    this.sprite = null;
    this.shadow = null;
  }
}
