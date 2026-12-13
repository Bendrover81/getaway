// ---------------------------------------------------------------------------
// SkidMarks.js  -  Tyre marks stamped on the asphalt. They live in WORLD
// coordinates so they naturally scroll past with the road, and slowly fade.
// ---------------------------------------------------------------------------
export default class SkidMarks {
  constructor(scene, count = 420) {
    this.items = [];
    for (let i = 0; i < count; i++) {
      const img = scene.add.image(0, 0, 'skid').setDepth(2).setVisible(false);
      this.items.push({ img, age: 0, life: 0, active: false, a: 0 });
    }
    this.cursor = 0;
    this.fadeTime = 7;
  }

  /** Stamp one mark. alpha 0..1 = how dark. angle in degrees. */
  add(x, y, angleDeg, alpha = 0.6, scale = 1) {
    const p = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length; // oldest gets recycled
    p.active = true; p.age = 0; p.a = alpha;
    p.img.setPosition(x, y).setAngle(angleDeg).setScale(scale).setAlpha(alpha).setVisible(true);
  }

  update(dt) {
    for (const p of this.items) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= this.fadeTime) {
        p.active = false;
        p.img.setVisible(false);
      } else {
        p.img.setAlpha(p.a * (1 - p.age / this.fadeTime));
      }
    }
  }
}
