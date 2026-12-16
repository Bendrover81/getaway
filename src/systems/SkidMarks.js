// ---------------------------------------------------------------------------
// SkidMarks.js  -  Snake-shaped tyre marks in world space. Asphalt marks are
// black; dirt marks are a softer brown. Both fade out.
// ---------------------------------------------------------------------------
export default class SkidMarks {
  constructor(scene, count = 640) {
    this.items = [];
    for (let i = 0; i < count; i++) {
      const img = scene.add.image(0, 0, 'skid').setDepth(2).setVisible(false);
      this.items.push({ img, age: 0, life: 0, active: false, a: 0 });
    }
    this.cursor = 0;
    this.fadeTime = 6.5;
  }

  /**
   * Stamp one ribbon segment. angleDeg is the travel direction.
   * kind: 'asphalt' | 'dirt'
   */
  add(x, y, angleDeg, alpha = 0.7, scale = 1, kind = 'asphalt') {
    const p = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    p.active = true;
    p.age = 0;
    p.a = alpha;
    const tex = kind === 'dirt' ? 'skid-dirt' : 'skid';
    const len = kind === 'dirt' ? 1.55 : 1.85;
    p.img.setTexture(tex).setPosition(x, y).setAngle(angleDeg).setScale(scale * 0.9, scale * len).setAlpha(alpha).setVisible(true);
  }

  update(dt) {
    for (const p of this.items) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= this.fadeTime) {
        p.active = false;
        p.img.setVisible(false);
      } else {
        const u = p.age / this.fadeTime;
        p.img.setAlpha(p.a * (1 - u * u));
      }
    }
  }
}
