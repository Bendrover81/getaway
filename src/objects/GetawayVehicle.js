// ---------------------------------------------------------------------------
// GetawayVehicle.js  -  The player's Getaway Vehicle (a 1970s-style panel van):
// drifting arcade driving model.
//
// No Phaser physics: we simulate with a few numbers so the feel is easy to tune.
//
//   x, d        world position (d = distance driven, world y = -d)
//   heading     where the NOSE points (rad, 0 = straight up the road, + = right)
//   vel {x, f}  where the car is actually TRAVELLING (px/s): sideways, forward
//
// Each frame we split the velocity into
//   vF  = part along the nose   (forward speed)
//   vS  = part across the nose  (sideways slide)
// GRIP shrinks vS toward 0, which pulls the travel direction toward the nose.
//   High grip  -> the car goes where it points.
//   Low grip   -> nose and travel direction disagree = DRIFT!
//
// The car emits events (this.events) so other systems can react without this
// file knowing about them:
//   driftStart, driftEnd, driftBoost, driftLost, hit, wall, launch, land, dead
// ---------------------------------------------------------------------------
import EventEmitter from '../sim/events.js';
import { CAR, TURBO, DRIFT, OFFROAD, ROUGH, OUTBACK, AIR, RAMP, ROAD_HALF, POTHOLE, SHALLOW, DIRT_HALF, WEATHER, hardTopSpeed } from '../config.js';
import { centerX, roadAngle, dirtCenterX, dirtAngle } from '../world/RoadPath.js';
import { clamp, lerp, approach, damp, dampAngle } from '../utils/math.js';
import Airborne, { airTimeFor, peakHeightFor } from '../systems/Airborne.js';
import { vehicleById } from '../vehicles.js';
import { loadVehicleId } from '../systems/settings.js';

const DEG = 180 / Math.PI;

export default class GetawayVehicle {
  constructor(scene, x, d, vehicleId) {
    this.scene = scene;
    this.events = new EventEmitter();
    this.vehicle = vehicleById(vehicleId || loadVehicleId());
    this.stats = this.vehicle.stats;

    // --- state ---
    this.x = x;
    this.d = d;
    this.heading = 0;
    this.vel = { x: 0, f: 0 }; // drag-style start from a standstill
    this.maxHp = CAR.maxHp * this.stats.hp;
    this.hp = this.maxHp;
    this.dead = false;
    this.invuln = 0;
    this.time = 0;
    this.spin = 0;

    // turbo
    this.turbo = 1;
    this.turboActive = false;

    // drift
    this.drifting = false;
    this.sliding = false;     // drifting AND sliding enough to score
    this.slip = 0;            // angle between nose and travel direction (rad)
    this.slideTime = 0;       // seconds of real sliding in this drift
    this.driftPoints = 0;     // points earned so far in this drift (lost if you crash)
    this.driftMult = 1;
    this.driftBroken = false;
    this.driftSide = 0;       // -1..1, eased so a snaky does not snap
    this.driftSlip = 0;
    this.brakeHold = 0;
    this.recoverT = 0;
    this.braking = false;
    this.dirtRoad = 0;        // 0..1 packed dirt road (full speed, looser)
    this.outback = 0;         // 0..1 scrub that is on neither road
    this.lastSteer = 1;
    this.wobbleTimer = 0;     // pothole: brief steering wobble / loss of grip
    this.potholeCooldown = 0;
    this.boostTimer = 0;
    this.boostAmount = 0;
    this.jumpBonus = 0;
    this.jumpBonusTimer = 0;
    this.driveCap = CAR.maxSpeed;

    // surface
    this.offroad = 0;         // 0 = asphalt .. 1 = dirt (smoothly blended)
    this.shallow = 0;         // 0..1 flooded bridge deck (7% slowdown while this is up)
    this.shallowTarget = 0;
    this.airGuide = false;    // shortcut jump: keep the aimed launch vector
    this.airTrack = false;    // ordinary jump: stay over the takeoff road
    this.airRoad = 'tarmac';
    this.airOff = 0;
    this.far = 0;             // 0..1 how far out in the deep dirt (set every update; 0 before the first)
    this.onRough = false;     // set by GameScene when over a rough patch
    this.onIce = false;       // snowy ice: looser grip, no speed loss
    this.slick = 1;           // weather grip scale, 1 = normal. Never a speed scale.
    this.wind = 0;            // sideways px/s from a gust. Forward speed is untouched.
    this.wallCooldown = 0;
    this.rampCooldown = 0;

    // air
    this.air = new Airborne();
    this.airStartD = 0;
    this.airTime = 0;
    this.airHop = false;
    this.airHold = 0;         // speed (px/s) locked from takeoff until the wheels touch

    // --- sprites (shadow is drawn just below the car) ---
    this.shadow = scene.add.image(x, -d, 'shadow').setDepth(19).setTint(0x000000);
    this.sprite = scene.add.image(x, -d, this.vehicle.tex).setDepth(20).setScale(CAR.textureScale);
  }

  get y() { return -this.d; }
  get speed() { return Math.hypot(this.vel.x, this.vel.f); }
  get airborne() { return this.air.active; }

  /** Collision rectangle in world coords. */
  hitRect() {
    return { l: this.x - CAR.hitW / 2, r: this.x + CAR.hitW / 2, t: this.y - CAR.hitL / 2, b: this.y + CAR.hitL / 2 };
  }

  // ---- velocity <-> (forward, sideways) helpers --------------------------------
  /** Forward speed along the nose. */
  forwardSpeed() {
    return this.vel.x * Math.sin(this.heading) + this.vel.f * Math.cos(this.heading);
  }
  /** Sideways speed across the nose (+ = to the car's right). */
  sideSpeed() {
    return this.vel.x * Math.cos(this.heading) - this.vel.f * Math.sin(this.heading);
  }
  setFromNose(vF, vS) {
    const s = Math.sin(this.heading), c = Math.cos(this.heading);
    this.vel.x = vF * s + vS * c;
    this.vel.f = vF * c - vS * s;
  }

  // =========================================================================
  update(dt, input) {
    this.time += dt;
    this.invuln = Math.max(0, this.invuln - dt);
    this.wallCooldown = Math.max(0, this.wallCooldown - dt);
    this.rampCooldown = Math.max(0, this.rampCooldown - dt);
    this.boostTimer = Math.max(0, this.boostTimer - dt);
    if (!this.air.active) this.jumpBonusTimer = Math.max(0, this.jumpBonusTimer - dt);
    if (this.jumpBonusTimer <= 0) this.jumpBonus = 0;

    if (this.dead) {
      this.updateDead(dt);
      this.syncSprite();
      return;
    }

    const air = this.air.active;
    const rAng = roadAngle(this.d);
    this.braking = false;

    // ---- 1. which surface are we on?
    //    tarmac, the packed dirt road (full speed, driftier), or scrub off both.
    const tarmacDist = Math.abs(this.x - centerX(this.d)) - ROAD_HALF;
    const dirtDist = Math.abs(this.x - dirtCenterX(this.d)) - DIRT_HALF;
    const onTarmac = tarmacDist <= 4;
    const onDirtRd = dirtDist <= 4 && tarmacDist > 4;
    const offBoth = !onTarmac && !onDirtRd && Math.min(tarmacDist, dirtDist) > 0;
    this.dirtRoad = approach(this.dirtRoad, !air && onDirtRd ? 1 : 0, OFFROAD.blendRate * dt);
    this.outback = approach(this.outback, !air && offBoth ? 1 : 0, OFFROAD.blendRate * dt);
    this.offroad = Math.max(this.dirtRoad, this.outback);
    const off = this.outback; // speed penalty lives in the scrub, not on the dirt road
    const distOut = Math.min(tarmacDist, dirtDist);
    const wantShallow = !air && this.shallowTarget ? 1 : 0;
    this.shallow = approach(this.shallow, wantShallow, SHALLOW.blendRate * dt);
    const S = this.stats;
    // Far out in the outback the dirt gets rougher (soft limit, see OUTBACK).
    this.far = clamp((distOut - OUTBACK.roughStart) / (OUTBACK.roughFull - OUTBACK.roughStart), 0, 1) * OUTBACK.maxRough;
    this.gapDrain = clamp((distOut - OUTBACK.gapDrainStart) / (OUTBACK.gapDrainFull - OUTBACK.gapDrainStart), 0, 1);

    // ---- 2. turbo
    const wantTurbo = input.turbo && !air && (this.turboActive ? this.turbo > 0 : this.turbo >= TURBO.minToStart);
    if (wantTurbo && !this.turboActive) this.events.emit('turboStart');
    this.turboActive = wantTurbo;
    if (this.turboActive) this.turbo = Math.max(0, this.turbo - TURBO.drain * dt);
    else this.turbo = Math.min(1, this.turbo + TURBO.passive * dt);

    // ---- 3. forward speed (throttle / brake / coasting) using the current nose
    let vF = this.forwardSpeed();
    let vS = this.sideSpeed();
    let cap = this.speedCapNow();
    if (this.jumpBonusTimer > 0) cap = Math.min(hardTopSpeed(), cap + this.jumpBonus * Math.min(1, this.jumpBonusTimer / 0.45));
    this.driveCap = cap;
    const accel = CAR.accel * S.accel * (this.turboActive ? TURBO.accelMult : 1) * lerp(1, OFFROAD.accelMult, off);
    const overCapDecel = CAR.drag * 3 + OFFROAD.extraDrag * off + OUTBACK.farDrag * this.far;

    this.braking = !!(input.brake && !air);
    if (this.braking) this.brakeHold = Math.min(1.2, this.brakeHold + dt);
    else {
      if (this.brakeHold > 0.07) this.recoverT = CAR.brakeRecoverTime;
      this.brakeHold = 0;
    }
    if (this.recoverT > 0) this.recoverT = Math.max(0, this.recoverT - dt);
    const recovering = this.recoverT > 0 && !input.brake;

    if (air) {
      // A jump never bleeds speed. Takeoff speed is held until the landing frame.
    } else if (input.throttle || this.turboActive || recovering) {
      if (vF < cap) {
        // front-loaded drag-car curve: strong punch off the line, tapering near top speed
        let a = accel * Math.max(0.04, 1 - Math.pow(Math.min(1, vF / cap), CAR.accelCurve));
        // punchy recovery after slowdowns (only once we've been up to speed this run)
        if (this.beenFast && vF < CAR.cruiseSpeed * 0.85) a *= CAR.recoveryMult;
        if (recovering) a *= CAR.brakeRecoverMult;
        vF = approach(vF, cap, a * dt);
      } else {
        vF = approach(vF, cap, overCapDecel * dt);
      }
    } else if (input.brake) {
      vF = approach(vF, 0, CAR.brake * dt);
    } else {
      const cruise = Math.min(CAR.cruiseSpeed * lerp(1, SHALLOW.speedMult, this.shallow), cap);
      vF = vF > cruise ? approach(vF, cruise, (CAR.drag + OFFROAD.extraDrag * off + OUTBACK.farDrag * this.far) * dt) : approach(vF, cruise, CAR.drag * dt);
    }
    if (this.onRough && !air && vF > cap) vF = approach(vF, cap, 500 * dt);
    vF = Math.max(0, vF);
    if (!air) vF = Math.min(vF, hardTopSpeed());
    if (vF > CAR.cruiseSpeed * 0.9) this.beenFast = true;

    // ---- 4. handbrake -> drift state
    const canDrift = input.handbrake && vF > DRIFT.minSpeed && !air;
    if (canDrift && !this.drifting) this.startDrift(input.steer);
    if (!canDrift && this.drifting) this.endDrift();

    // Write the new forward speed back into the velocity vector (using the OLD nose).
    this.setFromNose(vF, vS);

    // ---- 5. steering. A drift eases into a slide and keeps its speed so
    //         left-right links ("snakies") flow instead of snapping.
    if (input.steer !== 0) this.lastSteer = Math.sign(input.steer);
    if (this.drifting && !air) this.carveDrift(dt, rAng);
    else this.steerGrip(dt, input, air, rAng, vF);

    // ---- 7. drift scoring
    this.sliding = this.drifting && Math.abs(this.slip) > DRIFT.minSlip && this.forwardSpeed() > DRIFT.minSpeed * 0.7;
    if (this.sliding) {
      this.slideTime += dt;
      this.driftMult = Math.min(DRIFT.maxMult, 1 + Math.floor(this.slideTime / DRIFT.multEvery));
      this.driftPoints += DRIFT.pointsPerSec * this.driftMult * clamp(Math.abs(this.slip) / 0.5, 0.5, 1.5) * dt;
      // Drifting FILLS the turbo meter (more with a higher multiplier).
      this.addTurbo(TURBO.fromDriftPerSec * this.driftMult * dt);
    }

    // ---- 8. move
    // Gentle steer-back push at the extreme (soft limit): acceleration toward the road.
    const pushT = clamp((distOut - OUTBACK.pushStart) / (OUTBACK.pushFull - OUTBACK.pushStart), 0, 1);
    if (pushT > 0 && !air) {
      const nearest = tarmacDist <= dirtDist ? centerX(this.d) : dirtCenterX(this.d);
      const dir = -Math.sign(this.x - nearest) || 0;
      this.vel.x += dir * OUTBACK.pushAccel * pushT * pushT * dt;
    }

    this.wobbleTimer = Math.max(0, this.wobbleTimer - dt);
    this.potholeCooldown = Math.max(0, this.potholeCooldown - dt);
    this.x += this.vel.x * dt;
    this.d += this.vel.f * dt;
    // A gust or dust devil shoves sideways only. Forward speed stays as it is.
    if (!air && !this.dead && this.wind) this.x += this.wind * dt;
    if (air && this.airTrack) this.trackAirRoad(dt);
    this.clampToHardCap();
    this.softLimit();


    // ---- 9. air
    const landed = this.air.update(dt);
    if (landed) {
      // Last airborne instant: put the full takeoff speed back, then let the
      // landing listener decide (a clean landing keeps it; a solid obstacle does not).
      this.holdJumpSpeed();
      this.airHold = 0;
      this.airGuide = false;
      this.airTrack = false;
      this.events.emit('land', { time: this.airTime, hop: this.airHop, startD: this.airStartD, endD: this.d });
    }
    this.clampToHardCap();

    this.syncSprite();
  }

  /**
   * Flowing drift. The nose eases out to one side, a steer reversal eases it
   * across (a snaky), and the run stays fast and pointed up the road.
   */
  carveDrift(dt, rAng) {
    const S = this.stats;
    const slick = this.gripScale();
    const surfaceLoose = this.dirtRoad > 0.4 || this.outback > 0.4;
    const loose = surfaceLoose || slick < 0.92;
    const dir = this.lastSteer || 1;
    const sideK = DRIFT.sideEase * (0.85 + 0.18 * Math.min(1.3, S.driftTurn));
    this.driftSide = damp(this.driftSide, dir, sideK, dt);

    const anchor = this.dirtRoad > 0.5 ? dirtAngle(this.d) : rAng;
    let hang = DRIFT.holdSlip * Math.min(1.15, S.driftHeading);
    let path = 0.2 * Math.min(1.15, S.driftTurn);
    if (surfaceLoose) { hang *= 1.3; path *= 1.35; }
    if (slick < 0.98) { hang *= 1 + (1 - slick) * 0.55; path *= 1 + (1 - slick) * 0.4; }
    const nose = dampAngle(this.heading, anchor + this.driftSide * hang, DRIFT.noseEase * (loose ? 0.85 : 1), dt);
    let rel = nose - anchor;
    const maxRel = Math.min(1.15, DRIFT.maxHeading * S.driftHeading);
    rel = clamp(rel, -maxRel, maxRel);
    this.heading = anchor + rel;

    const keep = Math.max(this.forwardSpeed(), Math.hypot(this.vel.x, this.vel.f));
    const travel = Math.atan2(this.vel.x, Math.max(1, this.vel.f));
    const newTravel = dampAngle(travel, anchor + this.driftSide * path, loose ? 2.2 : 3.1, dt);
    this.vel.x = Math.sin(newTravel) * keep;
    this.vel.f = Math.cos(newTravel) * keep;
    this.slip = this.heading - newTravel;
    this.driftSlip = this.slip;
  }

  /**
   * Weather and ice loosen grip only. 1 is a dry road.
   * Callers must not use this as a speed multiplier.
   */
  gripScale() {
    let s = clamp(this.slick ?? 1, 0.45, 1);
    if (this.onIce) s *= WEATHER.iceGrip;
    return clamp(s, 0.4, 1);
  }

  /** Ordinary steering and grip. Drifts do not come through here. */
  steerGrip(dt, input, air, rAng, vF) {
    const S = this.stats;
    const speedFactor = clamp(vF / CAR.turnSpeedRef, CAR.minSteerFactor, 1)
      * lerp(1, CAR.highSpeedTurnScale, clamp(vF / (CAR.maxSpeed * S.maxSpeed), 0, 1));
    const turn = CAR.turnRate * speedFactor * (air ? AIR.steerFactor : 1);
    let rel = this.heading - rAng;
    let steer = input.steer;
    if (this.wobbleTimer > 0 && !air) {
      const k = this.wobbleTimer / POTHOLE.wobbleTime;
      steer = steer * POTHOLE.wobbleSteerMult + Math.sin(this.time * 38) * POTHOLE.wobbleSteer * Math.min(1, k * 1.5);
    }
    if (air && this.airGuide) {
      this.heading = Math.atan2(this.vel.x, Math.max(1, this.vel.f));
    } else {
      if (steer !== 0) rel += steer * turn * dt;
      else rel = damp(rel, 0, air ? 0.5 : CAR.alignRate, dt);
      rel = clamp(rel, -CAR.maxHeading, CAR.maxHeading);
      this.heading = rAng + rel;
    }

    vF = this.forwardSpeed();
    let vS = this.sideSpeed();
    this.slip = Math.atan2(vS, Math.max(vF, 1));
    let grip = CAR.grip * S.grip;
    const loose = Math.max(this.dirtRoad, this.outback * 0.85);
    grip *= lerp(1, OFFROAD.gripMult, loose);
    if (this.dirtRoad > 0) grip *= lerp(1, 0.9 + (S.offroadGrip - 1) * 0.28, this.dirtRoad);
    if (air) grip = AIR.grip;
    if (air && this.airGuide) grip = 0;
    if (this.wobbleTimer > 0 && !air) grip *= POTHOLE.wobbleGripMult;
    if (!air) grip *= this.gripScale();
    const killed = Math.abs(vS) * (1 - Math.exp(-grip * dt));
    vS *= Math.exp(-grip * dt);
    if (!air) vF = Math.max(0, vF - killed * CAR.sideScrub);
    this.setFromNose(vF, vS);
    if (air) this.holdJumpSpeed();
  }

  /** Add to the turbo meter (0..1). Drifting, airtime and near-misses call this. */
  addTurbo(amount) {
    this.turbo = Math.min(1, this.turbo + amount);
  }

  /** Boxed in by the chasers: stop dead (the run is over). */
  bust() {
    if (this.dead) return;
    this.dead = true;
    this.drifting = false;
    this.sliding = false;
    this.turboActive = false;
    this.spin = 0;
  }

  // =========================================================================
  // DRIFT
  startDrift(steer) {
    this.drifting = true;
    this.slideTime = 0;
    this.driftPoints = 0;
    this.driftMult = 1;
    this.driftBroken = false;
    // No instant yaw. The tail eases out from whatever slip you already have,
    // so a right-hand entry does not snap any harder than a left-hand one.
    const dir = steer !== 0 ? Math.sign(steer) : (this.lastSteer || 1);
    this.lastSteer = dir;
    this.driftSide = Math.sign(this.slip || 0) * clamp(Math.abs(this.slip) / 0.45, 0, 0.35);
    this.driftSlip = this.slip || 0;
    this.events.emit('driftStart', { dir });
  }

  endDrift() {
    this.drifting = false;
    this.sliding = false;
    if (this.driftBroken) {
      if (this.driftPoints > 1) this.events.emit('driftLost', { points: Math.round(this.driftPoints) });
    } else if (this.slideTime > 0.3 && this.driftPoints > 1) {
      let boost = 0;
      if (this.slideTime >= DRIFT.minBoostTime) {
        const boostMul = this.stats.driftBoost;
        boost = Math.min(DRIFT.boostMax * boostMul, DRIFT.boostPerSec * boostMul * this.slideTime);
        this.boostAmount = boost;
        this.boostTimer = DRIFT.boostDuration;
        // an instant kick so you FEEL it
        const k = boost * DRIFT.boostImpulse;
        this.vel.x += Math.sin(this.heading) * k;
        this.vel.f += Math.cos(this.heading) * k;
        this.clampToHardCap();
        this.addTurbo(TURBO.fromDriftBoost);
      }
      this.events.emit('driftEnd', {
        time: this.slideTime, points: Math.round(this.driftPoints), mult: this.driftMult, boost,
      });
    }
    this.slideTime = 0;
    this.driftPoints = 0;
    this.driftMult = 1;
  }

  // =========================================================================
  // SOFT LIMIT: invisible last-resort clamp far out in the dirt (no damage).
  softLimit() {
    const road = centerX(this.d);
    const lim = ROAD_HALF + OUTBACK.hardLimit;
    if (Math.abs(this.x - road) > lim) {
      const side = Math.sign(this.x - road);
      this.x = road + side * lim;
      if (this.vel.x * side > 0) this.vel.x = 0;
    }
  }

  /**
   * Pothole damage: small, and uses its own short cooldown (not the crash
   * invulnerability) so a cluster of potholes can jolt you more than once,
   * but not every frame.
   */
  potholeHit(damage, speedLoss) {
    if (this.dead || (this.potholeCooldown ?? 0) > 0) return false;
    this.potholeCooldown = POTHOLE.cooldown;
    this.hp -= damage;
    this.vel.x *= 1 - speedLoss;
    this.vel.f *= 1 - speedLoss;
    this.events.emit('hit', { damage, x: this.x, y: this.y, pothole: true });
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      this.drifting = false;
      this.sliding = false;
      this.turboActive = false;
      this.spin = (this.vel.x >= 0 ? 1 : -1) * 4.5;
      this.events.emit('dead');
    }
    return true;
  }

  /** Pothole jolt: brief steering wobble / loss of grip. */
  addWobble(t) {
    this.wobbleTimer = Math.max(this.wobbleTimer, t);
  }


  // =========================================================================
  // DAMAGE
  /** @returns {boolean} true if damage was actually applied */
  takeHit(info) {
    if (this.dead || this.invuln > 0) return false;
    this.hp -= info.damage;
    this.vel.x *= 1 - info.speedLoss;
    const before = this.vel.f;
    this.vel.f *= 1 - info.speedLoss;
    // A scrape can slow you. It cannot park the van while you're still driving.
    if (this.hp > 0 && before >= 320 && this.vel.f < 320) this.vel.f = 320;
    if (info.x !== undefined) this.vel.x += Math.sign(this.x - info.x || 1) * 55; // small shove away
    this.invuln = CAR.invulnTime;
    if (this.drifting && !info.soft) this.driftBroken = true; // crashing in a drift loses the points (gunshots don't)
    this.events.emit('hit', { damage: info.damage, x: info.x ?? this.x, y: info.y ?? this.y, cop: !!info.cop, roo: !!info.roo, soft: !!info.soft });
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      this.drifting = false;
      this.sliding = false;
      this.turboActive = false;
      this.spin = (this.vel.x >= 0 ? 1 : -1) * 4.5;
      this.events.emit('dead');
    }
    return true;
  }

  updateDead(dt) {
    const k = Math.exp(-2.2 * dt);
    this.vel.x *= k;
    this.vel.f *= k;
    this.spin *= Math.exp(-1.5 * dt);
    this.heading += this.spin * dt;
    this.x += this.vel.x * dt;
    this.d += this.vel.f * dt;
    this.softLimit();
  }

  launch(speed, { hop = false, big = false, guide = false } = {}) {
    let t = hop ? AIR.hopTime : airTimeFor(speed);
    if (big && !hop) t = Math.min(AIR.maxTime, t * RAMP.bigAirMult); // river bank ramp
    this.air.start(t, hop ? 10 : peakHeightFor(t));
    this.airStartD = this.d;
    this.airTime = t;
    this.airHop = hop;
    this.airGuide = !!guide && !hop;
    this.airTrack = !this.airGuide && !hop;
    this.turboActive = false;
    // Drop the drift without the sideways boost surge. A ramp takeoff keeps
    // the speed, but the car must not rocket off into the scrub.
    if (this.drifting) {
      this.drifting = false;
      this.sliding = false;
      this.slideTime = 0;
      this.driftPoints = 0;
      this.driftMult = 1;
    }
    if (this.airTrack) this.alignJumpToRoad();
    // Lock the speed we actually leave the ramp with.
    this.clampToHardCap();
    this.airHold = Math.hypot(this.vel.x, this.vel.f);
    this.events.emit('launch', { time: t, hop, speed });
  }

  /** Legal driving cap before the temporary jump kick. Never above the hard top speed. */
  speedCapNow() {
    const S = this.stats;
    const boostBonus = this.boostTimer > 0 ? this.boostAmount * Math.min(1, this.boostTimer / 0.5) : 0;
    let cap = CAR.maxSpeed * S.maxSpeed + (this.turboActive ? TURBO.speedBonus : 0) + boostBonus;
    cap = Math.min(cap, hardTopSpeed());
    const off = this.outback || 0;
    cap *= lerp(1, OFFROAD.maxSpeedMult, off);
    cap *= lerp(1, 1 + (S.offroadSpeed - 1) * 0.4, this.dirtRoad || 0);
    if (this.onRough && !this.airborne && off > 0.35) cap *= ROUGH.speedMult;
    cap *= lerp(1, OUTBACK.farSpeedMult, this.far || 0);
    cap *= lerp(1, SHALLOW.speedMult, this.shallow || 0);
    return cap;
  }

  /**
   * Jump +5% is a temporary kick toward the hard cap.
   * A second jump refreshes that kick from the pre-jump speed instead of multiplying again.
   */
  applyJumpKick() {
    const speed = Math.hypot(this.vel.x, this.vel.f);
    if (speed <= 1) return speed;
    const base = Math.max(0, speed - (this.jumpBonus || 0));
    const next = Math.min(base * RAMP.launchSpeedBoost, hardTopSpeed());
    const scale = next / speed;
    this.vel.x *= scale;
    this.vel.f *= scale;
    this.jumpBonus = Math.max(0, next - base);
    this.jumpBonusTimer = 1.15;
    return next;
  }

  /** Keep the van at or under the speedometer hard cap. Never a slowdown below current legal speed. */
  clampToHardCap() {
    const cap = hardTopSpeed();
    const mag = Math.hypot(this.vel.x, this.vel.f);
    if (mag > cap && mag > 0.001) {
      const s = cap / mag;
      this.vel.x *= s;
      this.vel.f *= s;
    }
    if (this.airHold > cap) this.airHold = cap;
  }

  /** Point the takeoff along the road under the ramp and clamp leftover drift slide. */
  alignJumpToRoad() {
    const dirtCloser = Math.abs(this.x - dirtCenterX(this.d)) + 10 < Math.abs(this.x - centerX(this.d));
    this.airRoad = dirtCloser ? 'dirt' : 'tarmac';
    const cx = this.airRoad === 'dirt' ? dirtCenterX(this.d) : centerX(this.d);
    this.airOff = this.x - cx;
    const ang = this.airRoad === 'dirt' ? dirtAngle(this.d) : roadAngle(this.d);
    const mag = Math.max(1, Math.hypot(this.vel.x, this.vel.f));
    const alongX = Math.sin(ang), alongF = Math.cos(ang);
    const latX = Math.cos(ang), latF = -Math.sin(ang);
    let along = this.vel.x * alongX + this.vel.f * alongF;
    let lat = this.vel.x * latX + this.vel.f * latF;
    const maxLat = mag * AIR.maxTakeoffLat;
    lat = clamp(lat, -maxLat, maxLat);
    along = Math.max(along, mag * 0.97);
    this.vel.x = alongX * along + latX * lat;
    this.vel.f = alongF * along + latF * lat;
    this.heading = ang + clamp(this.heading - ang, -AIR.headingClamp, AIR.headingClamp);
  }

  /** While airborne, keep the car over the same road offset as the curve slides underneath. */
  trackAirRoad(dt) {
    const cx = this.airRoad === 'dirt' ? dirtCenterX(this.d) : centerX(this.d);
    const target = cx + this.airOff;
    this.x = damp(this.x, target, AIR.trackEase, dt);
    const ang = this.airRoad === 'dirt' ? dirtAngle(this.d) : roadAngle(this.d);
    this.heading = dampAngle(this.heading, ang, AIR.trackEase * 0.7, dt);
    const mag = Math.hypot(this.vel.x, this.vel.f);
    if (mag > 1) {
      this.vel.x = damp(this.vel.x, Math.sin(ang) * mag, AIR.trackEase, dt);
      this.vel.f = Math.cos(ang) * mag;
    }
  }

  /** Keep at least the takeoff speed. Never slows the van back down. */
  holdJumpSpeed() {
    const cap = hardTopSpeed();
    const target = Math.min(this.airHold || 0, cap);
    if (!target) return;
    const mag = Math.hypot(this.vel.x, this.vel.f);
    if (mag < target - 0.01) {
      const s = target / Math.max(mag, 0.001);
      this.vel.x *= s;
      this.vel.f *= s;
    } else if (mag > target) {
      this.airHold = Math.min(mag, cap);
      this.clampToHardCap();
    }
  }

  // =========================================================================
  // DRAWING
  syncSprite() {
    const h = this.air.height;
    let wobble = 0;
    if (!this.dead) {
      const rough = (this.onRough ? 1 : 0) * 0.6;
      wobble = Math.sin(this.time * 27) * OFFROAD.wobble * (this.offroad + rough) * clamp(this.vel.f / 400, 0, 1);
    }
    const angle = (this.heading + wobble) * DEG;
    const scale = (1 + h * AIR.scalePerPx) * CAR.textureScale;
    this.sprite.setPosition(this.x, this.y).setScale(scale).setAngle(angle);
    this.sprite.setAlpha(this.invuln > 0 && !this.dead && Math.floor(this.time * 22) % 2 ? 0.6 : 1);

    // Shadow: sits under the car on the ground; floats away and shrinks in the air.
    const sScale = clamp(1 - h * 0.004, 0.55, 1);
    this.shadow.setPosition(this.x + 3 + h * AIR.shadowOffsetX, this.y + 4 + h * AIR.shadowOffsetY);
    this.shadow.setScale(sScale).setAngle(angle).setAlpha(clamp(0.32 - h * 0.002, 0.14, 0.32));
  }
}
