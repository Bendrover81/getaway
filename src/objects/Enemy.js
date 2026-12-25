// ---------------------------------------------------------------------------
// Enemy.js  -  Zone enemies. Hits scrape; they never park the van.
// Drift-ram and pinning counters spin them out with no slowdown.
// Emu clips never slow the player. Drop bears latch and shake off on a drift.
// ---------------------------------------------------------------------------
import Entity, { GROUPS } from './Entity.js';
import { ENEMY } from '../config.js';
import { centerX, dirtCenterX, roadAngle } from '../world/RoadPath.js';
import { clamp } from '../utils/math.js';
import { simRand as rand } from '../sim/rng.js';
import { audio } from '../systems/Audio.js';
import { bus } from '../systems/bus.js';

const DEG = 180 / Math.PI;

export const ENEMY_KINDS = {
  bikie:    { tex: 'en-bikie',    hitW: 28, hitH: 52, hp: 2, speed: 420, score: 280 },
  raider:   { tex: 'en-raider',   hitW: 32, hitH: 54, hp: 2, speed: 380, score: 300 },
  nomad:    { tex: 'en-nomad',    hitW: 40, hitH: 58, hp: 3, speed: 260, score: 260 },
  rager:    { tex: 'en-rager',    hitW: 36, hitH: 62, hp: 3, speed: 520, score: 340 },
  emu:      { tex: 'en-emu',      hitW: 22, hitH: 36, hp: 1, speed: 180, score: 80 },
  dropbear: { tex: 'en-dropbear', hitW: 28, hitH: 28, hp: 1, speed: 0,   score: 160 },
  cattle:   { tex: 'en-cattle',   hitW: 30, hitH: 18, hp: 1, speed: 90,  score: 40 },
  dog:      { tex: 'en-dog',      hitW: 20, hitH: 16, hp: 1, speed: 140, score: 60 },
};

export default class Enemy extends Entity {
  constructor(scene, o) {
    const kind = o.kind;
    const def = ENEMY_KINDS[kind];
    super(scene, {
      group: GROUPS.SOLID, x: o.x, d: o.d, tex: def.tex,
      hitW: def.hitW, hitH: def.hitH, depth: 13,
    });
    this.kind = kind;
    this.def = def;
    this.solid = kind !== 'emu' && kind !== 'cattle' && kind !== 'dog';
    this.hp = def.hp + (o.lap || 0);
    this.speedF = o.speedF ?? def.speed;
    this.road = o.road === 'dirt' ? 'dirt' : 'tarmac';
    this.offset = o.offset ?? 0;
    this.laneDir = o.laneDir || 0;
    this.state = 'run';
    this.spinT = 0;
    this.throwT = rand(0.6, 1.8);
    this.latched = false;
    this.combo = 0;
    this.form = o.form || 0;
    this.sprite.setAngle(roadAngle(this.d) * DEG);
  }

  update(dt, game) {
    if (!this.alive) return;
    if (this.state === 'spin') {
      this.spinT -= dt;
      this.d += this.speedF * 0.35 * dt;
      this.sprite.angle += 420 * dt;
      this.syncSprite();
      if (this.spinT <= 0) this.wreck(game, 'spin');
      return;
    }
    if (this.latched) {
      const p = game.player;
      const wobbleT = game.player?.time ?? game.runTime ?? 0;
      this.x = p.x + Math.sin(wobbleT * 12.5) * 8;
      this.d = p.d + 10;
      this.syncSprite();
      this.sprite.setDepth(22);
      if (p.drifting && Math.abs(p.slip) > 0.12) this.shakeOff(game);
      return;
    }
    const p = game.player;
    this.d += this.speedF * dt;
    if (this.kind === 'emu' || this.kind === 'cattle') {
      this.offset += Math.sin(this.d * 0.02 + this.form) * 40 * dt;
    } else if (this.kind === 'rager') {
      const want = clamp(p.x - this.anchor(), -90, 90);
      this.offset += (want - this.offset) * 1.6 * dt;
    } else if (this.kind === 'bikie') {
      this.offset += Math.sin(this.d * 0.01 + this.form) * 18 * dt;
    }
    this.x = this.anchor() + this.offset;
    this.sprite.setAngle(roadAngle(this.d) * DEG);
    this.syncSprite();

    this.throwT -= dt;
    if (this.throwT <= 0 && Math.abs(this.d - p.d) < 520) {
      this.throwT = rand(1.1, 2.2);
      game.enemies?.throwFrom(this, game);
    }
    if (this.kind === 'dropbear' && !this.latched && Math.abs(this.d - p.d) < 36 && Math.abs(this.x - p.x) < 28) {
      this.latch(game);
    }
  }

  anchor() {
    return this.road === 'dirt' ? dirtCenterX(this.d) : centerX(this.d);
  }

  latch(game) {
    this.latched = true;
    this.solid = false;
    audio.enemy('dropbear');
    bus.emit('popup', { text: 'DROP BEAR!  DRIFT TO SHAKE', color: '#ffb86b', size: 22 });
  }

  shakeOff(game) {
    this.latched = false;
    this.alive = false;
    this.sprite.destroy();
    const pts = game.award(this.def.score);
    game.bonusBank += pts;
    audio.enemy('dropbear');
    bus.emit('popup', { text: `SHAKEN OFF  +${pts}`, color: '#7cf29a', size: 22 });
  }

  hitByWeapon(game, kind) {
    if (!this.alive || this.state === 'spin') return;
    this.hp -= kind === 'gun' ? 1 : 2;
    audio.enemy(this.kind);
    if (this.hp <= 0) this.wreck(game, kind);
  }

  spinOut(game, kind) {
    if (!this.alive || this.state === 'spin') return;
    this.state = 'spin';
    this.spinT = 0.9;
    this.solid = false;
    audio.enemy(this.kind);
    const pts = game.award(this.def.score);
    game.bonusBank += pts;
    bus.emit('popup', { text: `${kind === 'drift' ? 'DRIFT RAM' : 'PINNED'}  +${pts}`, color: '#ffb02e', size: 22 });
  }

  wreck(game, kind) {
    if (!this.alive) return;
    this.alive = false;
    this.sprite.destroy();
    const pts = game.award(this.def.score);
    game.bonusBank += pts;
    audio.enemy(this.kind);
    bus.emit('popup', { text: `+${pts}`, color: '#ffd84a', size: 20 });
  }

  onPlayerHit(player, game) {
    if (!this.alive || this.latched) return;
    if (this.kind === 'emu' || this.kind === 'cattle' || this.kind === 'dog') {
      this.alive = false;
      this.sprite.destroy();
      game.enemies?.noteClear(this.kind, game);
      return;
    }
    if (this.kind === 'dropbear') {
      this.latch(game);
      return;
    }
    const pinning = Math.abs(player.x - this.x) < 46 && Math.abs(player.d - this.d) < 70;
    if ((player.drifting && Math.abs(player.slip) > 0.1) || (pinning && player.vel.f > this.speedF + 40)) {
      this.spinOut(game, player.drifting ? 'drift' : 'pin');
      return;
    }
    player.takeHit({
      damage: ENEMY.scrapeDamage, speedLoss: ENEMY.scrapeSpeedLoss,
      x: this.x, y: this.y, soft: true,
    });
    audio.enemy(this.kind);
    const dir = player.x <= this.x ? -1 : 1;
    player.x += dir * 10;
  }

  destroy() {
    this.alive = false;
    if (this.sprite) this.sprite.destroy();
  }
}
