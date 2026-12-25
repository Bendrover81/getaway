// ---------------------------------------------------------------------------
// Lighting.js  -  Time of day for one lap = one day.
//
// The night veil sits UNDER the cars, traffic and hazards (those sprites
// keep their daytime brightness). It only shades the road and the dirt.
// Headlight cones and the cops' red/blue wash draw on the road, above the
// veil, so the lane ahead stays readable. The veil alpha is capped.
// ---------------------------------------------------------------------------
import { GAME_WIDTH, GAME_HEIGHT, NIGHT, ROAD_HALF } from '../config.js';
import { nightAmount, sunHeight, hourOfDay } from './Zones.js';
import { hash } from '../utils/math.js';
import { lowQuality } from '../systems/settings.js';

export default class Lighting {
  constructor(scene) {
    this.scene = scene;
    // Oversized so a speed zoom-out never shows a hard night-box edge.
    this.veil = scene.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH * 4, GAME_HEIGHT * 4, 0x071018, 0)
      .setScrollFactor(0).setDepth(3);
    this.g = scene.add.graphics().setDepth(4);
    this.stars = scene.add.graphics().setDepth(1);
    this.sky = scene.add.graphics().setScrollFactor(0).setDepth(3);
    this.night = 0;
    this.sun = 1;
  }

  update(game) {
    const d = game.player?.d || 0;
    this.night = nightAmount(d);
    this.sun = sunHeight(d);
    game.night = this.night;
    game.hour = hourOfDay(d);

    const warm = game.warm;
    if (warm) {
      const day = 1 - this.night;
      warm.setFillStyle(0xffb46a, 1);
      warm.setAlpha(0.1 * day + (this.sun < 0.35 && this.sun > 0 ? 0.06 : 0));
    }
    this.veil.setFillStyle(0x071018, 1);
    this.veil.setAlpha(this.night * NIGHT.veil);
  }

  draw(game, view) {
    const g = this.g;
    g.clear();
    const p = game.player;
    if (!p) return;
    const night = this.night;
    if (night > 0.28) {
      const nx = Math.sin(p.heading);
      const ny = -Math.cos(p.heading);
      const rx = Math.cos(p.heading);
      const ry = Math.sin(p.heading);
      const noseX = p.x + nx * 36;
      const noseY = p.y + ny * 36;
      const len = 380;
      const wide = 150;
      const a = NIGHT.headlight * (0.35 + 0.65 * night);
      g.fillStyle(0xfff3c4, a);
      const tipX = noseX + nx * len;
      const tipY = noseY + ny * len;
      g.fillTriangle(
        noseX - rx * 10, noseY - ry * 10,
        tipX - rx * wide, tipY - ry * wide,
        tipX + rx * 18, tipY + ry * 18,
      );
      g.fillTriangle(
        noseX + rx * 10, noseY + ry * 10,
        tipX + rx * wide, tipY + ry * wide,
        tipX - rx * 18, tipY - ry * 18,
      );
      this.copWash(g, game, night);
    }
    this.drawStars(view, night);
    this.drawSky(night);
  }

  /** A few stars in the side sky, off the road, so a clear night reads at a glance. */
  drawSky(night) {
    const g = this.sky;
    g.clear();
    if (night < 0.4 || lowQuality()) return;
    g.fillStyle(0xfff8e0, 0.9);
    for (let i = 0; i < 28; i++) {
      const side = i % 2 === 0 ? 0 : 1;
      const x = side ? 1040 + (hash(i * 2.2) * 200) : 20 + hash(i * 1.7) * 180;
      const y = 24 + hash(i * 4.1) * 430;
      const s = 1.6 + hash(i * 9) * 2.2;
      g.fillRect(x, y, s, s);
    }
  }

  copWash(g, game, night) {
    const cops = game.cops?.cops;
    if (!cops) return;
    for (const c of cops) {
      if (!c.alive || c.state === 'gone' || c.state === 'croc') continue;
      const fl = Math.floor((c.lightT || 0) / 0.12 + (c.slot || 0)) % 2;
      // Small washes on the asphalt beside the cop. Big ellipses flooded the road.
      const a = 0.14 + 0.1 * night;
      g.fillStyle(fl ? 0xff2a2a : 0x2a62ff, a);
      g.fillEllipse(c.x - 28, c.y, 70, 28);
      g.fillStyle(fl ? 0x2a62ff : 0xff2a2a, a);
      g.fillEllipse(c.x + 28, c.y, 70, 28);
    }
  }

  drawStars(view, night) {
    const g = this.stars;
    g.clear();
    if (night < 0.35 || lowQuality()) return;
    const dTop = -(view.cy - view.halfH);
    const dBot = -(view.cy + view.halfH);
    const step = 180;
    const a = (night - 0.35) * 0.7;
    g.fillStyle(0xfff6d8, Math.min(0.9, a + 0.25));
    for (let d = Math.floor(dBot / step) * step; d < dTop; d += step) {
      for (let k = 0; k < 3; k++) {
        const side = hash(d * 0.17 + k * 3.1) < 0.5 ? -1 : 1;
        const off = ROAD_HALF + 80 + hash(d * 1.7 + k) * 520;
        const x = view.cx + side * off;
        if (Math.abs(x - view.cx) > view.halfW + 20) continue;
        if (Math.abs(off) < ROAD_HALF + 36) continue;
        const s = 2.2 + hash(d + k * 9) * 2.4;
        g.fillRect(x, -d, s, s);
      }
    }
  }
}
