// ---------------------------------------------------------------------------
// Simulation.js  -  Deterministic gameplay core. GameScene renders it; the
// Node verifier replays it. No DOM. Fixed 60 Hz steps. Seeded PRNG only.
// ---------------------------------------------------------------------------
import {
  CAR, DRIFT, OFFROAD, AIR, SPAWN, HUD, TURBO, PURSUIT, OUTBACK, RIVER, ROAD_HALF,
  POTHOLE, LAUNCH, PICKUP, COPS, STARTER, LAP, ZONE_LEN, BOSS, GAME_VERSION,
} from '../config.js';
import EnemyManager from '../systems/EnemyManager.js';
import BossFight from '../systems/BossFight.js';
import FirePuddles from '../systems/FirePuddles.js';
import CopManager from '../systems/CopManager.js';
import River from '../objects/River.js';
import { zoneAt, zoneName, zoneEnd, zoneStartDistance, lapIndex, lapMultiplier, zoneOrdinal } from '../world/Zones.js';
import Weather from '../world/Weather.js';
import BossGate from '../systems/BossGate.js';
import { centerX, roadAngle } from '../world/RoadPath.js';
import Spawner from '../world/Spawner.js';
import GetawayVehicle from '../objects/GetawayVehicle.js';
import { PICKUP_TYPES } from '../objects/Pickup.js';
import EntityManager from '../objects/EntityManager.js';
import { GROUPS } from '../objects/Entity.js';
import PursuitPressure from '../systems/PursuitPressure.js';
import { bus } from '../systems/bus.js';
import { audio } from '../systems/Audio.js';
import { clamp } from '../utils/math.js';
import { setSimSeed } from './rng.js';
import { FIXED_DT } from './clock.js';
import { createHeadlessScene } from './headless.js';
import { demoOn, setDemoMode, demoSafeZoneParam } from '../demo.js';

const NEAR_MISS_MARGIN = 26;
const noop = () => {};
const noopParticles = { emit: noop, update: noop };
const noopCam = { kick: noop, turboKick: noop, update: noop, view: { cx: 0, cy: 0, halfW: 800, halfH: 500 } };

export default class Simulation {
  constructor(opts = {}) {
    this.scene = opts.scene || createHeadlessScene();
    this.headless = !!opts.headless || !!this.scene.headless;
    this.seed = (opts.seed >>> 0) || 1;
    this.mode = opts.mode === 'weekly' ? 'weekly' : 'practice';
    this.vehicleId = opts.vehicleId || 'van';
    this.dev = !!opts.dev;
    this.demo = !!opts.demo || demoOn();
    if (this.demo) setDemoMode(true);
    this.persist = !!opts.persist;
    this.version = GAME_VERSION;
    setSimSeed(this.seed);

    this.particles = this.scene.particles || noopParticles;
    this.camRig = this.scene.camRig || noopCam;
    this.road = this.scene.road || { jumpClears: [], rivers: [], inWater: () => false };

    this.entities = new EntityManager();
    this.player = new GetawayVehicle(this.scene, centerX(0), 0, this.vehicleId);
    this.launchActive = true;
    this.launchT = 0;
    this.launchHeldEarly = false;
    this.launchStage = -1;
    this.runTime = 0;
    this.quarterMileDone = false;
    this.inventory = { oil: STARTER.oil, spikes: STARTER.spikes, ammo: STARTER.ammo };
    this.spawner = new Spawner(this.scene, this.entities);
    this.pursuit = new PursuitPressure();
    this.cops = new CopManager(this.scene);
    this.enemies = new EnemyManager(this.scene);
    this.fight = new BossFight(this.scene);
    this.fires = new FirePuddles(this.scene);
    this.pendingZoneBanner = false;
    this.devBossQueued = !!opts.startBoss;
    this.rivers = [];
    this.zone = zoneName(0);
    this.zoneId = zoneAt(0).id;
    this.zoneSeen = new Set();
    this.introBanner = false;
    this.weather = new Weather(this.scene);
    this.boss = new BossGate();
    this.wet = 0;
    this.distScore = 0;
    this.scoreAt = 0;
    this.gameOver = false;
    this.driftBank = 0;
    this.airBank = 0;
    this.awardedNear = new Set();
    this.bonusBank = 0;
    this.endReason = null;
    this.finalScore = undefined;
    this.bossesDefeated = 0;
    this.tick = 0;
    this.gearWasDown = {};
    this.maxSpeed = 0;
    this.maxAbsX = 0;
    this.paused = false;

    this.setupPlayerEvents();
    this.spawner.update(this.player.d);

    if (opts.startZone) {
      const zone = this.demo ? demoSafeZoneParam(opts.startZone) : opts.startZone;
      const start = zoneStartDistance(zone);
      if (start != null && !(this.demo && start > 0)) this.debugTeleport(start + 1600);
    }
  }

  step(input = {}) {
    if (this.gameOver && this.player.dead && this.player.vel.f < 5) {
      this.tick += 1;
      return;
    }
    const dt = FIXED_DT;
    const p = this.player;
    const drive = {
      steer: input.steer || 0,
      brake: !!input.brake,
      throttle: !!input.throttle,
      handbrake: !!input.handbrake,
      turbo: !!input.turbo,
      oil: !!input.oil,
      spikes: !!input.spikes,
      gun: !!input.gun,
    };

    if (this.launchActive) {
      this.updateLaunch(dt, drive);
      drive.throttle = false;
      drive.brake = false;
      drive.turbo = false;
      drive.steer = 0;
    }

    p.shallowTarget = this.onShallowBridge(p.x, p.d) ? 1 : 0;
    this.weather.update(dt, this);
    if (this.launchActive) {
      p.vel.f = 0;
      p.vel.x = 0;
    } else {
      p.update(dt, drive);
    }
    this.updateRunTiming(dt, drive);
    this.bankDistance();
    if (!this.launchActive && !this.gameOver) this.boss.update(dt, p.d);
    if (!this.launchActive && !this.gameOver) this.fight.update(dt, this);
    if (this.devBossQueued && !this.launchActive && !this.gameOver) {
      this.devBossQueued = false;
      this.triggerDevBoss();
    }
    this.updateGear(drive);
    this.entities.update(dt, this);
    if (!this.launchActive) this.spawner.update(p.d);
    if (this.road) this.road.rivers = this.spawner.rivers.map((r) => r.d);
    this.updateRivers(dt);
    this.updateZones();
    this.enforceDemoCap();
    this.handleCollisions();
    this.cops.update(dt, this);
    this.enemies.update(dt, this);
    this.fires.update(dt, this);
    this.checkNearMisses();

    if (!this.gameOver && !this.launchActive) {
      this.pursuit.update(dt, p.vel.f, p.d);
      if (p.gapDrain > 0) this.pursuit.penalize(OUTBACK.gapDrainRate * p.gapDrain * dt);
    }
    this.entities.cull(p.d - SPAWN.cullBehind);

    this.maxSpeed = Math.max(this.maxSpeed, p.speed || 0);
    this.maxAbsX = Math.max(this.maxAbsX, Math.abs(p.x || 0));
    this.tick += 1;
  }

  onShallowBridge(x, d) {
    if (!this.road || !this.road.inWater(d)) return false;
    return Math.abs(x - centerX(d)) <= ROAD_HALF + 4;
  }

  updateGear(input) {
    const map = [['oil', 'oil', 'OIL'], ['spikes', 'spikes', 'SPIKES'], ['gun', 'ammo', 'AMMO']];
    for (const [k, item, label] of map) {
      const down = !!input[k];
      const pressed = down && !this.gearWasDown[k];
      this.gearWasDown[k] = down;
      const fire = k === 'gun' ? down : pressed;
      if (!fire || this.gameOver || this.launchActive || this.player.dead) continue;
      if (this.inventory[item] <= 0) {
        if (pressed) bus.emit('popup', { text: `NO ${label}`, color: '#d8d8d8', size: 18 });
        continue;
      }
      this.useGear(item, pressed);
    }
  }

  useGear(item, pressed = true) {
    if (item === 'ammo') {
      if (this.cops.gunCooldown > 0) return;
      const fired = this.cops.fire(this, { quiet: true }) || this.enemies.fire(this) || this.fight.fire(this);
      if (fired) {
        this.inventory.ammo--;
        this.cops.gunCooldown = COPS.gunCooldown;
        audio.gun();
      } else if (pressed) {
        bus.emit('popup', { text: 'NO TARGET ALONGSIDE', color: '#d8d8d8', size: 18 });
      }
      return;
    }
    this.inventory[item]--;
    if (item === 'oil') { this.cops.dropOil(this); audio.oil(); bus.emit('popup', { text: 'OIL SLICK!', color: '#c08cff', size: 20 }); }
    if (item === 'spikes') { this.cops.dropSpikes(this); audio.spikes(); bus.emit('popup', { text: 'SPIKE STRIP!', color: '#e8e8e8', size: 20 }); }
  }

  updateLaunch(dt, input) {
    const p = this.player;
    p.vel.f = 0;
    p.vel.x = 0;
    this.launchT += dt;
    if (input.throttle && this.launchT < LAUNCH.countdown) this.launchHeldEarly = true;

    const stage = Math.floor(this.launchT / (LAUNCH.countdown / 3));
    if (this.launchT >= LAUNCH.countdown) {
      this.launchActive = false;
      this.launchGoAt = this.launchT;
      bus.emit('launch', { stage: 'go' });
      this.pursuit.gap = PURSUIT.maxGap;
      this.camRig.kick(4);
      this.awaitPerfect = !this.launchHeldEarly;
      this.perfectT = 0;
    } else if (stage !== this.launchStage) {
      this.launchStage = stage;
      bus.emit('launch', { stage });
    }
  }

  updateRunTiming(dt, input) {
    if (this.launchActive) return;
    this.runTime += dt;
    if (this.awaitPerfect) {
      this.perfectT += dt;
      if (input.throttle && this.perfectT <= LAUNCH.perfectWindow) {
        this.awaitPerfect = false;
        this.player.addTurbo(LAUNCH.perfectTurbo);
        audio.perfect();
        bus.emit('popup', { text: 'PERFECT LAUNCH!', color: '#7cf29a', size: 32 });
      } else if (this.perfectT > LAUNCH.perfectWindow) {
        this.awaitPerfect = false;
      }
    }
    if (!this.quarterMileDone && this.player.d / HUD.pixelsPerMeter >= LAUNCH.quarterMileM) {
      this.quarterMileDone = true;
      bus.emit('popup', { text: `QUARTER MILE: ${this.runTime.toFixed(1)}s`, color: '#ffd84a', size: 30 });
    }
  }

  updateRivers(dt) {
    const p = this.player;
    for (const r of this.spawner.rivers) {
      if (!this.rivers.some((x) => x.d === r.d)) this.rivers.push(new River(this.scene, r.d));
    }
    this.rivers = this.rivers.filter((r) => {
      if (r.d < p.d - 1500) { r.destroy(); return false; }
      r.update(dt, p);
      return true;
    });
    if (p.dead || this.gameOver) return;
    for (const r of this.rivers) {
      if (r.contains(p.x, p.d) && !p.airborne) {
        this.onCrocDeath(r);
        return;
      }
    }
  }

  onCrocDeath(river) {
    const p = this.player;
    river.lunge(p.x, p.d);
    p.bust();
    this.camRig.kick(16);
    this.endRun('crocs');
  }

  updateZones() {
    if (this.launchActive || this.gameOver) return;
    const zone = zoneAt(this.player.d);
    if (this.fight?.active) {
      this.zoneId = zone.id;
      this.zone = zone.name;
      return;
    }
    if (this.demo) {
      this.zoneId = 'red';
      this.zone = zoneName(0);
      if (!this.introBanner) {
        this.introBanner = true;
        this.announceZone(zoneAt(0));
      }
      return;
    }
    if (this.pendingZoneBanner) {
      this.pendingZoneBanner = false;
      this.announceZone(zone);
    } else if (!this.introBanner) {
      this.introBanner = true;
      this.announceZone(zone);
    } else if (zone.id !== this.zoneId) {
      this.announceZone(zone);
    }
    this.zoneId = zone.id;
    this.zone = zone.name;
  }

  triggerDevBoss() {
    if (!this.dev || this.gameOver) return;
    if (this.fight.active) this.fight.abort(this);
    const zone = this.demo ? zoneAt(0) : zoneAt(this.player.d);
    this.boss.hold();
    this.fight.start(zone.id, this, this.demo ? 0 : lapIndex(this.player.d));
  }

  announceZone(zone) {
    if (!zone || this.zoneSeen.has(zone.id)) return;
    if (this.demo && zone.id !== 'red') return;
    this.zoneSeen.add(zone.id);
    bus.emit('banner', { text: `NEW ZONE REACHED: ${zone.name}` });
    audio.zoneSting();
  }

  skipZoneWindow() {
    const d = this.player.d;
    const lead = LAP.typicalSpeed * (BOSS.approachSeconds + 2);
    if (this.demo) {
      const target = Math.max(0, ZONE_LEN - lead);
      if (d < target) this.debugTeleport(target);
      return;
    }
    let target = zoneEnd(d) - lead;
    if (target < d + 600) target = zoneEnd(d) + ZONE_LEN - lead;
    this.debugTeleport(Math.max(0, target));
  }

  /** Keep a demo run inside Zone 1. Beating Big Kev ends the demo. */
  enforceDemoCap() {
    if (!this.demo || this.gameOver || this.launchActive) return;
    if ((this.bossesDefeated || 0) >= 1) {
      this.endRun('demo');
      return;
    }
    if (this.player.d >= ZONE_LEN && !this.fight.active) {
      this.boss.hold();
      this.fight.start('red', this, 0);
    }
  }

  handleCollisions() {
    const p = this.player;
    p.onRough = false;
    p.onIce = false;
    if (!p.dead) {
      const pr = p.hitRect();
      const pad = PICKUP.radius;
      for (const k of this.entities.query(GROUPS.PICKUP, { l: pr.l - pad, r: pr.r + pad, t: pr.t - pad, b: pr.b + pad })) k.onPlayerHit(p, this);
    }
    if (p.dead || p.airborne) return;
    for (const z of this.entities.query(GROUPS.ZONE, p.hitRect())) z.onPlayerHit(p, this);
    for (const r of this.entities.query(GROUPS.RAMP, p.hitRect())) r.onPlayerHit(p, this);
    if (p.airborne) return;
    for (const e of this.entities.query(GROUPS.SOLID, p.hitRect())) e.onPlayerHit(p, this);
    for (const h of this.entities.query(GROUPS.HAZARD, p.hitRect())) h.onPlayerHit(p, this);
  }

  onPickup(pk) {
    const p = this.player;
    const info = pk.snack
      ? { label: pk.snack.label, color: pk.snack.color }
      : PICKUP_TYPES[pk.type];
    let text = info.label;
    if (pk.type === 'snack' || pk.type === 'health') {
      const before = p.hp;
      const heal = pk.snack?.heal || PICKUP.healthAmount;
      p.hp = Math.min(p.maxHp, p.hp + heal);
      text = `${info.label} +${Math.round(p.hp - before)}`;
    } else if (pk.type === 'turbo') {
      p.addTurbo(PICKUP.turboAmount);
      text = 'TURBO CANISTER';
    } else if (pk.type === 'ammo') {
      this.inventory.ammo = Math.min(COPS.ammoMax, this.inventory.ammo + COPS.ammoPerPickup);
      text = `AMMO +${COPS.ammoPerPickup}`;
    } else {
      this.inventory[pk.type] = Math.min(PICKUP.inventoryMax, this.inventory[pk.type] + 1);
      text = `${info.label} +1`;
    }
    bus.emit('popup', { text, color: info.color, size: 24 });
    bus.emit('pickup', { type: pk.type === 'snack' ? 'health' : pk.type });
  }

  onPothole() {
    audio.pothole();
    this.camRig.kick(POTHOLE.shake);
    bus.emit('popup', { text: 'POTHOLE!', color: '#ffd0a0', size: 20 });
  }

  checkNearMisses() {
    const p = this.player;
    if (p.dead || p.airborne) return;
    const m = NEAR_MISS_MARGIN;
    const pr = p.hitRect();
    for (const e of this.entities.all) {
      if (e.group !== GROUPS.SOLID || !e.solid || e.nearDone) continue;
      if (e.hittable === false) continue;
      if (Math.abs(e.d - p.d) > 160) continue;
      const er = e.rect();
      const overlapsWide = er.l < pr.r + m && er.r > pr.l - m && er.t < pr.b + m && er.b > pr.t - m;
      if (overlapsWide) e.nearFlag = true;
      if (e.nearFlag && p.d > e.d + e.hitH / 2 + 20) {
        e.nearDone = true;
        const key = e.rbId ? 'rb' + e.rbId : e;
        if (this.awardedNear.has(key)) continue;
        this.awardedNear.add(key);
        const nearPts = this.award(50);
        this.bonusBank += nearPts;
        p.addTurbo(TURBO.fromNearMiss);
        audio.nearMiss();
        bus.emit('popup', { text: `CLOSE CALL  +${nearPts}`, color: '#9be7ff', size: 22 });
      }
    }
  }

  onRooHit() {
    audio.roo();
    bus.emit('popup', { text: 'ROO STRIKE!', color: '#ffb86b', size: 24 });
  }

  onCollision(entity, scale) {
    const kind = entity.def && entity.def.kind;
    audio.crash({ heavy: kind === 'heavy' || kind === 'traffic', scale });
  }

  onRamp(ramp, result) {
    if (result === 'launch') this.camRig.kick(3);
    audio.jump({ big: result === 'launch' });
  }

  spark() {}

  setupPlayerEvents() {
    const ev = this.player.events;
    ev.on('turboStart', () => {
      this.camRig.turboKick();
      bus.emit('turboStart');
    });
    ev.on('hit', ({ damage, cop, roo, pothole }) => {
      if (pothole) {
        this.pursuit.penalize(POTHOLE.gapPenalty);
        return;
      }
      if (cop && !roo) audio.crash({ scrape: true, scale: 0.6 });
      if (roo) {
        this.camRig.kick(3);
        this.pursuit.penalize(1.2);
        bus.emit('hit', { damage });
        return;
      }
      this.camRig.kick(7 + Math.min(14, damage * 0.55));
      if (!cop) this.pursuit.penalize(PURSUIT.hitPenaltyBase + damage * PURSUIT.hitPenaltyPerDamage);
      bus.emit('hit', { damage });
    });
    ev.on('driftEnd', ({ points, mult, boost }) => {
      const pts = this.award(points);
      this.driftBank += pts;
      bus.emit('popup', { text: `DRIFT x${mult}  +${pts}`, color: '#ffb02e', size: 30 });
      if (boost > 0) {
        bus.emit('popup', { text: 'DRIFT BOOST!', color: '#5ee7ff', size: 26 });
        this.camRig.kick(5);
      }
    });
    ev.on('driftLost', ({ points }) => {
      bus.emit('popup', { text: `DRIFT LOST  -${points}`, color: '#ff6b5e', size: 24 });
    });
    ev.on('land', (info) => this.onLand(info));
    ev.on('dead', () => this.onDead());
  }

  onLand({ time, hop, startD, endD }) {
    const p = this.player;
    if (p.dead) return;
    if (hop) { audio.land({ hop: true }); return; }

    const under = this.entities.query(GROUPS.SOLID, p.hitRect());
    if (under.length) {
      p.invuln = 0;
      p.takeHit({ damage: AIR.landDamageOnObstacle, speedLoss: AIR.landSpeedLossOnObstacle, x: under[0].x, y: under[0].y });
      for (const e of under) {
        if (!e.def) { e.solid = false; }
        else if (e.def.kind === 'static' || e.def.kind === 'heavy') e.pushPlayerOut(p);
        else e.knockAway(p);
      }
      this.camRig.kick(18);
      audio.land({ heavy: true });
      bus.emit('popup', { text: 'BAD LANDING!', color: '#ff6b5e', size: 30 });
      return;
    }

    const pts = this.award(Math.round((time * AIR.pointsPerSec) / 10) * 10);
    this.airBank += pts;
    p.addTurbo(time * TURBO.fromAirPerSec);
    bus.emit('popup', { text: `AIR ${time.toFixed(1)}s  +${pts}`, color: '#7cf29a', size: 30 });

    for (const r of this.rivers) {
      if (r.cleared) continue;
      const wNear = r.d - RIVER.waterWidth / 2, wFar = r.d + RIVER.waterWidth / 2;
      const offRoad = Math.abs(p.x - centerX(p.d)) > ROAD_HALF - 2;
      if (offRoad && startD < wNear && endD > wFar) {
        r.cleared = true;
        const crocPts = this.award(RIVER.clearBonus);
        this.airBank += crocPts;
        p.addTurbo(RIVER.clearTurbo);
        bus.emit('popup', { text: `CROC JUMP  +${crocPts}`, color: '#ffd84a', size: 34 });
      }
    }

    audio.land({ heavy: false, time });
    const power = clamp(time / 1.2, 0.4, 1.6);
    this.camRig.kick(AIR.bumpShake * power);
  }

  onDead() {
    this.endRun('wrecked');
  }

  onBusted() {
    this.player.bust();
    this.endRun('busted');
  }

  endRun(reason) {
    if (this.gameOver) return;
    this.gameOver = true;
    this.endReason = reason;
    this.finalScore = this.score;
    audio.onGameOver(reason);
    this.camRig.kick(reason === 'busted' ? 10 : 22);
    bus.emit('gameover');
  }

  award(points) {
    return Math.max(0, Math.round((points || 0) * this.lapMult));
  }

  get lapMult() {
    return lapMultiplier(lapIndex(this.player?.d || 0));
  }

  bankDistance() {
    const d = this.player.d;
    const prev = this.scoreAt || 0;
    const dd = d - prev;
    if (dd > 0 && dd < 6000) this.distScore += (dd / HUD.pixelsPerMeter) * this.lapMult;
    this.scoreAt = d;
  }

  get score() {
    if (this.finalScore !== undefined) return this.finalScore;
    return Math.floor((this.distScore || 0) + this.driftBank + this.airBank + this.bonusBank);
  }

  stats() {
    const p = this.player;
    return {
      score: this.score,
      distanceM: Math.floor(p.d / HUD.pixelsPerMeter),
      zone: this.zone,
      zoneId: this.zoneId,
      lap: this.demo ? 1 : lapIndex(p.d) + 1,
      bosses: this.bossesDefeated || 0,
      reason: this.endReason,
      demo: !!this.demo,
      runTime: this.runTime,
      ticks: this.tick,
      hp: p.hp,
      maxSpeedKmh: Math.round((this.maxSpeed || 0) * HUD.speedToKmh),
    };
  }

  debugTeleport(d) {
    const p = this.player;
    if (this.demo) d = Math.min(Math.max(0, d), ZONE_LEN + Math.round(ZONE_LEN * 0.2));
    p.d = d;
    p.x = centerX(d);
    p.heading = roadAngle(d);
    this.spawner.skipTo(d + 300);
    this.enemies?.skipTo(d);
    this.fight?.abort(this);
    this.fires?.clear();
    if (this.boss) this.boss.sync(d);
    this.spawner.nextRoadblockD = Math.max(this.spawner.nextRoadblockD, d + 4000);
    this.entities.cull(d - 100);
    this.pursuit.gap = PURSUIT.maxGap;
    this.scoreAt = d;
    this.quarterMileDone = true;
    this.launchActive = false;
    bus.emit('launch', { stage: 'hide' });
  }

  debugCenter(d) { return centerX(d); }
}

export { zoneOrdinal };
