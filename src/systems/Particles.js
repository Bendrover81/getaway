// ---------------------------------------------------------------------------
// Particles.js  -  A small pool of reusable particle sprites (smoke, dust,
// sparks, flames). We make them once and recycle them so the game never
// allocates objects in the middle of a frame.
//
//   particles.emit({ x, y, vx, vy, life, s0, s1, a0, a1, tint, add })
//     s0->s1  scale over life,  a0->a1  alpha over life,  add = glowing
// ---------------------------------------------------------------------------
import Phaser from 'phaser';

export default class Particles {
  constructor(scene, count = 420) {
    this.items = [];
    for (let i = 0; i < count; i++) {
      const img = scene.add.image(0, 0, 'puff').setDepth(30).setVisible(false);
      this.items.push({ img, active: false, life: 0, max: 1, vx: 0, vy: 0, s0: 1, s1: 1, a0: 1, a1: 0, drag: 0, rot: 0 });
    }
    this.cursor = 0;
  }

  emit(o) {
    // find a free particle (start looking after the last one we used)
    for (let n = 0; n < this.items.length; n++) {
      const p = this.items[(this.cursor + n) % this.items.length];
      if (p.active) continue;
      this.cursor = (this.cursor + n + 1) % this.items.length;
      p.active = true;
      p.life = p.max = o.life ?? 0.6;
      p.vx = o.vx ?? 0; p.vy = o.vy ?? 0;
      p.s0 = o.s0 ?? 1; p.s1 = o.s1 ?? 1;
      p.a0 = o.a0 ?? 0.6; p.a1 = o.a1 ?? 0;
      p.drag = o.drag ?? 2;
      p.rot = o.rot ?? 0;
      p.img.setTexture(o.tex ?? 'puff');
      p.img.setPosition(o.x, o.y).setScale(p.s0).setAlpha(p.a0).setVisible(true);
      p.img.setTint(o.tint ?? 0xffffff);
      p.img.setBlendMode(o.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
      p.img.setDepth(o.depth ?? 30);
      p.img.setAngle(Math.random() * 360);
      return p;
    }
    return null;
  }

  update(dt) {
    for (const p of this.items) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.img.setVisible(false);
        continue;
      }
      const t = 1 - p.life / p.max; // 0 -> 1 over the particle's life
      const k = Math.exp(-p.drag * dt);
      p.vx *= k; p.vy *= k;
      p.img.x += p.vx * dt;
      p.img.y += p.vy * dt;
      p.img.setScale(p.s0 + (p.s1 - p.s0) * t);
      p.img.setAlpha(p.a0 + (p.a1 - p.a0) * t);
      p.img.angle += p.rot * dt;
    }
  }
}
