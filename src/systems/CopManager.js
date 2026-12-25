// ---------------------------------------------------------------------------
// CopManager.js  -  Spawns and runs the cop cars, your drops (oil, spikes)
// and the side drive-by gun.
//
//   * How many cops chase you depends on the chase gap (COPS.countAt).
//     New cops appear off screen behind you; when the gap grows they fall
//     back and are lost. Their top speed is below yours.
//   * Gap under COPS.boxGap: cops pull alongside on both sides. Boxed in from
//     both sides for COPS.bustTime seconds = BUSTED (`boxT` is the meter).
//   * Drops land behind you and only affect cops:
//        oil    -> cops spin out          spikes -> cops crash
//   * Gun: shoots the nearest cop alongside (limited ammo, short cooldown).
//     Gun kills score more than drop kills.
// ---------------------------------------------------------------------------
import Phaser from 'phaser';
import { COPS, CAR } from '../config.js';
import CopCar from '../objects/CopCar.js';
import { COP_ORDER, copVariant } from '../vehicles.js';
import { roadAngle } from '../world/RoadPath.js';
import { bus } from './bus.js';
import { clamp, rand, chance } from '../utils/math.js';

const DEG = 180 / Math.PI;

const KILL_TEXT = {
  gun: 'GUN KILL', spikes: 'SPIKED', oil: 'SPUN OUT', drift: 'DRIFT RAM', check: 'BRAKE CHECK',
  crash: 'COP CRASHED', jump: 'BOTCHED JUMP', crocs: 'TAKEN BY CROCS', roo: 'ROO STRIKE',
};
const KILL_COLOR = {
  gun: '#ffdd55', spikes: '#e0e0e0', oil: '#c08cff', drift: '#ffb02e', check: '#ffd27a',
  crash: '#ff9a5a', jump: '#ff9a5a', crocs: '#8fe07a', roo: '#ffb86b',
};

export default class CopManager {
  constructor(scene) {
    this.scene = scene;
    this.cops = [];
    this.drops = [];         // { type, x, d, life, sprite, r / w }
    this.spawnTimer = 0;
    this.gunCooldown = 0;
    this.boxT = 0;           // boxed-in meter (s)
    this.boxed = false;
    this.kills = 0;
    this.killScore = 0;
    this.tracers = [];
    this.forceJumpFail = false; // debug/test: make every cop botch the jump
    this.variantCursor = 0;
    this.spawnIndex = 0;
    this.g = scene.add.graphics().setDepth(30);
    this.noTargetT = 0;
  }

  // =========================================================================
  update(dt, game) {
    const p = game.player;
    this.gunCooldown = Math.max(0, this.gunCooldown - dt);
    this.noTargetT = Math.max(0, this.noTargetT - dt);
    if (!game.launchActive && !game.gameOver) this.spawnLogic(dt, game);

    for (const c of this.cops) {
      c.checkT = Math.max(0, (c.checkT || 0) - dt);
      c.pinchT = Math.max(0, (c.pinchT || 0) - dt);
      c.update(dt, game, this);
    }
    // lost them: fell far behind (top speed wins)
    for (const c of this.cops) {
      if (c.alive && c.d < p.d - COPS.despawnBehind) c.remove();
    }
    this.cops = this.cops.filter((c) => c.alive);

    this.updateDrops(dt, game);
    this.updatePlayerContact(dt, game);
    this.updatePinch(game);
    this.updateBox(dt, game);
    this.drawTracers(dt);
    // camera eases up when a cop (or a drop with cops near it) is close behind
    const near = this.cops.some((c) => c.alive && c.d > p.d - 480 && c.d < p.d + 120);
    game.camRig.chaseView = near ? 1 : 0;
  }

  wantedCount(gap) {
    let n = 0;
    for (const s of COPS.countAt) if (gap < s.gap) n = s.n;
    return Math.min(n, COPS.maxCount);
  }

  spawnLogic(dt, game) {
    this.spawnTimer -= dt;
    const active = this.cops.filter((c) => c.active);
    if (active.length >= this.wantedCount(game.pursuit.gap) || this.spawnTimer > 0) return;
    const used = new Set(active.map((c) => c.slot));
    const slot = [0, 1, 2].find((s) => !used.has(s));
    if (slot === undefined) return;
    this.spawn(game, slot);
  }

  spawn(game, slot, dBehind = COPS.spawnBehind) {
    const p = game.player;
    const x = p.x + (slot === 0 ? -70 : slot === 1 ? 70 : 0);
    const activeIds = new Set(this.cops.filter((c) => c.active).map((c) => c.variant?.id));
    let id = COP_ORDER.find((k) => !activeIds.has(k));
    if (!id) id = COP_ORDER[this.variantCursor++ % COP_ORDER.length];
    this.spawnIndex += 1;
    const cop = new CopCar(this.scene, {
      x, d: p.d - dBehind, slot,
      speed: Math.min(COPS.maxSpeed * (copVariant(id).speed || 1), Math.max(p.vel.f, 400)),
      variant: copVariant(id),
      smart: this.spawnIndex % 3 === 0,
    });
    this.cops.push(cop);
    this.spawnTimer = COPS.spawnCooldown;
    return cop;
  }

  // =========================================================================
  // Cops touching you: ram (small hit, shove) and always separate.
  updatePlayerContact(dt, game) {
    const p = game.player;
    if (p.dead || p.airborne) return;
    const pr = p.hitRect();
    for (const c of this.cops) {
      if (!c.active || c.airborne) continue;
      const r = c.rect();
      if (!(r.l < pr.r && r.r > pr.l && r.t < pr.b && r.b > pr.t)) continue;
      const ox = Math.min(pr.r, r.r) - Math.max(pr.l, r.l);
      const oy = Math.min(pr.b, r.b) - Math.max(pr.t, r.t);
      // Sliding into a cop is a ram: they spin, you do not slow down.
      if (p.drifting && Math.abs(p.slip) > 0.1) {
        if (ox < oy) {
          const side = c.x < p.x ? -1 : 1;
          c.x += side * (ox + 6);
        } else if (c.d < p.d) c.d -= oy + 4;
        else c.d += oy + 4;
        for (let i = 0; i < 8; i++) game.spark((c.x + p.x) / 2, (c.y + p.y) / 2);
        this.kill(c, 'drift', game);
        continue;
      }
      // Brake-check: a tailgater eats the hit. Your speed comes back on its own.
      if (p.braking && c.d + 8 < p.d) {
        c.d -= Math.max(oy, 6);
        c.vel.f = Math.min(c.vel.f, Math.max(180, p.vel.f * 0.88));
        if ((c.checkT || 0) <= 0) {
          c.checkT = 0.5;
          c.hp -= COPS.brakeCheckDamage;
          for (let i = 0; i < 6; i++) game.spark(c.x, c.y + 20);
          if (c.hp <= 0) this.kill(c, 'check', game);
          else bus.emit('popup', { text: 'BRAKE CHECK', color: '#ffd27a', size: 22 });
        }
        continue;
      }
      if (ox < oy) {
        const side = c.x < p.x ? -1 : 1;           // which side the cop is on
        c.x += side * ox * 0.6; p.x -= side * ox * 0.4;
        if (c.ramCooldown <= 0) {
          c.ramCooldown = 0.7;
          p.vel.x -= side * COPS.ramShove;
          c.vel.x = side * 80;
          if (p.takeHit({ damage: COPS.ramDamage, speedLoss: COPS.ramSpeedLoss, x: c.x, y: c.y, cop: true })) {
            for (let i = 0; i < 8; i++) game.spark((c.x + p.x) / 2, (c.y + p.y) / 2 + rand(-20, 20));
            bus.emit('popup', { text: 'RAMMED!', color: '#ff6a6a', size: 22 });
          }
        }
      } else if (c.d < p.d) {
        // cop nudging your rear bumper
        c.d -= oy; c.vel.f = Math.min(c.vel.f, p.vel.f * 0.95);
        if (c.ramCooldown <= 0) {
          c.ramCooldown = 0.9;
          p.takeHit({ damage: COPS.ramDamage * 0.75, speedLoss: 0, x: c.x, y: c.y, cop: true });
          p.vel.f += 40; // a rear shunt actually pushes you forward
        }
      } else {
        c.d += oy; // you rear-ended a cop: it moves out of the way
        c.vel.f = Math.max(c.vel.f, p.vel.f);
      }
    }
  }

  /** Cops that overshoot a brake and meet in front of you collide with each other. */
  updatePinch(game) {
    const p = game.player;
    if (!p.braking || p.dead) return;
    const live = this.cops.filter((c) => c.active && !c.airborne && (c.pinchT || 0) <= 0);
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i], b = live[j];
        if (Math.abs(a.d - p.d) > 170 || Math.abs(b.d - p.d) > 170) continue;
        const ra = a.rect(), rb = b.rect();
        if (!(ra.l < rb.r && ra.r > rb.l && ra.t < rb.b && ra.b > rb.t)) continue;
        a.pinchT = 0.45;
        b.pinchT = 0.45;
        const side = Math.sign(a.x - b.x) || 1;
        a.x += side * 16;
        b.x -= side * 16;
        a.vel.x += side * 220;
        b.vel.x -= side * 220;
        a.hp -= 1;
        b.hp -= 1;
        for (let n = 0; n < 8; n++) game.spark((a.x + b.x) / 2, (a.y + b.y) / 2);
        if (a.hp <= 0) this.kill(a, 'check', game);
        if (b.hp <= 0 && b.active) this.kill(b, 'check', game);
        else if (a.active || b.active) bus.emit('popup', { text: 'THEY COLLIDE', color: '#ffd27a', size: 22 });
      }
    }
  }

  /** Boxed in from both sides -> fill the BUSTED meter. */
  updateBox(dt, game) {
    const p = game.player;
    let left = false, right = false;
    if (!p.dead && !p.airborne && !game.gameOver) {
      for (const c of this.cops) {
        if (!c.active || c.airborne) continue;
        const dx = c.x - p.x, dd = c.d - p.d;
        if (Math.abs(dd) > COPS.boxForwardRange || Math.abs(dx) > COPS.boxSideRange) continue;
        if (dx < -20) left = true;
        if (dx > 20) right = true;
      }
    }
    this.boxed = left && right;
    if (this.boxed) this.boxT += dt;
    else this.boxT = Math.max(0, this.boxT - dt * COPS.boxDecay);
    if (this.boxT >= COPS.bustTime && !game.gameOver) game.onBusted();
  }

  // =========================================================================
  // Cop takes a shot at you
  copShoots(c, game) {
    const p = game.player;
    const hit = chance(COPS.shotHitChance);
    const tx = p.x + (hit ? rand(-10, 10) : rand(-60, 60)), ty = p.y + (hit ? rand(-25, 25) : rand(-90, 90));
    this.tracer(c.x, c.y - 8, tx, ty, 0xff5544);
    this.flash(c.x + Math.sign(p.x - c.x) * 22, c.y - 8, 0xffaa66);
    if (hit && p.takeHit({ damage: COPS.shotDamage, speedLoss: 0, x: c.x, y: c.y, cop: true, soft: true })) {
      for (let i = 0; i < 4; i++) game.spark(tx, ty);
    }
  }

  // =========================================================================
  // Taking a cop out
  kill(c, kind, game, river) {
    if (!c.active && kind !== 'crocs') return;
    if (c.state === 'croc' || c.state === 'gone') return;
    const wasActive = c.active || c.state === 'spin';
    if (kind === 'crocs') c.sinkInCrocs(game, river);
    else if (kind === 'oil' || kind === 'drift') c.spinOut();
    else c.wreck(game, kind);
    if (!wasActive || c.scored) return;
    c.scored = true;
    const pts = Math.round((COPS.score[kind] ?? 200) * (game.lapMult || 1));
    this.kills++;
    this.killScore += pts;
    game.bonusBank += pts;
    game.pursuit.gap = Math.min(game.pursuit.gap + COPS.killGapBonus, 100);
    this.spawnTimer = Math.max(this.spawnTimer, COPS.respawnAfterKill);
    // keep the popup on screen even if the cop is just below the bottom edge
    // keep the popup on screen and off the van: beside/behind it, never on top
    const p = game.player;
    const side = Math.sign(c.x - p.x) || 1;
    const px = Math.abs(c.d - p.d) < 120 ? p.x + side * 170 : c.x;
    this.worldPopup(px, Math.min(c.y - 50, p.y + 70), `${KILL_TEXT[kind]} +${pts}`, KILL_COLOR[kind], kind === 'gun' ? 34 : 28);
    bus.emit('copKill', { kind, pts });
  }

  worldPopup(x, y, text, color, size) {
    const t = this.scene.add.text(x, y, text, {
      fontFamily: 'Arial Black, Arial, sans-serif', fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#000', strokeThickness: 6,
    }).setOrigin(0.5).setDepth(40);
    this.scene.tweens.add({ targets: t, y: y - 110, scale: { from: 1.3, to: 1 }, duration: 1500, ease: 'Cubic.easeOut' });
    this.scene.tweens.add({ targets: t, alpha: 0, delay: 800, duration: 700, onComplete: () => t.destroy() });
  }

  // =========================================================================
  // YOUR GEAR
  dropOil(game) {
    const p = game.player;
    const d = p.d - COPS.dropBehind;
    const sprite = this.scene.add.image(p.x, -d, 'oil-slick').setDepth(3).setAngle(roadAngle(d) * DEG + rand(-20, 20)).setScale(0.3);
    this.scene.tweens.add({ targets: sprite, scale: 1, duration: 260, ease: 'Back.easeOut' });
    this.drops.push({ type: 'oil', x: p.x, d, r: COPS.oilRadius, life: COPS.oilLife, sprite });
    for (let i = 0; i < 8; i++) game.particles.emit({ x: p.x + rand(-20, 20), y: -d + rand(-10, 10), vx: rand(-80, 80), vy: rand(-40, 80), life: 0.5, s0: 0.4, s1: 0.9, a0: 0.9, a1: 0, tint: 0x1a1426 });
  }

  dropSpikes(game) {
    const p = game.player;
    const d = p.d - COPS.dropBehind;
    const sc = COPS.spikeWidth / 240;
    const sprite = this.scene.add.image(p.x, -d, 'spike-strip').setDepth(3).setAngle(roadAngle(d) * DEG).setScale(0.15, 1);
    this.scene.tweens.add({ targets: sprite, scaleX: sc, duration: 220, ease: 'Cubic.easeOut' });
    this.drops.push({ type: 'spikes', x: p.x, d, w: COPS.spikeWidth, life: COPS.spikeLife, sprite });
  }

  updateDrops(dt, game) {
    const p = game.player;

    for (const dr of this.drops) {
      dr.life -= dt;
      if (dr.life < 1 && dr.sprite) dr.sprite.setAlpha(clamp(dr.life, 0, 1));

      for (const c of this.cops) {
        if (!(c.active || c.state === 'spin') || c.airborne) continue;
        const dd = c.d - dr.d, dx = c.x - dr.x;
        if (dr.type === 'oil') {
          if (c.active && (dx * dx) / (dr.r * dr.r) + (dd * dd) / ((dr.r * 0.8) ** 2) < 1) this.kill(c, 'oil', game);
        } else if (dr.type === 'spikes') {
          const along = dx * Math.cos(roadAngle(dr.d)) + 0;
          if (Math.abs(dd) < 22 && Math.abs(along) < dr.w / 2 + 14) {
            if (c.state === 'spin') { c.wreck(game, 'spikes'); }
            else this.kill(c, 'spikes', game);
            for (let i = 0; i < 10; i++) game.spark(c.x + rand(-18, 18), c.y + rand(10, 36));
          }
        }
      }
    }
    const keep = [];
    for (const dr of this.drops) {
      if (dr.life > 0 && dr.d > p.d - 2200) { keep.push(dr); continue; }
      if (dr.sprite) dr.sprite.destroy();
    }
    this.drops = keep;
  }

  /** Drive-by gun: shoot the nearest cop alongside. Returns true if it fired. */
  fire(game, opts = {}) {
    const p = game.player;
    if (this.gunCooldown > 0 || p.dead) return false;
    let best = null, bs = Infinity;
    for (const c of this.cops) {
      if (!c.active) continue;
      const dd = c.d - p.d, dx = c.x - p.x;
      if (Math.abs(dd) > COPS.gunRangeD || Math.abs(dx) > COPS.gunRangeX || Math.abs(dx) < 18) continue;
      const s = Math.abs(dd) * 1.5 + Math.abs(dx);
      if (s < bs) { bs = s; best = c; }
    }
    if (!best) {
      if (!opts.quiet && this.noTargetT <= 0) { bus.emit('popup', { text: 'NO TARGET ALONGSIDE', color: '#d8d8d8', size: 18 }); this.noTargetT = 0.8; }
      return false;
    }
    this.gunCooldown = COPS.gunCooldown;
    const side = Math.sign(best.x - p.x) || 1;
    const mx = p.x + side * 28, my = p.y - 4;
    const hit = chance(COPS.gunHitChance);
    const tx = best.x + (hit ? rand(-8, 8) : rand(-40, 40)), ty = best.y + (hit ? rand(-20, 20) : rand(-60, 60));
    const ang = Math.atan2(ty - my, tx - mx) * (180 / Math.PI);
    this.tracer(mx, my, tx, ty, 0xffe066);
    this.muzzle(mx, my, ang);
    this.flash(mx + Math.cos(ang * Math.PI / 180) * 10, my + Math.sin(ang * Math.PI / 180) * 10, 0xfff1a8);
    game.camRig.kick(2);
    if (hit) {
      best.hp -= 1;
      best.flashT = 0.08;
      for (let i = 0; i < 5; i++) game.spark(tx, ty);
      if (best.hp <= 0) this.kill(best, 'gun', game);
    }
    return true;
  }

  tracer(x1, y1, x2, y2, color) { this.tracers.push({ x1, y1, x2, y2, color, life: 0.13 }); }

  muzzle(x, y, angle) {
    const star = this.scene.add.image(x, y, 'muzzle').setDepth(33).setBlendMode(Phaser.BlendModes.ADD).setAngle(angle).setScale(0.35);
    this.scene.tweens.add({ targets: star, alpha: 0, scale: 1.35, duration: 90, onComplete: () => star.destroy() });
    const gun = this.scene.add.image(x, y, 'side-gun').setDepth(22).setAngle(angle).setScale(0.7);
    this.scene.tweens.add({ targets: gun, alpha: 0, x: x - Math.cos(angle * Math.PI / 180) * 6, duration: 110, delay: 30, onComplete: () => gun.destroy() });
    const rad = angle * Math.PI / 180;
    for (let i = 0; i < 4; i++) {
      const spark = this.scene.add.image(x, y, 'spark').setDepth(32).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe07a).setScale(0.6);
      this.scene.tweens.add({
        targets: spark,
        x: x + Math.cos(rad) * rand(12, 36) + rand(-8, 8),
        y: y + Math.sin(rad) * rand(8, 28) + rand(-8, 8),
        alpha: 0, scale: 0.15, duration: 80, onComplete: () => spark.destroy(),
      });
    }
  }

  flash(x, y, color) {
    const img = this.scene.add.image(x, y, 'puff').setDepth(31).setBlendMode(Phaser.BlendModes.ADD).setTint(color).setScale(1.8);
    this.scene.tweens.add({ targets: img, alpha: 0, scale: 0.6, duration: 120, onComplete: () => img.destroy() });
  }

  drawTracers(dt) {
    const g = this.g;
    g.clear();
    for (const t of this.tracers) {
      t.life -= dt;
      g.lineStyle(5, t.color, 0.35).lineBetween(t.x1, t.y1, t.x2, t.y2);
      g.lineStyle(2, 0xffffff, 0.9).lineBetween(t.x1, t.y1, t.x2, t.y2);
    }
    this.tracers = this.tracers.filter((t) => t.life > 0);
  }

  get activeCount() { return this.cops.filter((c) => c.active).length; }
}
