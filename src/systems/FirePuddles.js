// Burning molotov puddles. Slightly smaller than an oil slick, obvious on the
// bitumen, and they never park the van.
import { FIRE } from '../config.js';
import { roadAngle } from '../world/RoadPath.js';

const DEG = 180 / Math.PI;

export default class FirePuddles {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
  }

  spawn(x, d) {
    if (!Number.isFinite(x) || !Number.isFinite(d)) return;
    const sprite = this.scene.add.image(x, -d, 'fire-puddle').setDepth(3)
      .setAngle(roadAngle(d) * DEG)
      .setScale(1.05);
    this.list.push({ x, d, r: FIRE.radius, life: FIRE.life, sprite, tick: 0, flicker: 0 });
  }

  update(dt, game) {
    const p = game.player;
    const keep = [];
    for (const f of this.list) {
      f.life -= dt;
      f.tick = Math.max(0, f.tick - dt);
      f.flicker += dt;
      const pulse = 0.82 + 0.18 * Math.sin(f.flicker * 18);
      if (f.sprite) {
        f.sprite.setPosition(f.x, -f.d);
        f.sprite.setScale(1.0 + 0.1 * pulse);
        f.sprite.setAlpha(f.life < 0.7 ? Math.max(0, f.life / 0.7) : 0.92);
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
      else f.sprite?.destroy();
    }
    this.list = keep;
  }

  clear() {
    for (const f of this.list) f.sprite?.destroy();
    this.list = [];
  }
}
