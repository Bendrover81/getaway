// ---------------------------------------------------------------------------
// River.js  -  A Top End croc river crossing (the WATER is drawn by Road.js;
// this class owns the crocodiles and the "you fell in" moment).
//
// The bitumen crosses on a bridge (safe). The river only cuts the off-road
// dirt on both sides. Crocs lurk there: eyes/snouts surface now and then,
// and sometimes one snaps its jaws. If the player is in the water and not
// airborne, the crocs lunge and the run ends: TAKEN BY CROCS.
// ---------------------------------------------------------------------------
import { ROAD_HALF, RIVER, OUTBACK } from '../config.js';
import { centerX } from '../world/RoadPath.js';
import { rand } from '../utils/math.js';
import { simRand, simRandom } from '../sim/rng.js';

export default class River {
  constructor(scene, d) {
    this.scene = scene;
    this.d = d;
    this.animT = 0;          // seconds, advanced only while the world is simulating
    this.crocs = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < RIVER.crocCount; i++) {
        const off = side * (ROAD_HALF + 70 + i * 150 + simRand(-30, 30));
        const dd = d + simRand(-RIVER.waterWidth * 0.3, RIVER.waterWidth * 0.3);
        const img = scene.add.image(0, 0, 'croc').setDepth(6).setAlpha(0.15).setScale(0.55);
        this.crocs.push({
          img, side, off, dd,
          timer: rand(0.5, 3),
          visible: false,
          snapping: false,
          angle: side > 0 ? rand(-30, 30) : rand(150, 210),
        });
      }
    }
  }

  /** Is (x, d) inside the water on the dirt (i.e. off the bridge)? */
  contains(x, d) {
    if (Math.abs(d - this.d) > RIVER.waterWidth / 2) return false;
    return Math.abs(x - centerX(d)) > ROAD_HALF - 2;
  }

  update(dt, player) {
    this.animT += dt;
    for (const c of this.crocs) {
      c.timer -= dt;
      if (c.timer <= 0) {
        if (c.visible) {
          c.visible = false;
          c.snapping = false;
          c.timer = rand(1.2, 3.5);
          this.scene.tweens.add({ targets: c.img, alpha: 0, duration: 400 });
        } else {
          c.visible = true;
          c.snapping = simRandom() < 0.3;
          c.timer = rand(1.0, 2.2);
          c.img.setTexture(c.snapping ? 'croc-open' : 'croc');
          c.img.setScale(c.snapping ? 0.72 : 0.58);
          this.scene.tweens.add({ targets: c.img, alpha: 1, duration: 300 });
        }
      }
      const x = centerX(c.dd) + c.off;
      // Wall-clock time would jump the bob forward by the whole pause on resume.
      const wag = Math.sin(this.animT * 5.4 + c.off) * (c.visible ? 10 : 4);
      const jaw = c.snapping ? Math.sin(this.animT * 16) * 8 : Math.sin(this.animT * 3 + c.off) * 2;
      c.img.setPosition(x, -c.dd + Math.sin(this.animT * 2 + c.off) * 3);
      c.img.setAngle(c.angle + wag + jaw);
      c.img.setScale((c.snapping ? 0.72 : 0.58) * (1 + Math.sin(this.animT * 4 + c.off) * 0.04));
      // don't draw crocs that are far off-screen sideways
      c.img.setVisible(Math.abs(x - player.x) < 1600);
      if (!c.visible) c.img.setAlpha(0.22);
    }
  }

  /** Crocs surge toward a spot (the splash where the player fell in). */
  lunge(x, d) {
    for (const c of this.crocs) {
      const cx = centerX(c.dd) + c.off;
      if (Math.sign(cx - centerX(d)) !== Math.sign(x - centerX(d))) continue; // only crocs on that side
      c.visible = true;
      c.img.setTexture('croc-open').setScale(0.9).setAlpha(1);
      this.scene.tweens.add({
        targets: c.img, x: x + rand(-30, 30), y: -d + rand(-30, 30), duration: 450, ease: 'Quad.easeIn',
      });
    }
  }

  destroy() {
    for (const c of this.crocs) c.img.destroy();
  }
}
