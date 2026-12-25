// ---------------------------------------------------------------------------
// Scenery.js  -  Distant, non-solid outback backdrop BEYOND the drivable area:
// very sparse gum trees, scrub and rocks far out, only seen when you drive
// really far from the road or at maximum zoom-out. Everything you might hit
// on the dirt (trees, termite mounds, rocks, spinifex, windmills, signs) is a
// proper entity placed by the Spawner (see world/Spawner.js).
//
// Uses deterministic hashes so the same place always looks the same.
// ---------------------------------------------------------------------------
import Phaser from 'phaser';
import { ROAD_HALF, OUTBACK } from '../config.js';
import { centerX } from './RoadPath.js';
import { zoneAt } from './Zones.js';
import { hash } from '../utils/math.js';

const CELL = 160;
const PARALLAX = 0.05;

const TYPES = {
  gum: { tex: ['gum0', 'gum1'], depth: 40 },
  scrub: { tex: ['scrub0', 'scrub1'], depth: 39 },
  rock: { tex: ['redrock'], depth: 39 },
};

export default class Scenery {
  constructor(scene) {
    this.scene = scene;
    this.live = new Map();
  }

  itemsFor(cell, side) {
    const out = [];
    const s = cell * 2 + (side > 0 ? 1 : 0);
    const r1 = hash(s), r2 = hash(s + 0.5), r3 = hash(s + 0.25);
    const far = OUTBACK.hardLimit + 500;
    if (r1 < 0.55) out.push({ type: r2 < 0.5 ? 'gum' : 'scrub', offset: far + r3 * 900, r: r2 });
    if (r3 < 0.4) out.push({ type: 'rock', offset: far + 300 + r1 * 1200, r: r3 });
    return out;
  }

  update(view) {
    const dTop = -(view.cy - view.halfH) + 300;
    const dBot = -(view.cy + view.halfH) - 300;
    const c0 = Math.floor(dBot / CELL);
    const c1 = Math.ceil(dTop / CELL);

    for (let cell = c0; cell <= c1; cell++) {
      for (const side of [-1, 1]) {
        const items = this.itemsFor(cell, side);
        for (let n = 0; n < items.length; n++) {
          const key = `${cell}:${side}:${n}`;
          if (this.live.has(key)) continue;
          const it = items[n];
          const def = TYPES[it.type];
          const tex = def.tex[Math.floor(it.r * 100) % def.tex.length];
          const img = this.scene.add.image(0, 0, tex).setDepth(def.depth);
          img.setScale(0.8 + it.r * 0.7);
          img.setAngle(it.r * 360);
          const d = cell * CELL + hash(cell * 7 + side + n) * CELL;
          this.live.set(key, { img, side, offset: it.offset, d, cell });
        }
      }
    }

    for (const [key, o] of this.live) {
      if (o.cell < c0 - 1 || o.cell > c1 + 1) {
        o.img.destroy();
        this.live.delete(key);
        continue;
      }
      const baseX = centerX(o.d) + o.side * o.offset;
      o.img.setPosition(baseX + (baseX - view.cx) * PARALLAX, -o.d);
      o.img.setTint(zoneAt(o.d).id === 'snowy' ? 0xe7eef5 : (zoneAt(o.d).farTint || 0xffffff));
    }
  }
}
