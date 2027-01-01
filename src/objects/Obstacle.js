// ---------------------------------------------------------------------------
// Obstacle.js  -  Cones, barrels, bushes, rocks, barriers, police cars,
// slow civilian traffic and broken-down cars. One class, driven by the table
// in config.js (OBSTACLES), so adding a new obstacle is mostly data.
// ---------------------------------------------------------------------------
import { OBSTACLES, HIT_REF_SPEED, ROAD_HALF, ROAD } from '../config.js';
import Entity, { GROUPS } from './Entity.js';
import { centerX, roadAngle, dirtCenterX } from '../world/RoadPath.js';
import { clamp, rand, hash } from '../utils/math.js';
import { simRandom } from '../sim/rng.js';
import { isColourblind } from '../systems/settings.js';

export default class Obstacle extends Entity {
  /**
   * @param {Phaser.Scene} scene
   * @param {string} defKey  key into OBSTACLES
   * @param {object} o  { x, d, angle, tint, rbId, speedF }
   */
  constructor(scene, defKey, o) {
    const def = OBSTACLES[defKey];
    super(scene, {
      group: GROUPS.SOLID, x: o.x, d: o.d, tex: o.tex || def.tex, hitW: def.hitW, hitH: def.hitH,
      depth: def.depth, tint: o.tint, angle: o.angle,
    });
    this.def = def;
    this.defKey = defKey;
    this.solid = true;
    if (o.solid === false) this.solid = false;   // scenery-style decorative objects
    if (def.zone) {
      this.zoneType = def.zone;                   // e.g. spinifex = slowdown zone
      this.group = GROUPS.ZONE;
    }
    this.rbId = o.rbId ?? null;          // set for pieces of a police roadblock
    this.speedF = o.speedF ?? 0;         // forward speed of traffic (px/s)
    this.road = o.road === 'dirt' ? 'dirt' : 'tarmac';
    const anchor = this.road === 'dirt' ? dirtCenterX(o.d) : centerX(o.d);
    this.offset = o.lane != null ? o.lane : (o.x - anchor); // lane offset; traffic keeps it
    this.knocked = false;
    this.fade = 0;
    this.vx = 0; this.vd = 0; this.spin = 0;
    this.lightTimer = rand(0, 0.2);
    this.smokeTimer = 0;
    this.badge = null;
    this.laneT = 0;
    this.laneTarget = null;
    if (defKey === 'bendsign' || defKey === 'jumpsign') {
      const tw = this.sprite.width || 288;
      this.sprite.setScale(96 / tw);
    }
    if (def.kind === 'traffic' && o.badge) {
      this.badge = scene.add.image(o.x, -o.d, `badge-${o.badge}`).setDepth((def.depth ?? 10) + 1).setVisible(false);
    }
  }

  update(dt, game) {
    if (this.knocked) {
      if (this.badge) this.badge.setVisible(false);
      // Flying away after being hit: slide, spin, then fade out.
      this.x += this.vx * dt;
      this.d += this.vd * dt;
      this.vx *= Math.exp(-1.6 * dt);
      this.vd *= Math.exp(-1.6 * dt);
      this.sprite.angle += this.spin * dt;
      this.fade += dt;
      this.sprite.setAlpha(clamp(1 - (this.fade - 0.8) / 0.8, 0, 1));
      if (this.fade > 1.6) {
        this.alive = false;
        this.sprite.destroy();
        if (this.badge) { this.badge.destroy(); this.badge = null; }
      }
      else this.syncSprite();
      return;
    }

    if (this.def.kind === 'traffic' || this.def.kind === 'heavy') {
      this.d += this.speedF * dt;
      let sway = 0;
      if (this.def.wobble) {
        // road-train trailers sway from side to side (each one a bit out of phase)
        this.wobbleT = (this.wobbleT ?? simRandom() * 6) + dt;
        sway = Math.sin(this.wobbleT * this.def.wobbleFreq * Math.PI * 2) * this.def.wobble;
      }
      if (this.defKey === 'pplate' && this.road !== 'dirt') {
        this.laneT += dt;
        if (this.laneT > 2.1) {
          this.laneT = 0;
          const dir = hash(this.d * 0.19 + this.laneT) < 0.5 ? -1 : 1;
          const next = this.offset + dir * ROAD.laneWidth;
          const lim = ROAD_HALF - 28;
          this.laneTarget = clamp(next, -lim, lim);
        }
        if (this.laneTarget != null) {
          const step = (this.laneTarget - this.offset) * Math.min(1, dt * 2.1);
          this.offset += step;
        }
      }
      const anchor = this.road === 'dirt' ? dirtCenterX(this.d) : centerX(this.d);
      this.x = anchor + this.offset + sway;  // keep to our lane around the bends
      this.sprite.setAngle((roadAngle(this.d) * 180) / Math.PI);
      this.syncSprite();
      if (this.badge) {
        const show = isColourblind() && !this.knocked;
        this.badge.setVisible(show).setPosition(this.x, this.y).setAngle(this.sprite.angle).setScale(0.85);
      }
    }

    if (this.def.lights) { // flash red/blue
      this.lightTimer -= dt;
      if (this.lightTimer <= 0) {
        this.lightTimer = 0.18;
        this.flip = !this.flip;
        this.sprite.setTexture(this.flip ? 'police_b' : 'police_a');
      }
    }

    if (this.defKey === 'broken') { // smoking engine
      this.smokeTimer -= dt;
      if (this.smokeTimer <= 0 && Math.abs(this.d - game.player.d) < 900) {
        this.smokeTimer = 0.14;
        game.particles.emit({
          x: this.x + rand(-6, 6), y: this.y - 28, vx: rand(-8, 8), vy: rand(-40, -15),
          life: 1.0, s0: 0.5, s1: 1.4, a0: 0.5, a1: 0, tint: 0x555555,
        });
      }
    }
  }

  onPlayerHit(player, game) {
    if (this.zoneType) {
      if (player.airborne) return;
      // Ice only loosens grip. It must not slow the van.
      if (this.zoneType === 'ice') player.onIce = true;
      else player.onRough = true; // spinifex / billabong: a slowdown patch
      return;
    }
    if (!this.solid || this.def.kind === 'decor') return;
    const def = this.def;

    // Damage scales with how fast we hit it (relative to the object's own speed).
    const rel = Math.max(0, player.vel.f - this.speedF);
    const scale = clamp(rel / HIT_REF_SPEED, 0.4, 1.6);
    const hit = player.takeHit({ damage: def.damage * scale, speedLoss: def.speedLoss, x: this.x, y: this.y });
    if (hit) game.onCollision(this, scale);

    // Traffic gets knocked aside. Anything solid only shoves you sideways —
    // it must not rewind the van or park it.
    if (def.kind === 'static' || def.kind === 'heavy') this.pushPlayerOut(player);
    else this.knockAway(player);
  }

  /** Cones, barrels, cars... fly off in the direction we were travelling. */
  knockAway(player) {
    this.knocked = true;
    this.solid = false;
    const side = this.x >= player.x ? 1 : -1;
    const heavy = this.def.kind === 'traffic' ? 0.4 : 1;
    // Hash, not Math.random: knock paths must replay, and must not consume the spawn stream.
    const knock = hash(this.x * 0.17 + this.d * 0.31 + 19);
    const spinN = hash(this.d * 0.23 + this.x * 0.11 + 7);
    this.vx = side * (90 + knock * 130) * heavy + player.vel.x * 0.4;
    this.vd = Math.max(player.vel.f, this.speedF) * (this.def.kind === 'traffic' ? 0.9 : 1.1);
    this.spin = side * (300 + spinN * 400) * heavy;
  }

  destroy() {
    if (this.badge) { this.badge.destroy(); this.badge = null; }
    super.destroy();
  }

  /** Glance off sideways. Never rewind distance or kill forward speed. */
  pushPlayerOut(player) {
    const pr = player.hitRect(), er = this.rect();
    const ox = Math.min(pr.r, er.r) - Math.max(pr.l, er.l);
    if (ox <= 0) return;
    const dir = player.x <= this.x ? -1 : 1;
    player.x += dir * (ox + 2);
    if (player.vel.x * dir < 0) player.vel.x *= -0.3;
  }
}
