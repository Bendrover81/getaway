// ---------------------------------------------------------------------------
// BossFight.js  -  One fight per zone, hooked to BossGate.active / hold / finish.
// The van never stops. Every boss telegraphs, then attacks, and can be beaten
// with a readable hit: gun, drift-ram, oil, or spikes. Defeat pays a bonus.
// ---------------------------------------------------------------------------
import { BOSS, ROAD_HALF } from '../config.js';
import { bossForZone } from './BossCatalog.js';
import { ZONE_LIST, zoneOrdinal, lapIndex } from '../world/Zones.js';
import { centerX, roadAngle } from '../world/RoadPath.js';
import { bus } from './bus.js';
import { audio } from './Audio.js';
import { simRand, simChance } from '../sim/rng.js';
import { demoOn } from '../demo.js';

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
    this.clearSprites();
    this.spawnBody(game);
    this.place(game);
    game.boss.hold();
    audio.bossSting();
    bus.emit('bossIntro', {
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
    } else if (id === 'swoop') {
      this.chopperShadow = fx('boss-chopper-shadow', 5, 1.15);
      add('boss-chopper', 0, 260, 88, 64, 1.35);
      this.chopperRotor = fx('boss-chopper-rotor', 16, 1.35);
      this.chopperLight = fx('boss-chopper-light', 6, 1);
      this.chopperStrobe = fx('boss-chopper-strobe', 17, 1.2);
    } else if (id === 'ronnie') {
      add('boss-roo', 0, 240, 60, 90, 1.15);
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
      add('boss-clive', 0, 270, 60, 100);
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
    this._spinLock = Math.max(0, (this._spinLock || 0) - dt);
    this.think(dt, game);
    this.drive(dt, game);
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
      bus.emit('popup', { text: 'WATCH IT', color: '#ffe08a', size: 18 });
    } else if (this.phase === 'telegraph' && this.phaseT <= 0) {
      this.phase = 'attack';
      this.phaseT = 0.85;
      this.attackT = 0.85;
      this.beginAttack(game);
    } else if (this.phase === 'attack' && this.phaseT <= 0) {
      this.phase = 'recover';
      this.phaseT = 0.7;
    } else if (this.phase === 'recover' && this.phaseT <= 0) {
      this.phase = 'idle';
      this.phaseT = 0.55 + simRand(0, 0.35);
    }
  }

  beginAttack(game) {
    const id = this.def.id;
    if (id === 'warlord') this.toss(game, 'hz-molotov');
    else if (id === 'barry') {
      this.toss(game, simChance(0.34) ? 'hz-chair' : simChance(0.5) ? 'hz-esky' : 'hz-gnome');
      if (simChance(0.45)) this.stampede(game, 'en-dog');
    } else if (id === 'duke') this.toss(game, simChance(0.34) ? 'hz-chain' : simChance(0.5) ? 'hz-bottle' : 'hz-spanner');
    else if (id === 'clive') {
      this.stampede(game);
      if (simChance(0.5)) this.stampede(game);
    } else if (id === 'swoop') this.strafe(game);
  }

  drive(dt, game) {
    const p = game.player;
    const id = this.def.id;
    const sway = Math.sin(this.t * (id === 'barry' ? 1.4 : 1.1));
    const lead = 230 + Math.sin(this.t * 0.7) * 30;
    const attacking = this.phase === 'attack';
    for (let i = 0; i < this.parts.length; i++) {
      const part = this.parts[i];
      part.dd = lead - i * (id === 'kev' ? 110 : 42);
      if (id === 'kev' || id === 'barry' || id === 'warlord' || id === 'clive') {
        part.dx = sway * (70 + i * 8);
        if (attacking) part.dx += this.attackLane * 0.35;
      } else if (id === 'ronnie') {
        part.dx = Math.sin(this.t * 1.8) * 90;
        if (this.phase === 'telegraph') part.dd = 210;
        if (attacking) {
          part.dx += Math.sign((p.x - centerX(p.d)) - part.dx || 1) * 50;
          part.dd = 150;
        }
      } else if (id === 'swoop') {
        part.dx = Math.sin(this.t * 0.9) * 56;
        part.dd = 250 + Math.sin(this.t * 1.3) * 20;
        if (this.phase === 'telegraph' || attacking) part.dx = this.attackLane;
      } else if (id === 'duke') {
        const pinch = attacking ? 0.55 : 1;
        part.dx = (i - 2) * 42 * pinch + sway * 20;
        if (i === 0 && attacking) part.dx = this.attackLane * 0.4;
      } else if (id === 'reg') {
        part.dx = sway * 80;
        if (attacking) part.dx = this.attackLane;
      }
      part.dx = finite(part.dx);
      part.dd = finite(part.dd, 220);
    }
  }

  place(game) {
    const p = game.player;
    for (const part of this.parts) {
      const d = finite(p.d + part.dd, p.d);
      const x = finite(centerX(d) + part.dx, p.x);
      part.x = x; part.d = d;
      const flash = this.telegraph > 0 || this.hitFlash > 0;
      part.spr.setPosition(x, -d).setAngle(roadAngle(d) * DEG);
      if (this.hitFlash > 0) part.spr.setTintFill?.(0xffffff);
      else if (this.telegraph > 0) part.spr.setTint(0xffe08a);
      else part.spr.clearTint();
      void flash;
    }
    if (this.def?.id === 'swoop') this.placeChopper(game);
  }

  placeChopper(game) {
    const part = this.parts[0];
    if (!part) return;
    const hover = 46;
    if (this.chopperShadow) {
      this.chopperShadow.setPosition(part.x + 18, -part.d + 28).setScale(1.25, 0.7).setAlpha(0.42);
    }
    if (this.chopperRotor) {
      this.chopperRotor.setPosition(part.x, -part.d - 6).setAngle((this.t * 720) % 360).setAlpha(0.55);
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
    part.spr.setPosition(part.x, -part.d - hover * 0.15);
  }

  contact(game) {
    const p = game.player;
    if (p.dead || p.airborne) return;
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
    let best = null, bs = Infinity;
    for (const part of this.parts) {
      const dd = part.d - p.d, dx = part.x - p.x;
      if (Math.abs(dd) > 320 || Math.abs(dx) > 420) continue;
      const s = Math.abs(dd) + Math.abs(dx);
      if (s < bs) { bs = s; best = part; }
    }
    if (!best) return false;
    if (this.def.spins) this.addSpin(game);
    else this.hurt(game, BOSS.gunDamage, 'gun');
    return true;
  }

  hitDrops(game) {
    const drops = game.cops?.drops || [];
    for (const part of this.parts) {
      for (const dr of drops) {
        if (Math.abs(part.x - dr.x) < 50 && Math.abs(part.d - dr.d) < 50) {
          if (this.def.spins) this.addSpin(game);
          else this.hurt(game, dr.type === 'oil' ? BOSS.oilDamage : BOSS.spikeDamage, dr.type);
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

  strafe(game) {
    const part = this.parts[0];
    if (!part) return;
    const spr = this.scene.add.image(part.x, -part.d, 'hz-spanner').setDepth(15);
    this.shots.push({ spr, x: part.x, d: part.d - 20, vx: 0, vd: -120, life: 1.2, molotov: false });
  }

  stampede(game, tex = 'en-cattle') {
    const p = game.player;
    const x = centerX(p.d + 420) + simRand(-ROAD_HALF + 16, ROAD_HALF - 16);
    const spr = this.scene.add.image(x, -(p.d + 420), tex).setDepth(12);
    this.adds.push({ spr, x, d: p.d + 420, alive: true, vd: tex === 'en-dog' ? 40 : -30, fling: false, flingT: 0 });
  }

  updateShots(dt, game) {
    const p = game.player;
    const keep = [];
    for (const s of this.shots) {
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
    for (const p of this.parts) p.spr?.destroy();
    for (const s of this.shots) s.spr?.destroy();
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
  }
}
