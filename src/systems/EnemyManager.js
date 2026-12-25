// ---------------------------------------------------------------------------
// EnemyManager.js  -  Spawns themed zone enemies and their thrown hazards.
// Later laps add more bodies. Nothing here stops the van.
// ---------------------------------------------------------------------------
import { ENEMY, ROAD_HALF, DIRT_HALF, LAP } from '../config.js';
import { zoneAt, lapIndex, difficultyAt } from '../world/Zones.js';
import { centerX, dirtOffset, dirtCenterX } from '../world/RoadPath.js';
import Enemy from '../objects/Enemy.js';
import { lerp } from '../utils/math.js';
import { simChance as chance, simRand as rand, simRandInt as randInt } from '../sim/rng.js';
import { audio } from './Audio.js';
import { bus } from './bus.js';

const ZONE_KINDS = {
  red: [],
  topend: [],
  kimberley: [],
  pilbara: ['bikie'],
  nullarbor: ['raider'],
  coastal: ['nomad', 'dog'],
  snowy: ['rager'],
  queensland: [],
};

export default class EnemyManager {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.shots = [];
    this.nextD = ENEMY.firstD;
    this.emuCombo = 0;
    this.emuComboT = 0;
  }

  reset() {
    for (const e of this.list) e.destroy();
    for (const s of this.shots) s.sprite?.destroy();
    this.list = [];
    this.shots = [];
    this.nextD = ENEMY.firstD;
    this.emuCombo = 0;
  }

  skipTo(d) {
    this.nextD = Math.max(this.nextD, d + 400);
    this.list = this.list.filter((e) => {
      if (e.d < d - 200) { e.destroy(); return false; }
      return true;
    });
  }

  update(dt, game) {
    const p = game.player;
    if (game.launchActive || game.gameOver) return;
    if (game.fight?.active) {
      // Keep the boss lane readable: thin leftover packs, do not spawn more.
    } else {
      this.spawnAhead(p.d, game);
    }
    this.emuComboT -= dt;
    if (this.emuComboT <= 0) this.emuCombo = 0;

    for (const e of this.list) e.update(dt, game);
    this.list = this.list.filter((e) => {
      if (!e.alive) return false;
      if (e.d < p.d - 900 && !e.latched) { e.destroy(); return false; }
      return true;
    });

    this.updateShots(dt, game);
    this.hitDrops(game);
    this.contact(game);
  }

  spawnAhead(playerD, game) {
    const horizon = playerD + 2800;
    while (this.nextD < horizon) {
      const d = this.nextD;
      const diff = difficultyAt(d);
      const lap = lapIndex(d);
      this.nextD += lerp(ENEMY.spacingStart, ENEMY.spacingEnd, diff) * rand(0.75, 1.25) / (1 + lap * 0.12);
      const zone = zoneAt(d).id;
      const kinds = ZONE_KINDS[zone] || [];
      if (!kinds.length) continue;
      const kind = kinds[randInt(0, kinds.length - 1)];
      this.spawnPack(kind, d, lap);
    }
  }

  spawnPack(kind, d, lap) {
    const n = kind === 'emu' ? randInt(4, 7) + lap
      : kind === 'bikie' ? 3 + Math.min(2, lap)
      : kind === 'cattle' ? randInt(3, 5)
      : kind === 'dropbear' ? 1 + (lap > 0 ? 1 : 0)
      : 1 + (lap > 1 && chance(0.4) ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const onDirt = chance(0.35);
      const anchor = onDirt ? dirtCenterX(d) : centerX(d);
      let offset;
      if (kind === 'bikie') offset = (i - (n - 1) / 2) * 38;
      else if (kind === 'emu' || kind === 'cattle') offset = rand(-ROAD_HALF + 20, ROAD_HALF - 20);
      else offset = rand(-70, 70);
      const x = anchor + offset;
      const e = new Enemy(this.scene, {
        kind, x, d: d + i * rand(28, 70),
        road: onDirt ? 'dirt' : 'tarmac',
        offset, lap, form: i,
        speedF: undefined,
      });
      this.list.push(e);
    }
    if (kind === 'nomad') {
      const dog = new Enemy(this.scene, {
        kind: 'dog', x: centerX(d) + rand(-40, 40), d: d - 40, lap,
      });
      this.list.push(dog);
    }
  }

  throwFrom(enemy, game) {
    const tex = enemy.kind === 'bikie' ? (chance(0.34) ? 'hz-chain' : chance(0.5) ? 'hz-bottle' : 'hz-spanner')
      : enemy.kind === 'raider' ? 'hz-molotov'
      : enemy.kind === 'nomad' ? (chance(0.34) ? 'hz-chair' : chance(0.5) ? 'hz-esky' : 'hz-gnome')
      : null;
    if (!tex) return;
    const p = game.player;
    const sprite = this.scene.add.image(enemy.x, enemy.y, tex).setDepth(15);
    this.shots.push({
      sprite, x: enemy.x, d: enemy.d,
      vx: (p.x - enemy.x) * 0.8, vd: -80,
      life: 1.6, kind: enemy.kind, molotov: tex === 'hz-molotov',
    });
    audio.enemy(enemy.kind);
  }

  updateShots(dt, game) {
    const p = game.player;
    const keep = [];
    for (const s of this.shots) {
      s.life -= dt;
      s.x += s.vx * dt;
      s.d += s.vd * dt;
      s.sprite.setPosition(s.x, -s.d);
      const hit = Math.abs(s.x - p.x) < 28 && Math.abs(s.d - p.d) < 36 && !p.airborne && !p.dead;
      if (hit) {
        p.takeHit({ damage: 3, speedLoss: 0.03, x: s.x, y: -s.d, soft: true });
        if (s.molotov) game.fires?.spawn(s.x, s.d);
        s.sprite.destroy();
        continue;
      }
      if (s.life <= 0) {
        if (s.molotov) game.fires?.spawn(s.x, s.d);
        s.sprite.destroy();
        continue;
      }
      keep.push(s);
    }
    this.shots = keep;
  }

  hitDrops(game) {
    const drops = game.cops?.drops || [];
    for (const e of this.list) {
      if (!e.alive || e.latched) continue;
      for (const dr of drops) {
        const dx = e.x - dr.x, dd = e.d - dr.d;
        if (dr.type === 'oil' && (dx * dx) / (dr.r * dr.r) + (dd * dd) / ((dr.r * 0.8) ** 2) < 1) {
          e.spinOut(game, 'oil');
        } else if (dr.type === 'spikes' && Math.abs(dx) < (dr.w || 80) / 2 && Math.abs(dd) < 28) {
          e.hitByWeapon(game, 'spikes');
        }
      }
    }
  }

  contact(game) {
    const p = game.player;
    if (p.dead || p.airborne) return;
    const pr = p.hitRect();
    for (const e of this.list) {
      if (!e.alive) continue;
      const r = e.rect();
      if (r.l < pr.r && r.r > pr.l && r.t < pr.b && r.b > pr.t) e.onPlayerHit(p, game);
    }
  }

  fire(game) {
    const p = game.player;
    let best = null, bs = Infinity;
    for (const e of this.list) {
      if (!e.alive || e.latched) continue;
      const dd = e.d - p.d, dx = e.x - p.x;
      if (Math.abs(dd) > 240 || Math.abs(dx) > 420) continue;
      const s = Math.abs(dd) * 1.4 + Math.abs(dx);
      if (s < bs) { bs = s; best = e; }
    }
    if (!best) return false;
    best.hitByWeapon(game, 'gun');
    game.cops.tracer?.(p.x, p.y, best.x, best.y, 0xffe066);
    return true;
  }

  noteClear(kind, game) {
    if (kind === 'emu') {
      this.emuCombo += 1;
      this.emuComboT = 1.6;
      const pts = game.award(40 * this.emuCombo);
      game.bonusBank += pts;
      audio.enemy('emu');
      bus.emit('popup', { text: `EMU COMBO x${this.emuCombo}  +${pts}`, color: '#ffe08a', size: 22 });
      return;
    }
    audio.enemy(kind);
    const pts = game.award(kind === 'dog' ? 60 : 40);
    game.bonusBank += pts;
  }
}
