// ---------------------------------------------------------------------------
// CopCar.js  -  One pursuing police car.
//
// The chase gap (PursuitPressure) decides WHERE a cop wants to be:
//   big gap      -> far behind (off screen)
//   small gap    -> on your bumper
//   gap < boxGap -> alongside, boxing you in from both sides, ramming + shooting
// The cop then drives toward that spot, but its top speed (COPS.maxSpeed) is
// always BELOW yours, so at top speed it can never catch you.
//
// States:  chase | spin (hit your oil) | wreck | croc (taken by crocs) | gone
// Cops can botch ramps and river jumps, hit obstacles and roos, eat your
// spikes, and get shot.
// ---------------------------------------------------------------------------
import { COPS, ROAD_HALF, DIRT_HALF, RIVER, RAMP, AIR } from '../config.js';
import { simRand, simChance, simRandom } from '../sim/rng.js';
import { copVariant } from '../vehicles.js';
import Airborne, { airTimeFor, peakHeightFor } from '../systems/Airborne.js';
import { GROUPS } from './Entity.js';
import Kangaroo from './Kangaroo.js';
import { centerX, roadAngle, roadCurvature, dirtCenterX, dirtCurvature } from '../world/RoadPath.js';
import { clamp, rand } from '../utils/math.js';

const DEG = 180 / Math.PI;
const HIT_W = 40, HIT_H = 78;

export default class CopCar {
  constructor(scene, o) {
    this.scene = scene;
    this.x = o.x;
    this.d = o.d;
    this.slot = o.slot;                  // 0 = left, 1 = right, 2 = behind
    this.vel = { x: 0, f: o.speed ?? 0 };
    this.air = new Airborne();
    this.rampCooldown = 0;
    this.state = 'chase';
    this.hp = COPS.hp;
    this.timer = 0;
    this.spinRate = 0;
    this.angleOff = 0;                   // extra rotation (spins, wrecks)
    this.ramTimer = simRand(...COPS.ramEvery);
    this.ramSwing = 0;                   // > 0 while swinging in for a ram
    this.ramCooldown = 0;
    this.shootTimer = simRand(...COPS.shootEvery);
    this.avoid = null;                   // { e, x } obstacle being dodged
    this.decided = new WeakSet();        // obstacles already rolled for
    this.jumpFail = false;
    this.flashT = 0;                     // white flash when shot
    this.lightT = 0;                     // siren phase (seconds). Frozen while paused.
    this.variant = o.variant || copVariant('highway');
    this.sirenKind = o.sirenKind || this.variant.siren || 'wail';
    this.hp = this.variant.hp ?? COPS.hp;
    this.smart = !!o.smart;             // about 1 in 3: predicts, takes the inside, sets up a box
    this.brakeLag = 0;
    this.dropRoll = null;

    const tex = this.variant.texA;
    this.shadow = scene.add.image(this.x, this.y, tex).setTint(0x000000).setAlpha(0.35).setDepth(12);
    this.sprite = scene.add.image(this.x, this.y, tex).setDepth(14).setScale(this.variant.scale || 1);
    this.glowR = scene.add.image(this.x, this.y, 'puff').setDepth(15).setBlendMode(1).setTint(this.variant.glowR).setScale(1.6);
    this.glowB = scene.add.image(this.x, this.y, 'puff').setDepth(15).setBlendMode(1).setTint(this.variant.glowB).setScale(1.6);
    this.sync(0);
  }

  get y() { return -this.d; }
  get airborne() { return this.air.active; }
  get active() { return this.state === 'chase'; }     // still chasing you
  get alive() { return this.state !== 'gone'; }

  rect() {
    const w = (this.variant?.hitW || HIT_W) / 2;
    const h = (this.variant?.hitH || HIT_H) / 2;
    return { l: this.x - w, r: this.x + w, t: this.y - h, b: this.y + h };
  }

  // =========================================================================
  update(dt, game, mgr) {
    this.timer += dt;
    this.rampCooldown = Math.max(0, this.rampCooldown - dt);
    this.ramCooldown = Math.max(0, this.ramCooldown - dt);
    this.flashT = Math.max(0, this.flashT - dt);
    const landed = this.air.update(dt);

    if (this.state === 'chase') this.drive(dt, game, mgr);
    else if (this.state === 'spin') this.updateSpin(dt, game);
    else if (this.state === 'wreck') this.updateWreck(dt, game);
    else if (this.state === 'croc') this.updateCroc(dt);

    this.d += this.vel.f * dt;
    this.x += this.vel.x * dt;

    if (landed) this.onLand(game, mgr);
    if (this.state === 'chase' || this.state === 'spin') this.checkWorld(game, mgr);
    this.sync(dt);
  }

  /** Where the chase gap says this cop should be, relative to the player. */
  target(game, mgr) {
    const p = game.player;
    const gap = game.pursuit.gap;
    const useDirt = p.dirtRoad > 0.55;
    const anchor = (d) => (useDirt ? dirtCenterX(d) : centerX(d));
    let dd, dx;
    if (gap < COPS.boxGap && !p.dead) {
      if (this.slot === 2) { dd = -120; dx = 0; }
      else {
        let side = this.slot === 0 ? -1 : 1;
        // A smart cop takes the side the others have not already filled.
        if (this.smart) {
          let covered = 0;
          for (const o of mgr.cops) {
            if (o === this || !o.active) continue;
            if (Math.abs(o.d - p.d) < COPS.boxForwardRange + 30) covered += Math.sign(o.x - p.x) || 0;
          }
          if (covered > 0) side = -1;
          else if (covered < 0) side = 1;
        }
        const flank = this.variant.flank || 1;
        const off = (this.ramSwing > 0 ? COPS.boxRamOffset : COPS.boxOffset) / flank;
        dd = 0; dx = side * off;
      }
    } else {
      const follow = COPS.followBase + gap * COPS.followPerGap + this.slot * COPS.slotSpacing;
      dd = -follow;
      dx = this.slot === 0 ? -70 : this.slot === 1 ? 70 : 0;
    }
    const td = p.d + dd;
    let lane = p.x - anchor(p.d);
    if (this.smart && !p.dead) {
      const look = 0.3;
      const predD = p.d + Math.max(0, p.vel.f) * look;
      const predLane = (p.x + p.vel.x * look) - anchor(predD);
      lane = lane * 0.4 + predLane * 0.6;
      const curv = useDirt ? dirtCurvature(this.d) : roadCurvature(this.d);
      if (Math.abs(curv) > 0.015) lane += Math.sign(curv) * 40;
    }
    const at = Math.abs(this.d - p.d) < 140 ? p.x : anchor(this.d) + lane;
    return { d: td, x: at + dx };
  }

  drive(dt, game, mgr) {
    const p = game.player;
    const t = this.target(game, mgr);
    const onTarmac = Math.abs(this.x - centerX(this.d)) <= ROAD_HALF + 6;
    const onDirtRoad = Math.abs(this.x - dirtCenterX(this.d)) <= DIRT_HALF + 10;
    const scrub = !onTarmac && !onDirtRoad;
    const dirt = scrub ? COPS.offroadMult + (1 - COPS.offroadMult) * (this.variant.dirt || 0) : 1;
    const cap = COPS.maxSpeed * (this.variant.speed || 1) * dirt;

    // Braking makes chasers overshoot: they keep their speed for a beat.
    const playerBraking = !!(p.braking && !p.dead);
    if (playerBraking && this.d < p.d + 200) this.brakeLag = Math.min(0.5, this.brakeLag + dt);
    else this.brakeLag = Math.max(0, this.brakeLag - dt * 2);
    const chaseF = this.brakeLag > 0.04 ? Math.max(p.vel.f, this.vel.f * 0.98) : p.vel.f;

    // --- forward speed: chase the target spot (but never faster than cap)
    let want = Math.max(0, chaseF) + (t.d - this.d) * COPS.gain;
    want = clamp(want, 0, cap);
    if (!this.airborne) {
      const slowMul = playerBraking && this.d < p.d + 170 ? 0.22 : 1;
      const a = (want > this.vel.f ? COPS.accel : COPS.brake * slowMul) * (want > this.vel.f ? (this.variant.accel || 1) : 1);
      this.vel.f += clamp(want - this.vel.f, -a * dt, a * dt);
      if (this.vel.f > cap) this.vel.f = Math.max(cap, this.vel.f - COPS.brake * dt);
    }

    // --- sideways: steer to the target, dodge obstacles, aim for river ramps
    let wantX = t.x;
    // ram swings
    this.ramTimer -= dt;
    if (this.ramSwing > 0) this.ramSwing -= dt;
    if (this.ramTimer <= 0) {
      const flank = this.variant.flank || 1;
      this.ramSwing = 0.36 + 0.08 * Math.min(flank, 1.6);
      this.ramTimer = simRand(COPS.ramEvery[0], COPS.ramEvery[1]) / flank;
    }

    const river = this.riverAhead(game);
    if (river) {
      const cx = centerX(river.d);
      if (Math.abs(this.x - cx) > ROAD_HALF - 4 || Math.abs(t.x - cx) > ROAD_HALF + 20) {
        // off-road: go for the nearest bank ramp on this side (and try the jump)
        const ramp = this.nearestRamp(game, river);
        if (ramp) wantX = ramp.x;
      } else {
        // flooded deck, no rails: use the full road so nothing snags the chase
        const lim = ROAD_HALF - 28;
        wantX = clamp(wantX, cx - lim, cx + lim);
      }
    }
    this.updateAvoid(game);
    if (this.avoid) wantX = this.avoid.x;
    // Once a brake has carried them ahead, pinning cars pinch together and can collide.
    if (playerBraking && this.d > p.d + 18 && this.d < p.d + 150) wantX = p.x;
    const around = this.smartDropX(mgr);
    if (around != null) wantX = around;

    // keep apart from the other cops
    for (const o of mgr.cops) {
      if (o === this || !o.active) continue;
      if (Math.abs(o.d - this.d) < 95 && Math.abs(o.x - this.x) < 52) wantX += (this.x <= o.x ? -1 : 1) * 40;
    }

    if (!this.airborne) {
      const vx = clamp((wantX - this.x) * 4, -460, 460);
      this.vel.x += clamp(vx - this.vel.x, -1800 * dt, 1800 * dt);
    } else {
      this.vel.x *= Math.exp(-1 * dt);
    }

    // --- shooting when alongside
    this.shootTimer -= dt;
    const dd = this.d - p.d, dx = p.x - this.x;
    if (this.shootTimer <= 0 && !p.dead && !game.gameOver && Math.abs(dd) < COPS.shootRangeD && Math.abs(dx) < COPS.shootRangeX && Math.abs(dx) > 30 && !this.airborne) {
      this.shootTimer = simRand(...COPS.shootEvery);
      mgr.copShoots(this, game);
    }
  }

  /** Smart cops sometimes swerve a drop they can see early. A drop on their bumper still lands. */
  smartDropX(mgr) {
    if (!this.smart || !mgr) return null;
    let threat = null;
    for (const dr of mgr.drops) {
      const ahead = dr.d - this.d;
      if (ahead < 190 || ahead > 540) continue;
      const half = dr.r;
      if (Math.abs(dr.x - this.x) > half + 30) continue;
      threat = { x: dr.x, half };
      break;
    }
    if (!threat) { this.dropRoll = null; return null; }
    if (this.dropRoll == null) this.dropRoll = simRandom() < 0.36;
    if (!this.dropRoll) return null;
    const side = this.x >= threat.x ? 1 : -1;
    return threat.x + side * (threat.half + 58);
  }

  updateAvoid(game) {
    if (this.avoid && (this.avoid.e.d < this.d - 60 || !this.avoid.e.alive)) this.avoid = null;
    if (this.avoid) return;
    const look = { l: this.x - 34, r: this.x + 34, t: this.y - 70 - Math.max(160, this.vel.f * 0.32), b: this.y - 30 };
    for (const e of game.entities.query(GROUPS.SOLID, look)) {
      if (!e.solid || this.decided.has(e)) continue;
      this.decided.add(e);
      if (simChance(COPS.avoidSkill)) {
        const side = this.x >= e.x ? 1 : -1;
        this.avoid = { e, x: e.x + side * (e.hitW / 2 + 42) };
        return;
      }
    }
  }

  riverAhead(game) {
    for (const r of game.spawner.rivers) {
      const ahead = r.d - this.d;
      if (ahead > -RIVER.waterWidth / 2 && ahead < 700) return r;
    }
    return null;
  }

  nearestRamp(game, river) {
    let best = null, bd = Infinity;
    const side = Math.sign(this.x - centerX(river.d)) || 1;
    for (const r of river.ramps) {
      if (Math.sign(r.x - centerX(r.d)) !== side) continue;
      const dist = Math.abs(r.x - this.x);
      if (dist < bd) { bd = dist; best = r; }
    }
    return best;
  }

  // =========================================================================
  // World collisions: obstacles, roos, ramps, croc water, your drops
  checkWorld(game, mgr) {
    if (this.airborne) return;
    const r = this.rect();
    // croc water (dirt part of a river) - the bridge is safe
    for (const rv of game.rivers) {
      if (rv.contains(this.x, this.d)) { mgr.kill(this, 'crocs', game, rv); return; }
    }
    if (this.state !== 'chase') return;
    // ramps
    if (this.rampCooldown <= 0) {
      for (const ramp of game.entities.query(GROUPS.RAMP, r)) { this.hitRamp(ramp, game, mgr); if (this.airborne) return; }
    }
    // obstacles + roos
    for (const e of game.entities.query(GROUPS.SOLID, r)) {
      const hittable = e.hittable !== undefined ? e.hittable : e.solid;
      if (!hittable) continue;
      const kind = e.def?.kind;
      if (e instanceof Kangaroo) {
        e.solid = false; e.hit = true; e.state = 'done'; e.fadeOut?.();
        mgr.kill(this, 'roo', game);
        return;
      }
      if (kind === 'knock') {
        e.knockAway?.(this);
        this.vel.f *= 0.85;
        continue;
      }
      mgr.kill(this, 'crash', game);
      return;
    }
  }

  hitRamp(ramp, game, mgr) {
    this.rampCooldown = 0.8;
    if (this.vel.f < RAMP.minLaunchSpeed) { this.air.start(AIR.hopTime, 10); return; }
    let t = airTimeFor(this.vel.f * RAMP.launchSpeedBoost);
    if (ramp.big) t = Math.min(AIR.maxTime, t * RAMP.bigAirMult);
    this.jumpFail = ramp.safe ? false : (simChance(ramp.big ? COPS.riverJumpFailChance : COPS.jumpFailChance) || mgr.forceJumpFail);
    if (this.jumpFail && ramp.big) {
      // falls short: lands right in the croc water
      const river = this.riverAhead(game);
      if (river) t = Math.max(0.25, (river.d - this.d) / Math.max(200, this.vel.f));
    }
    this.vel.f *= RAMP.launchSpeedBoost;
    this.air.start(t, peakHeightFor(t) * (this.jumpFail ? 0.7 : 1));
    this.spinRate = this.jumpFail ? simRand(-200, 200) : 0;
  }

  onLand(game, mgr) {
    if (this.state !== 'chase') return;
    for (const rv of game.rivers) if (rv.contains(this.x, this.d)) { mgr.kill(this, 'crocs', game, rv); return; }
    if (this.jumpFail) { this.jumpFail = false; mgr.kill(this, 'jump', game); return; }
    for (let i = 0; i < 6; i++) game.particles.emit({ x: this.x + rand(-20, 20), y: this.y + 30, vx: rand(-60, 60), vy: rand(20, 90), life: 0.6, s0: 0.6, s1: 2, a0: 0.5, a1: 0, tint: 0xc9a27a });
  }

  // =========================================================================
  // Taken out
  spinOut() {
    this.state = 'spin';
    this.timer = 0;
    this.spinRate = (simRandom() < 0.5 ? -1 : 1) * simRand(520, 760);
    this.vel.x += simRand(-160, 160);
  }

  wreck(game, kind) {
    this.state = 'wreck';
    this.timer = 0;
    this.spinRate = this.spinRate || (simRandom() < 0.5 ? -1 : 1) * simRand(260, 520);
    this.vel.x += simRand(-120, 120);
    this.sprite.setTint(0x7a7a7a);
    for (let i = 0; i < 14; i++) game.spark(this.x + rand(-16, 16), this.y + rand(-30, 30));
    if (kind === 'crash' || kind === 'jump' || kind === 'roo') game.camRig.kick(3);
  }

  sinkInCrocs(game, river) {
    this.state = 'croc';
    this.timer = 0;
    river.lunge(this.x, this.d);
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2, sp = rand(60, 220);
      game.particles.emit({ x: this.x, y: this.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.5, 1), s0: 0.5, s1: rand(1.2, 2.2), a0: 0.8, a1: 0, tint: 0xb9c9a0 });
    }
  }

  updateSpin(dt, game) {
    this.vel.f *= Math.exp(-1.1 * dt);
    this.vel.x *= Math.exp(-0.8 * dt);
    this.angleOff += this.spinRate * dt;
    if (Math.random() < 0.6) game.particles.emit({ x: this.x + rand(-14, 14), y: this.y + rand(-20, 20), vx: rand(-30, 30), vy: rand(-30, 30), life: 0.8, s0: 0.5, s1: 1.8, a0: 0.45, a1: 0, tint: 0xd9d4cc });
    if (this.timer > COPS.oilSpinTime) this.wreck(game, 'oil');
  }

  updateWreck(dt, game) {
    this.vel.f *= Math.exp(-2.4 * dt);
    this.vel.x *= Math.exp(-2.4 * dt);
    this.spinRate *= Math.exp(-1.6 * dt);
    this.angleOff += this.spinRate * dt;
    if (Math.random() < 0.5) game.particles.emit({ x: this.x + rand(-10, 10), y: this.y + rand(-10, 10), vx: rand(-20, 20), vy: rand(-60, -20), life: 1.2, s0: 0.6, s1: 2.4, a0: 0.55, a1: 0, tint: 0x3a3a3a });
    const fade = clamp(1 - (this.timer - COPS.wreckTime * 0.7) / (COPS.wreckTime * 0.3), 0, 1);
    this.sprite.setAlpha(fade); this.shadow.setAlpha(0.35 * fade);
    if (this.timer > COPS.wreckTime) this.remove();
  }

  updateCroc(dt) {
    this.vel.f *= Math.exp(-4 * dt);
    this.vel.x *= Math.exp(-4 * dt);
    this.angleOff += 120 * dt;
    const k = clamp(1 - this.timer / 1.1, 0, 1);
    this.sprite.setAlpha(k).setScale(0.6 + 0.4 * k);
    this.shadow.setAlpha(0);
    if (this.timer > 1.2) this.remove();
  }

  remove() {
    this.state = 'gone';
    this.sprite.destroy(); this.shadow.destroy(); this.glowR.destroy(); this.glowB.destroy();
  }

  // =========================================================================
  sync(dt) {
    if (this.state === 'gone') return;
    const h = this.air.height;
    if (this.airborne && this.spinRate) this.angleOff += this.spinRate * dt;
    const steer = this.state === 'chase' ? Math.atan2(this.vel.x, Math.max(200, this.vel.f)) * DEG * 0.8 : 0;
    const ang = roadAngle(this.d) * DEG + steer + this.angleOff;
    const base = this.variant.scale || 1;
    const sc = (this.state === 'croc' ? this.sprite.scaleX : base * (1 + h * AIR.scalePerPx));
    this.sprite.setPosition(this.x, this.y - h * 0.3).setAngle(ang);
    if (this.state !== 'croc') this.sprite.setScale(sc);
    this.shadow.setPosition(this.x + h * AIR.shadowOffsetX, this.y + h * AIR.shadowOffsetY).setAngle(ang).setScale(base * (1 - h * 0.002));
    const on = this.state === 'chase' || this.state === 'spin';
    this.lightT += dt;
    const fl = Math.floor(this.lightT / 0.12 + this.slot) % 2;
    if (on) {
      this.sprite.setTexture(fl ? this.variant.texB : this.variant.texA);
      if (this.flashT > 0) this.sprite.setTintFill(0xffffff); else this.sprite.clearTint();
    }
    const rad = ang / DEG;
    const night = this.scene.night || 0;
    const reach = 12 + night * 16;
    const lx = Math.cos(rad) * reach, ly = Math.sin(rad) * reach;
    const glow = 1.6 + night * 2.2;
    this.glowR.setScale(glow);
    this.glowB.setScale(glow);
    this.glowR.setPosition(this.sprite.x - lx, this.sprite.y - ly).setAlpha(on ? (fl ? 0.9 : 0.28) : 0);
    this.glowB.setPosition(this.sprite.x + lx, this.sprite.y + ly).setAlpha(on ? (fl ? 0.28 : 0.9) : 0);
  }
}
