// ---------------------------------------------------------------------------
// BossFight.js  -  One fight per zone, hooked to BossGate.active / hold / finish.
// The van never stops. Every boss telegraphs, then attacks, and can be beaten
// with a readable hit: gun, drift-ram, or oil. Airborne oil can blind a
// road-vehicle boss for a few seconds. Defeat pays a bonus.
// ---------------------------------------------------------------------------
import { BOSS, ROAD_HALF, PIPE, JUMP } from '../config.js';
import { bossForZone } from './BossCatalog.js';
import { ZONE_LIST, zoneOrdinal, lapIndex } from '../world/Zones.js';
import { centerX, roadAngle, dirtCenterX } from '../world/RoadPath.js';
import { bus } from './bus.js';
import { audio } from './Audio.js';
import { simRand, simChance } from '../sim/rng.js';
import { demoOn } from '../demo.js';
import Ramp from '../objects/Ramp.js';
import { damp } from '../utils/math.js';

const DEG = 180 / Math.PI;

function finite(n, fallback = 0) {
  return Number.isFinite(n) ? n : fallback;
}

export default class BossFight {
  constructor(scene) {
    this.scene = scene;
    this.active = false;
    this.def = null;
    this.hp = 0;
    this.maxHp = 1;
    this.parts = [];
    this.shots = [];
    this.adds = [];
    this.fx = [];
    this.t = 0;
    this.introT = 0;
    this.spins = 0;
    this.needSpins = 3;
    this.ending = false;
    this.zoneId = 'red';
    this.telegraph = 0;
    this.attackT = 0;
    this.hurtCool = 0;
    this.phase = 'idle';
    this.phaseT = 0;
    this.attackLane = 0;
    this.hitFlash = 0;
    this.nextRampD = null;
    this.chop = { x: 0, d: 0, vx: 0, vd: 0, bank: 0 };
    this.roo = { height: 0, hop: 'idle', hopT: 0, landX: 0, landD: 0 };
    this.blindT = 0;
    this.blindCool = 0;
    this.splat = null;
  }

  snapshot() {
    if (!this.active || !this.def) return null;
    return {
      name: this.def.name,
      hp: this.hp,
      maxHp: this.maxHp,
      spins: this.def.spins ? this.spins : null,
      needSpins: this.needSpins,
      intro: this.introT > 0,
      clue: this.def.clue || '',
      telegraph: this.telegraph > 0,
      blinded: this.blindT > 0,
    };
  }

  start(zoneId, game, lap = 0) {
    if (this.active) return;
    const def = bossForZone(zoneId);
    this.def = def;
    this.zoneId = zoneId;
    this.maxHp = def.spins ? 3 : def.hp + lap * 4;
    this.hp = this.maxHp;
    this.needSpins = 3;
    this.spins = 0;
    this.t = 0;
    this.introT = BOSS.introSeconds;
    this.ending = false;
    this.active = true;
    this.telegraph = 0;
    this.attackT = 0;
    this.hurtCool = 0;
    this.phase = 'idle';
    this.phaseT = 1.1;
    this.attackLane = 0;
    this.hitFlash = 0;
    this._spinLock = 0;
    this.nextRampD = null;
    this.blindT = 0;
    this.blindCool = 0;
    this.clearSplat();
    this.chop = { x: game.player.x, d: game.player.d + 260, vx: 0, vd: 0, bank: 0 };
    this.roo = { height: 0, hop: 'idle', hopT: 0, landX: game.player.x, landD: game.player.d + 180 };
    this.clearSprites();
    this.spawnBody(game);
    this.place(game);
    game.boss.hold();
    audio.bossSting();
    bus.emit('bossIntro', {
      id: def.id,
      name: def.name,
      phrase: def.clue || def.phrase,
      clue: def.clue,
      portrait: def.portrait,
    });
  }

  spawnBody(game) {
    const p = game.player;
    const id = this.def.id;
    const add = (tex, dx, dd, w, h, scale = 1) => {
      const spr = this.scene.add.image(p.x + dx, -(p.d + dd), tex).setDepth(14).setScale(scale);
      this.parts.push({ tex, dx, dd, w, h, spr, hp: 1, x: p.x + dx, d: p.d + dd });
      return spr;
    };
    const fx = (tex, depth, scale = 1) => {
      const spr = this.scene.add.image(p.x, -p.d, tex).setDepth(depth).setScale(scale);
      this.fx.push(spr);
      return spr;
    };
    if (id === 'kev') {
      add('boss-kev-cab', 0, 280, 56, 90);
      add('boss-kev-trailer', 0, 170, 56, 110);
      add('boss-kev-trailer', 0, 50, 56, 110);
      add('boss-kev-trailer', 0, -70, 56, 110);
    } else if (id === 'swoop') {
      this.chopperShadow = fx('boss-chopper-shadow', 5, 1.15);
      add('boss-chopper', 0, 260, 88, 64, 1.35);
      this.parts[0].spr.setDepth(22);
      this.chopperRotor = fx('boss-chopper-rotor', 23, 1.35);
      this.chopperLight = fx('boss-chopper-light', 6, 1);
      this.chopperStrobe = fx('boss-chopper-strobe', 24, 1.2);
    } else if (id === 'ronnie') {
      this.rooShadow = fx('boss-roo-shadow', 5, 1.2);
      this.rooLand = fx('boss-roo-land', 6, 1);
      add('boss-roo', 0, 240, 64, 100, 1.2);
    } else if (id === 'duke') {
      add('boss-duke', 0, 250, 42, 78, 1.25);
      add('en-bikie', -54, 210, 36, 62, 1.2);
      add('en-bikie', 54, 210, 36, 62, 1.2);
      add('en-bikie', -96, 170, 36, 62, 1.2);
      add('en-bikie', 96, 170, 36, 62, 1.2);
    } else if (id === 'warlord') {
      add('boss-warrig', 0, 270, 64, 104);
    } else if (id === 'barry') {
      add('boss-caravan', 0, 280, 74, 124);
    } else if (id === 'reg') {
      add('boss-reg', 0, 240, 50, 84);
    } else {
      add('boss-roadhog', 0, 250, 70, 110, 1.2);
    }
  }

  update(dt, game) {
    if (!this.active) {
      if (game.boss?.active && !game.launchActive && !game.gameOver) {
        if (game.demo || demoOn()) {
          this.start('red', game, 0);
        } else {
          const ord = zoneOrdinal(game.player.d);
          const prev = ZONE_LIST[(ord - 1 + ZONE_LIST.length) % ZONE_LIST.length];
          this.start(prev.id, game, lapIndex(game.player.d));
        }
      }
      return;
    }
    if (game.gameOver) { this.abort(game); return; }
    this.t += dt;
    this.introT = Math.max(0, this.introT - dt);
    this.telegraph = Math.max(0, this.telegraph - dt);
    this.attackT = Math.max(0, this.attackT - dt);
    this.hurtCool = Math.max(0, this.hurtCool - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.blindT = Math.max(0, (this.blindT || 0) - dt);
    this.blindCool = Math.max(0, (this.blindCool || 0) - dt);
    this._spinLock = Math.max(0, (this._spinLock || 0) - dt);
    this.think(dt, game);
    this.drive(dt, game);
    this.ensureFightRamps(game);
    this.place(game);
    this.contact(game);
    this.updateShots(dt, game);
    this.hitDrops(game);
    if (this.hp <= 0 && !this.ending) this.defeat(game);
  }

  think(dt, game) {
    if (this.introT > 0) return;
    this.phaseT -= dt;
    if (this.phase === 'idle' && this.phaseT <= 0) {
      this.phase = 'telegraph';
      this.phaseT = BOSS.telegraphMin + (this.def.id === 'kev' ? 0.18 : 0);
      this.telegraph = this.phaseT;
      this.attackLane = simRand(-70, 70);
      if (this.def.id === 'ronnie') {
        this.roo.hop = 'crouch';
        this.roo.hopT = 0;
        this.roo.landX = game.player.x;
        this.roo.landD = game.player.d + 40;
      }
      bus.emit('popup', { text: 'WATCH IT', color: '#ffe08a', size: 18 });
    } else if (this.phase === 'telegraph' && this.phaseT <= 0) {
      this.phase = 'attack';
      this.phaseT = this.def.id === 'ronnie' ? 1.05 : 0.85;
      this.attackT = this.phaseT;
      this.beginAttack(game);
    } else if (this.phase === 'attack' && this.phaseT <= 0) {
      this.phase = 'recover';
      this.phaseT = 0.7;
      if (this.def.id === 'ronnie') this.roo.hop = 'land';
    } else if (this.phase === 'recover' && this.phaseT <= 0) {
      this.phase = 'idle';
      this.phaseT = 0.55 + simRand(0, 0.35);
      if (this.def.id === 'ronnie') this.roo.hop = 'idle';
    }
  }

  beginAttack(game) {
    const id = this.def.id;
    if (id === 'warlord') {
      this.toss(game, 'hz-molotov');
      if (simChance(0.55)) this.toss(game, 'hz-molotov');
    } else if (id === 'barry') {
      this.toss(game, simChance(0.34) ? 'hz-chair' : simChance(0.5) ? 'hz-esky' : 'hz-gnome');
      if (simChance(0.45)) this.stampede(game, 'en-dog');
    } else if (id === 'duke') this.toss(game, simChance(0.34) ? 'hz-chain' : simChance(0.5) ? 'hz-bottle' : 'hz-spanner');
    else if (id === 'roadhog' || id === 'clive') {
      this.stampede(game, 'wl-hog');
      if (simChance(0.5)) this.stampede(game, 'wl-hog');
    } else if (id === 'swoop') this.dropPipeBomb(game);
    else if (id === 'ronnie') {
      this.roo.hop = 'leap';
      this.roo.hopT = 0;
      this.roo.landX = game.player.x;
      this.roo.landD = game.player.d + 28;
    }
  }

  drive(dt, game) {
    const p = game.player;
    const id = this.def.id;
    const sway = Math.sin(this.t * (id === 'barry' ? 1.4 : 1.1));
    const lead = 230 + Math.sin(this.t * 0.7) * 30;
    const attacking = this.phase === 'attack';
    for (let i = 0; i < this.parts.length; i++) {
      const part = this.parts[i];
      if (id === 'kev') {
        part.dd = lead - i * 108;
        const snake = Math.sin(this.t * 2.35 - i * 0.95);
        part.dx = snake * (i === 0 ? 36 : 108 + i * 10);
        if (attacking) part.dx += this.attackLane * 0.18;
      } else if (id === 'barry' || id === 'warlord') {
        part.dd = lead - i * 42;
        part.dx = sway * (70 + i * 8);
        if (attacking) part.dx += this.attackLane * 0.35;
      } else if (id === 'roadhog' || id === 'clive') {
        part.dd = lead - i * 42;
        const gallop = Math.sin(this.t * 11);
        part.dx = sway * 64 + gallop * 6;
        if (this.phase === 'telegraph') part.dd = 210;
        if (attacking) part.dx = damp(part.dx, this.attackLane, 6, dt);
      } else if (id === 'ronnie') {
        this.driveRoo(dt, game, part);
      } else if (id === 'swoop') {
        this.driveChopper(dt, game, part);
      } else if (id === 'duke') {
        part.dd = lead - i * 42;
        const pinch = attacking ? 0.55 : 1;
        part.dx = (i - 2) * 42 * pinch + sway * 20;
        if (i === 0 && attacking) part.dx = this.attackLane * 0.4;
      } else if (id === 'reg') {
        part.dd = lead;
        part.dx = sway * 80;
        if (attacking) part.dx = this.attackLane;
      }
      part.dx = finite(part.dx);
      part.dd = finite(part.dd, 220);
    }
    if (this.blindT > 0 && this.isVehicleBoss()) {
      const swayBlind = Math.sin(this.t * 11.5) * 118 + Math.sin(this.t * 4.2) * 46;
      for (const part of this.parts) {
        part.dx = finite(part.dx + swayBlind);
        part.dd = finite(part.dd - 28 * dt, 160);
        if (Math.abs(part.dx) > ROAD_HALF + 36 && this.hurtCool <= 0) {
          this.hurt(game, 1, 'oil');
        }
      }
    }
  }

  isVehicleBoss() {
    const id = this.def?.id;
    return id === 'kev' || id === 'duke' || id === 'warlord' || id === 'barry' || id === 'reg';
  }

  clearSplat() {
    if (this.splat) {
      this.splat.destroy();
      this.splat = null;
    }
  }

  applyWindshieldOil(game) {
    if (!this.isVehicleBoss()) return false;
    if (this.blindCool > 0) return false;
    this.blindT = BOSS.oilBlindSeconds;
    this.blindCool = BOSS.oilBlindCooldown;
    const part = this.parts[0];
    if (part) {
      this.clearSplat();
      this.splat = this.scene.add.image(part.x, -part.d, 'oil-splat').setDepth(26).setScale(2.1).setAlpha(0.98);
    }
    bus.emit('popup', { text: 'WINDSHIELD OIL!', color: '#c08cff', size: 26 });
    audio.oil();
    return true;
  }

  driveRoo(dt, game, part) {
    const p = game.player;
    this.roo.hopT += dt;
    if (this.roo.hop === 'crouch') {
      this.roo.height = 0;
      part.dd = 200;
      part.dx = damp(part.dx, (p.x - centerX(p.d)) * 0.4, 4, dt);
    } else if (this.roo.hop === 'leap' || this.phase === 'attack') {
      const u = Math.min(1, this.roo.hopT / 0.95);
      this.roo.height = 92 * 4 * u * (1 - u);
      const landOff = this.roo.landX - centerX(this.roo.landD);
      part.dx = damp(part.dx, landOff, 5, dt);
      part.dd = damp(part.dd, this.roo.landD - p.d, 5, dt);
      if (u > 0.92 && this.roo.height < 8) this.crush(game);
    } else if (this.roo.hop === 'land') {
      this.roo.height = 0;
      part.dd = 150;
    } else {
      this.roo.height = Math.abs(Math.sin(this.t * 3.2)) * 18;
      part.dx = Math.sin(this.t * 1.8) * 90;
      part.dd = 230;
    }
  }

  crush(game) {
    const p = game.player;
    if (p.dead || p.airborne) return;
    if (Math.abs(p.x - this.roo.landX) < 46 && Math.abs(p.d - this.roo.landD) < 50) {
      p.takeHit({ damage: BOSS.scrapeDamage, speedLoss: BOSS.scrapeSpeedLoss, x: this.roo.landX, y: -this.roo.landD, soft: true });
    }
  }

  driveChopper(dt, game, part) {
    const p = game.player;
    const wantDx = (this.phase === 'telegraph' || this.phase === 'attack')
      ? this.attackLane
      : Math.sin(this.t * 0.85) * 70;
    const wantDd = 255 + Math.sin(this.t * 1.05) * 18;
    const targetX = centerX(p.d + wantDd) + wantDx;
    const targetD = p.d + wantDd;
    const follow = p.airborne ? 1.35 : 1;
    const ax = (targetX - this.chop.x) * 3.4 * follow - this.chop.vx * 2.6;
    const ad = (targetD - this.chop.d) * 3.2 * follow - this.chop.vd * 2.4;
    this.chop.vx = finite(this.chop.vx + ax * dt);
    this.chop.vd = finite(this.chop.vd + ad * dt);
    this.chop.x = finite(this.chop.x + this.chop.vx * dt, targetX);
    this.chop.d = finite(this.chop.d + this.chop.vd * dt, targetD);
    this.chop.bank = damp(this.chop.bank, clampBank(this.chop.vx), 5, dt);
    part.dx = this.chop.x - centerX(this.chop.d);
    part.dd = this.chop.d - p.d;
  }

  ensureFightRamps(game) {
    const id = this.def?.id;
    if (id !== 'kev' && id !== 'swoop') return;
    const p = game.player;
    if (this.nextRampD == null) this.nextRampD = p.d + 480;
    while (this.nextRampD < p.d + 1500) {
      const d = this.nextRampD;
      this.nextRampD += 920;
      if (id === 'kev') {
        const x = dirtCenterX(d);
        game.entities.add(new Ramp(game.scene, { x, d, safe: true, kind: 'boss' }));
      } else {
        game.entities.add(new Ramp(game.scene, { x: centerX(d), d, safe: true, kind: 'boss' }));
        game.entities.add(new Ramp(game.scene, { x: dirtCenterX(d + 40), d: d + 40, safe: true, kind: 'boss' }));
      }
      game.road?.jumpClears?.push({ a: d - JUMP.clearBefore, b: d + JUMP.clearAfter });
    }
  }

  place(game) {
    const p = game.player;
    for (const part of this.parts) {
      const d = finite(p.d + part.dd, p.d);
      const x = finite(centerX(d) + part.dx, p.x);
      part.x = x; part.d = d;
      part.spr.setPosition(x, -d).setAngle(roadAngle(d) * DEG);
      if (this.hitFlash > 0) part.spr.setTintFill?.(0xffffff);
      else if (this.telegraph > 0) part.spr.setTint(0xffe08a);
      else part.spr.clearTint();
    }
    if (this.def?.id === 'swoop') this.placeChopper(game);
    if (this.def?.id === 'ronnie') this.placeRoo(game);
    if (this.def?.id === 'roadhog' || this.def?.id === 'clive') this.placeHog(game);
    if (this.def?.id === 'kev') this.placeKev(game);
    if (this.splat && this.parts[0]) {
      const cab = this.parts[0];
      this.splat.setPosition(cab.x, -cab.d - 8).setAngle(cab.spr.angle).setVisible(this.blindT > 0);
      this.splat.setAlpha(0.55 + 0.4 * Math.min(1, this.blindT));
    }
  }

  placeKev() {
    for (let i = 0; i < this.parts.length; i++) {
      const part = this.parts[i];
      const snake = Math.sin(this.t * 2.35 - i * 0.95);
      part.spr.setAngle(roadAngle(part.d) * DEG + snake * 16);
    }
  }

  placeChopper() {
    const part = this.parts[0];
    if (!part) return;
    const hover = 52;
    const bank = this.chop.bank || 0;
    if (this.chopperShadow) {
      this.chopperShadow
        .setPosition(part.x + 10, -part.d + 22)
        .setScale(1.28, 0.68)
        .setAngle(bank * 0.35)
        .setAlpha(0.42);
    }
    if (this.chopperRotor) {
      this.chopperRotor
        .setPosition(part.x, -part.d - 8)
        .setAngle((this.t * 720) % 360)
        .setAlpha(0.55);
    }
    if (this.chopperStrobe) {
      const on = Math.floor(this.t * 8) % 2 === 0;
      this.chopperStrobe.setPosition(part.x, -part.d).setTint(on ? 0xff2a2a : 0x2a62ff).setAlpha(0.9);
    }
    if (this.chopperLight) {
      const lock = this.phase === 'telegraph' || this.phase === 'attack';
      this.chopperLight
        .setPosition(part.x, -part.d + 70)
        .setAlpha(lock ? 0.42 : 0.18)
        .setScale(lock ? 1.15 : 0.85, lock ? 1.35 : 1);
    }
    part.spr
      .setPosition(part.x, -part.d - hover * 0.18)
      .setAngle(roadAngle(part.d) * DEG + bank);
  }

  placeRoo() {
    const part = this.parts[0];
    if (!part) return;
    const h = this.roo.height || 0;
    const crouch = this.roo.hop === 'crouch';
    const stretch = this.roo.hop === 'leap' && h > 30;
    const land = this.roo.hop === 'land';
    const sx = crouch ? 1.18 : stretch ? 0.88 : land ? 1.22 : 1.12;
    const sy = crouch ? 0.82 : stretch ? 1.28 : land ? 0.78 : 1.12;
    part.spr.setPosition(part.x, -part.d - h * 0.55).setScale(sx, sy);
    const sh = crouch || land ? 1.35 : Math.max(0.45, 1.2 - h * 0.01);
    if (this.rooShadow) {
      this.rooShadow
        .setPosition(part.x, -part.d)
        .setScale(sh, sh * 0.55)
        .setAlpha(land ? 0.62 : 0.28 + (1 - Math.min(1, h / 90)) * 0.28);
    }
    if (this.rooLand) {
      const show = this.phase === 'telegraph' || this.phase === 'attack';
      this.rooLand
        .setPosition(this.roo.landX, -this.roo.landD)
        .setVisible(show)
        .setAlpha(show ? 0.7 : 0)
        .setScale(0.9 + (this.phase === 'attack' ? 0.2 : 0));
    }
  }

  placeHog() {
    const part = this.parts[0];
    if (!part) return;
    const gallop = Math.sin(this.t * 12);
    const toss = this.phase === 'telegraph' ? Math.sin(this.t * 18) * 10 : gallop * 5;
    part.spr
      .setPosition(part.x, -part.d - Math.abs(gallop) * 4)
      .setAngle(roadAngle(part.d) * DEG + toss)
      .setScale(1.2 + gallop * 0.04, 1.2 - gallop * 0.03);
  }

  contact(game) {
    const p = game.player;
    if (p.dead || p.airborne) return;
    if (this.def.id === 'swoop') return; // flies high: ground contact never hits
    for (const part of this.parts) {
      if (Math.abs(p.x - part.x) > (part.w + 36) / 2) continue;
      if (Math.abs(p.d - part.d) > (part.h + 70) / 2) continue;
      const drift = p.drifting && Math.abs(p.slip) > 0.1;
      const pin = Math.abs(p.x - part.x) < 50 && p.vel.f > 500;
      if (this.def.spins) {
        if (drift || pin) this.addSpin(game);
        else this.scrape(game, part);
        continue;
      }
      const cab = this.def.id !== 'kev' || part.tex === 'boss-kev-cab';
      if (this.def.id === 'kev' && !cab) {
        this.scrape(game, part);
        continue;
      }
      if (drift && cab) this.hurt(game, BOSS.driftDamage, 'drift');
      else if (pin && cab) this.hurt(game, 1, 'pin');
      else this.scrape(game, part);
    }
    for (const a of this.adds) {
      if (!a.alive) continue;
      if (Math.abs(p.x - a.x) < 26 && Math.abs(p.d - a.d) < 28) {
        a.alive = false;
        a.fling = true;
        a.flingT = 0;
      }
    }
  }

  scrape(game, part) {
    const p = game.player;
    p.takeHit({ damage: BOSS.scrapeDamage, speedLoss: BOSS.scrapeSpeedLoss, x: part.x, y: -part.d, soft: true });
    const dir = p.x <= part.x ? -1 : 1;
    p.x += dir * 12;
  }

  hurt(game, amount, kind) {
    if (this.def.spins) return;
    if (this.def.id === 'swoop' && kind === 'gun' && !game.player?.airborne) return;
    if (this.def.id === 'swoop' && kind !== 'gun') return;
    if (this.hurtCool > 0 && kind !== 'gun') return;
    this.hp = Math.max(0, this.hp - amount);
    this.hurtCool = BOSS.hurtCooldown;
    this.hitFlash = 0.1;
    audio.crash({ scrape: true, scale: 0.5 });
    if (kind === 'drift') bus.emit('popup', { text: 'DRIFT RAM', color: '#ffb02e', size: 22 });
    else if (kind === 'gun') bus.emit('popup', { text: 'HIT', color: '#ffe08a', size: 18 });
  }

  addSpin(game) {
    if (this._spinLock > 0) return;
    this._spinLock = 0.8;
    this.spins += 1;
    this.hp = Math.max(0, this.needSpins - this.spins);
    this.hitFlash = 0.12;
    bus.emit('popup', { text: `SPIN ${this.spins} / ${this.needSpins}`, color: '#ffb02e', size: 26 });
    audio.crash({ scrape: true });
    const part = this.parts[0];
    if (part) part.spr.setAngle(part.spr.angle + 50);
  }

  fire(game) {
    if (!this.active) return false;
    const p = game.player;
    if (this.def.id === 'swoop' && !p.airborne) return false;
    let best = null, bs = Infinity;
    for (const part of this.parts) {
      const dd = part.d - p.d, dx = part.x - p.x;
      const reachX = this.def.id === 'swoop' ? 760 : 420;
      const reachD = this.def.id === 'swoop' ? 420 : 320;
      if (Math.abs(dd) > reachD || Math.abs(dx) > reachX) continue;
      const s = Math.abs(dd) + Math.abs(dx);
      if (s < bs) { bs = s; best = part; }
    }
    if (!best) return false;
    if (this.def.spins) this.addSpin(game);
    else this.hurt(game, BOSS.gunDamage, 'gun');
    return true;
  }

  hitDrops(game) {
    if (this.def.id === 'swoop') return;
    const drops = game.cops?.drops || [];
    for (const part of this.parts) {
      for (const dr of drops) {
        if (Math.abs(part.x - dr.x) < 56 && Math.abs(part.d - dr.d) < 56) {
          if (dr.air && dr.type === 'oil' && this.applyWindshieldOil(game)) {
            dr.life = Math.min(dr.life, 0.4);
            continue;
          }
          if (this.def.spins) this.addSpin(game);
          else this.hurt(game, BOSS.oilDamage, 'oil');
        }
      }
    }
  }

  toss(game, tex) {
    const part = this.parts[0];
    if (!part) return;
    const spr = this.scene.add.image(part.x, -part.d, tex).setDepth(15);
    this.shots.push({
      spr, x: part.x, d: part.d, vx: simRand(-80, 80), vd: -40, life: 1.5,
      molotov: tex === 'hz-molotov',
    });
  }

  dropPipeBomb(game) {
    const part = this.parts[0];
    if (!part) return;
    const spr = this.scene.add.image(part.x, -part.d, 'hz-pipebomb').setDepth(15);
    const shadow = this.scene.add.image(part.x, -part.d, 'puff').setTint(0x000000).setAlpha(0.32).setDepth(4).setScale(0.55, 0.32);
    this.shots.push({
      kind: 'pipe', spr, shadow, ring: null,
      x: part.x, d: part.d - 16, vx: simRand(-36, 36), vd: -50,
      height: 86, vh: 40, bounces: 0, maxBounces: simChance(0.5) ? 3 : 2,
      fuse: 0, life: 7, molotov: false,
    });
  }

  stampede(game, tex = 'wl-hog') {
    const p = game.player;
    const x = centerX(p.d + 420) + simRand(-ROAD_HALF + 16, ROAD_HALF - 16);
    const spr = this.scene.add.image(x, -(p.d + 420), tex).setDepth(12);
    this.adds.push({ spr, x, d: p.d + 420, alive: true, vd: tex === 'en-dog' ? 40 : -30, fling: false, flingT: 0 });
  }

  updateShots(dt, game) {
    const p = game.player;
    const keep = [];
    for (const s of this.shots) {
      if (s.kind === 'pipe') {
        this.stepPipe(s, dt, game);
        if (s.dead) continue;
        keep.push(s);
        continue;
      }
      s.life -= dt;
      s.x += s.vx * dt;
      s.d += s.vd * dt;
      s.spr.setPosition(s.x, -s.d);
      if (!p.dead && !p.airborne && Math.abs(s.x - p.x) < 26 && Math.abs(s.d - p.d) < 34) {
        p.takeHit({ damage: 4, speedLoss: 0.03, x: s.x, y: -s.d, soft: true });
        if (s.molotov) game.fires?.spawn(s.x, s.d);
        s.spr.destroy();
        continue;
      }
      if (s.life <= 0) {
        if (s.molotov) game.fires?.spawn(s.x, s.d);
        s.spr.destroy();
        continue;
      }
      keep.push(s);
    }
    this.shots = keep;
    for (const a of this.adds) {
      if (!a.alive && !a.fling) continue;
      if (a.fling) {
        a.flingT += dt;
        const u = Math.min(1, a.flingT / 0.7);
        a.spr.setPosition(a.x + (a.x >= p.x ? 1 : -1) * 80 * u, -a.d - 90 * u);
        a.spr.setScale(1 + 1.8 * u);
        a.spr.setAngle(u * 420);
        a.spr.setAlpha(1 - u);
        if (u >= 1) { a.alive = false; a.fling = false; a.spr.destroy(); }
        continue;
      }
      a.d += (a.vd || -20) * dt;
      a.spr.setPosition(a.x, -a.d);
      if (a.d < p.d - 200) { a.alive = false; a.spr.destroy(); }
    }
    this.adds = this.adds.filter((a) => a.alive || a.fling);
  }

  stepPipe(s, dt, game) {
    const p = game.player;
    s.life -= dt;
    s.x += s.vx * dt;
    s.d += s.vd * dt;
    if (s.fuse > 0) {
      s.fuse -= dt;
      s.height = 0;
      const pulse = 0.85 + 0.15 * Math.sin((PIPE.fuse - s.fuse) * 18);
      if (!s.ring) s.ring = this.scene.add.image(s.x, -s.d, 'blast-ring').setDepth(7);
      s.ring.setPosition(s.x, -s.d).setScale((PIPE.radius / 48) * pulse).setAlpha(0.55 + 0.35 * pulse);
      s.spr.setPosition(s.x, -s.d).setAlpha(0.9);
      s.shadow?.setPosition(s.x, -s.d).setAlpha(0.28);
      if (s.fuse <= 0) this.explodePipe(s, game);
      return;
    }
    s.vh -= PIPE.gravity * dt;
    s.height += s.vh * dt;
    if (s.height <= 0) {
      s.height = 0;
      s.bounces += 1;
      s.vh = Math.abs(s.vh) * PIPE.bounce;
      s.vx *= 0.82;
      s.vd *= 0.82;
      if (s.bounces >= s.maxBounces) s.fuse = PIPE.fuse;
    }
    s.spr.setPosition(s.x, -s.d - s.height).setAngle((s.life * 240) % 360);
    s.shadow?.setPosition(s.x, -s.d).setScale(0.4 + s.height * 0.004, 0.24).setAlpha(0.18 + Math.max(0, 0.2 - s.height * 0.002));
    if (s.life <= 0) this.explodePipe(s, game);
  }

  explodePipe(s, game) {
    if (s.dead) return;
    s.dead = true;
    const p = game.player;
    game.fires?.spawnScorch?.(s.x, s.d);
    if (!p.dead && !p.airborne) {
      const dx = (p.x - s.x) / PIPE.radius;
      const dd = (p.d - s.d) / (PIPE.radius * 0.82);
      if (dx * dx + dd * dd < 1) {
        p.takeHit({ damage: PIPE.damage, speedLoss: 0.04, x: s.x, y: -s.d, soft: true });
      }
    }
    s.spr?.destroy();
    s.shadow?.destroy();
    s.ring?.destroy();
  }

  defeat(game) {
    this.ending = true;
    const bonus = game.award(this.def.score || BOSS.defeatBonus);
    game.bonusBank += bonus;
    bus.emit('popup', { text: `${this.def.name} DOWN  +${bonus}`, color: '#ffd84a', size: 30 });
    if (this.def.id === 'swoop') {
      bus.emit('popup', { text: 'CHOPPER DOWN IN THE BILLABONG', color: '#9be7ff', size: 22 });
    }
    audio.bossDown();
    this.clearSprites();
    this.active = false;
    game.boss.finish();
    game.bossesDefeated = (game.bossesDefeated || 0) + 1;
    if (game.demo || demoOn()) {
      game.endRun('demo');
      return;
    }
    game.pendingZoneBanner = true;
  }

  abort(game) {
    this.clearSprites();
    this.active = false;
    this.introT = 0;
    if (game?.boss?.held) game.boss.finish();
  }

  clearSprites() {
    this.clearSplat();
    for (const p of this.parts) p.spr?.destroy();
    for (const s of this.shots) {
      s.spr?.destroy();
      s.shadow?.destroy();
      s.ring?.destroy();
    }
    for (const a of this.adds) a.spr?.destroy();
    for (const s of this.fx) s?.destroy();
    this.parts = [];
    this.shots = [];
    this.adds = [];
    this.fx = [];
    this.chopperShadow = null;
    this.chopperRotor = null;
    this.chopperLight = null;
    this.chopperStrobe = null;
    this.rooShadow = null;
    this.rooLand = null;
  }
}

function clampBank(vx) {
  const b = Math.max(-18, Math.min(18, vx * 0.08));
  return Number.isFinite(b) ? b : 0;
}
