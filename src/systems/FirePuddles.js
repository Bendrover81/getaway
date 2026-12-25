// Burning molotov puddles. Slightly smaller than an oil slick, obvious on the
// bitumen, and they never park the van.
import { FIRE, PIPE } from '../config.js';
import { roadAngle } from '../world/RoadPath.js';

const DEG = 180 / Math.PI;

export default class FirePuddles {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.scorches = [];
  }

  spawn(x, d) {
    if (!Number.isFinite(x) || !Number.isFinite(d)) return;
    const sprite = this.scene.add.image(x, -d, 'fire-puddle').setDepth(3)
      .setAngle(roadAngle(d) * DEG)
      .setScale(0.92);
    const burst = this.scene.add.image(x, -d, 'fire-burst').setDepth(4).setScale(0.35).setAlpha(0.95);
    this.list.push({ x, d, r: FIRE.radius, life: FIRE.life, sprite, burst, burstT: FIRE.burst, tick: 0, flicker: 0 });
  }

  spawnScorch(x, d) {
    if (!Number.isFinite(x) || !Number.isFinite(d)) return;
    const sprite = this.scene.add.image(x, -d, 'scorch-mark').setDepth(2)
      .setAngle(roadAngle(d) * DEG)
      .setScale(1.05);
    this.scorches.push({ x, d, sprite, life: PIPE.scorchLife });
  }

  update(dt, game) {
    const p = game.player;
    const keep = [];
    for (const f of this.list) {
      f.life -= dt;
      f.tick = Math.max(0, f.tick - dt);
      f.flicker += dt;
      f.burstT = Math.max(0, (f.burstT || 0) - dt);
      const pulse = 0.82 + 0.18 * Math.sin(f.flicker * 18);
      if (f.sprite) {
        f.sprite.setPosition(f.x, -f.d);
        f.sprite.setScale(0.88 + 0.12 * pulse, 0.84 + 0.16 * Math.sin(f.flicker * 22));
        f.sprite.setAlpha(f.life < 0.7 ? Math.max(0, f.life / 0.7) : 0.92);
      }
      if (f.burst) {
        const u = 1 - (f.burstT || 0) / FIRE.burst;
        f.burst.setPosition(f.x, -f.d).setScale(0.35 + u * 1.1).setAlpha(Math.max(0, 0.95 - u));
        if (f.burstT <= 0) { f.burst.destroy(); f.burst = null; }
      }
      if (!p.dead && !p.airborne && f.tick <= 0) {
        const dx = (p.x - f.x) / f.r;
        const dd = (p.d - f.d) / (f.r * 0.78);
        if (dx * dx + dd * dd < 1) {
          p.takeHit({ damage: FIRE.damage, speedLoss: 0, x: f.x, y: -f.d, soft: true });
          f.tick = FIRE.tick;
        }
      }
      if (f.life > 0 && f.d > p.d - 1800) keep.push(f);
      else { f.sprite?.destroy(); f.burst?.destroy(); }
    }
    this.list = keep;
    const marks = [];
    for (const s of this.scorches) {
      s.life -= dt;
      s.sprite?.setPosition(s.x, -s.d).setAlpha(s.life < 1.2 ? Math.max(0, s.life / 1.2) : 0.88);
      if (s.life > 0 && s.d > p.d - 2200) marks.push(s);
      else s.sprite?.destroy();
    }
    this.scorches = marks;
  }

  clear() {
    for (const f of this.list) { f.sprite?.destroy(); f.burst?.destroy(); }
    for (const s of this.scorches) s.sprite?.destroy();
    this.list = [];
    this.scorches = [];
  }
}
