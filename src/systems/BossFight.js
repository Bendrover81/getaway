// ---------------------------------------------------------------------------
// BossFight.js  -  One fight per zone, hooked to BossGate.active / hold / finish.
// The van never stops. Defeat pays a big bonus and hands the zone over.
// ---------------------------------------------------------------------------
import { BOSS, ROAD_HALF } from '../config.js';
import { bossForZone } from './BossCatalog.js';
import { ZONE_LIST, zoneOrdinal, lapIndex } from '../world/Zones.js';
import { centerX, roadAngle } from '../world/RoadPath.js';
import { bus } from './bus.js';
import { audio } from './Audio.js';
import { clamp } from '../utils/math.js';
import { simRand, simChance } from '../sim/rng.js';
import Enemy from '../objects/Enemy.js';

const DEG = 180 / Math.PI;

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
    this.t = 0;
    this.introT = 0;
    this.spins = 0;
    this.needSpins = 3;
    this.ending = false;
    this.zoneId = 'red';
    this.telegraph = 0;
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
    };
  }

  start(zoneId, game, lap = 0) {
    if (this.active) return;
    const def = bossForZone(zoneId);
    this.def = def;
    this.zoneId = zoneId;
    this.maxHp = def.spins ? 3 : def.hp + lap * 3;
    this.hp = this.maxHp;
    this.needSpins = 3;
    this.spins = 0;
    this.t = 0;
    this.introT = BOSS.introSeconds;
    this.ending = false;
    this.active = true;
    this.clearSprites();
    this.spawnBody(game);
    game.boss.hold();
    audio.bossSting();
    bus.emit('bossIntro', { name: def.name, phrase: def.phrase, portrait: def.portrait });
  }

  spawnBody(game) {
    const p = game.player;
    const id = this.def.id;
    const add = (tex, dx, dd, w, h, scale = 1) => {
      const spr = this.scene.add.image(p.x + dx, -(p.d + dd), tex).setDepth(14).setScale(scale);
      this.parts.push({ tex, dx, dd, w, h, spr, hp: 1 });
      return spr;
    };
    if (id === 'kev') {
      add('boss-kev-cab', 0, 280, 56, 90);
      add('boss-kev-trailer', 0, 170, 56, 110);
      add('boss-kev-trailer', 0, 50, 56, 110);
    } else if (id === 'swoop') {
      add('boss-chopper', 0, 260, 70, 50, 1.15);
    } else if (id === 'ronnie') {
      add('boss-roo', 0, 240, 60, 90, 1.1);
    } else if (id === 'duke') {
      add('boss-duke', 0, 250, 36, 70);
      add('en-bikie', -50, 210, 28, 52);
      add('en-bikie', 50, 210, 28, 52);
      add('en-bikie', -90, 170, 28, 52);
      add('en-bikie', 90, 170, 28, 52);
    } else if (id === 'warlord') {
      add('boss-warrig', 0, 270, 60, 100);
    } else if (id === 'barry') {
      add('boss-caravan', 0, 280, 70, 120);
    } else if (id === 'reg') {
      add('boss-reg', 0, 240, 48, 80);
    } else {
      add('boss-clive', 0, 270, 56, 96);
    }
  }

  update(dt, game) {
    if (!this.active) {
      if (game.boss?.active && !game.launchActive && !game.gameOver) {
        const ord = zoneOrdinal(game.player.d);
        const prev = ZONE_LIST[(ord - 1 + ZONE_LIST.length) % ZONE_LIST.length];
        this.start(prev.id, game, lapIndex(game.player.d));
      }
      return;
    }
    if (game.gameOver) { this.abort(); return; }
    this.t += dt;
    this.introT = Math.max(0, this.introT - dt);
    this.telegraph = Math.max(0, this.telegraph - dt);
    const p = game.player;
    this.drive(dt, game);
    this.place(game);
    this.contact(game);
    this.updateShots(dt, game);
    this.hitDrops(game);
    if (this.hp <= 0 && !this.ending) this.defeat(game);
  }

  drive(dt, game) {
    const p = game.player;
    const id = this.def.id;
    const sway = Math.sin(this.t * (id === 'barry' ? 1.4 : 1.1));
    const lead = 230 + Math.sin(this.t * 0.7) * 30;
    for (let i = 0; i < this.parts.length; i++) {
      const part = this.parts[i];
      part.dd = lead - i * (id === 'kev' ? 110 : 42);
      if (id === 'kev' || id === 'barry' || id === 'warlord' || id === 'clive') {
        part.dx = sway * (70 + i * 8);
      } else if (id === 'ronnie') {
        part.dx = Math.sin(this.t * 1.8) * 90;
        if (this.telegraph <= 0 && simChance(dt * 0.55)) this.telegraph = 0.7;
        if (this.telegraph > 0.25) part.dx += Math.sign(p.x - (centerX(p.d) + part.dx)) * 40;
      } else if (id === 'swoop') {
        part.dx = Math.sin(this.t * 0.9) * 50;
        part.dd = 250 + Math.sin(this.t * 1.3) * 20;
        if (simChance(dt * 0.45)) this.dropBear(game);
      } else if (id === 'duke') {
        part.dx = (i - 2) * 42 + sway * 20;
        if (i === 0 && simChance(dt * 0.4)) this.telegraph = 0.55;
      } else if (id === 'reg') {
        part.dx = sway * 80;
      }
    }
    if (id === 'warlord' && simChance(dt * 0.7)) this.toss(game, 'hz-molotov');
    if (id === 'barry' && simChance(dt * 0.8)) this.toss(game, simChance(0.34) ? 'hz-chair' : simChance(0.5) ? 'hz-esky' : 'hz-gnome');
    if (id === 'duke' && simChance(dt * 0.7)) this.toss(game, simChance(0.34) ? 'hz-chain' : simChance(0.5) ? 'hz-bottle' : 'hz-spanner');
    if (id === 'clive' && simChance(dt * 1.1)) this.stampede(game);
    if (id === 'barry' && simChance(dt * 0.25)) this.stampede(game, 'en-dog');
  }

  place(game) {
    const p = game.player;
    for (const part of this.parts) {
      const d = p.d + part.dd;
      const x = centerX(d) + part.dx;
      part.x = x; part.d = d;
      part.spr.setPosition(x, -d).setAngle(roadAngle(d) * DEG);
      if (this.telegraph > 0) part.spr.setTint(0xffe08a);
      else part.spr.clearTint();
    }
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
      if (drift) this.hurt(game, BOSS.driftDamage, 'drift');
      else if (pin) this.hurt(game, 1, 'pin');
      else this.scrape(game, part);
    }
    for (const a of this.adds) {
      if (!a.alive) continue;
      if (Math.abs(p.x - a.x) < 26 && Math.abs(p.d - a.d) < 28) {
        a.alive = false;
        a.spr.destroy();
        // Cattle / dogs never slow the van.
      }
    }
    this.adds = this.adds.filter((a) => a.alive);
  }

  scrape(game, part) {
    const p = game.player;
    p.takeHit({ damage: BOSS.scrapeDamage, speedLoss: BOSS.scrapeSpeedLoss, x: part.x, y: -part.d, soft: true });
    const dir = p.x <= part.x ? -1 : 1;
    p.x += dir * 12;
  }

  hurt(game, amount, kind) {
    if (this.def.spins) return;
    this.hp = Math.max(0, this.hp - amount);
    audio.crash({ scrape: true, scale: 0.5 });
    if (kind === 'drift') bus.emit('popup', { text: 'DRIFT RAM', color: '#ffb02e', size: 22 });
  }

  addSpin(game) {
    if (this._spinLock > 0) return;
    this._spinLock = 0.8;
    this.spins += 1;
    this.hp = Math.max(0, this.needSpins - this.spins);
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
    this._spinLock = Math.max(0, (this._spinLock || 0) - 0.016);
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
    this.shots.push({ spr, x: part.x, d: part.d, vx: simRand(-80, 80), vd: -40, life: 1.5 });
  }

  dropBear(game) {
    const part = this.parts[0];
    if (!part || !game.enemies) return;
    const x = part.x + simRand(-40, 40);
    const d = part.d - 30;
    game.enemies.list.push(new Enemy(this.scene, { kind: 'dropbear', x, d }));
  }

  stampede(game, tex = 'en-cattle') {
    const p = game.player;
    const x = centerX(p.d + 420) + simRand(-ROAD_HALF + 16, ROAD_HALF - 16);
    const spr = this.scene.add.image(x, -(p.d + 420), tex).setDepth(12);
    this.adds.push({ spr, x, d: p.d + 420, alive: true, vd: tex === 'en-dog' ? 40 : -30 });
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
        s.spr.destroy();
        continue;
      }
      if (s.life <= 0) { s.spr.destroy(); continue; }
      keep.push(s);
    }
    this.shots = keep;
    for (const a of this.adds) {
      if (!a.alive) continue;
      a.d += (a.vd || -20) * dt;
      a.spr.setPosition(a.x, -a.d);
      if (a.d < p.d - 200) { a.alive = false; a.spr.destroy(); }
    }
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
    game.pendingZoneBanner = true;
    game.bossesDefeated = (game.bossesDefeated || 0) + 1;
  }

  abort() {
    this.clearSprites();
    this.active = false;
    this.introT = 0;
  }

  clearSprites() {
    for (const p of this.parts) p.spr?.destroy();
    for (const s of this.shots) s.spr?.destroy();
    for (const a of this.adds) a.spr?.destroy();
    this.parts = [];
    this.shots = [];
    this.adds = [];
  }
}
