// ---------------------------------------------------------------------------
// Road.js  -  Draws the curving outback road (every frame) with one Graphics.
//
// The whole screen is dirt (red pindan in the Red Centre, darker and greener
// in the Top End). The bitumen is a band of lilac-grey asphalt in the middle
// with faded yellow edge lines, off-white lane dashes and a double off-white
// centre line. There is NO wall or fence.
//
// The road is cut into thin horizontal STRIPS (ROAD.stripLen px tall). Each
// strip is drawn as a few trapezoids (quads). Because each strip uses the road
// centre at its own distance, the edges follow the curve smoothly. Strips are
// anchored to the world (strip number i always covers the same distance), so
// the pattern scrolls with the road.
//
// In the Top End, RIVERS cross the dirt on both sides; the bitumen crosses
// them on a bridge. `this.rivers` is a list of river centre distances.
// ---------------------------------------------------------------------------
import { ROAD, ROAD_HALF, OFFROAD_HALF, DIRT_HALF, COLORS, FX, RIVER, TOPEND_COLORS } from '../config.js';
import { centerX, dirtCenterX, dirtOffset } from './RoadPath.js';
import { hash } from '../utils/math.js';
import { paletteAt, mixColor, zoneAt } from './Zones.js';

export default class Road {
  constructor(scene) {
    this.scene = scene;
    this.g = scene.add.graphics().setDepth(0);
    this.centers = [];
    this.dirtCenters = [];
    this.jumpClears = []; // {a, b} distances where posts and trees stay off the jump
    this.rivers = []; // distances of river centres (set by the Spawner)
  }

  /** Distance to the nearest river edge (negative = inside the water). */
  riverOffset(d) {
    let best = Infinity;
    for (const r of this.rivers) {
      const dist = Math.abs(d - r) - RIVER.waterWidth / 2;
      if (dist < best) best = dist;
    }
    return best;
  }

  inWater(d) {
    return this.riverOffset(d) < 0;
  }

  /**
   * @param {{cx:number, cy:number, halfW:number, halfH:number}} view  visible world rectangle
   * @param {number} speed01  0..1, how fast we're going (stretches dashes)
   */
  draw(view, speed01) {
    const g = this.g;
    const S = ROAD.stripLen;
    g.clear();

    const left = view.cx - view.halfW - 40;
    const width = view.halfW * 2 + 80;

    // Dirt behind everything (the whole outback is drivable).
    const palMid = paletteAt(-(view.cy));
    g.fillStyle(palMid.ground, 1);
    g.fillRect(left, view.cy - view.halfH - 40, width, view.halfH * 2 + 80);

    // Which strips are visible? world y = -distance, so top of screen = bigger d.
    const dTop = -(view.cy - view.halfH) + S * 2;
    const dBot = -(view.cy + view.halfH) - S * 2;
    const i0 = Math.floor(dBot / S);
    const i1 = Math.ceil(dTop / S);

    const c = this.centers;
    const dc = this.dirtCenters;
    c.length = 0;
    dc.length = 0;
    for (let i = i0; i <= i1 + 1; i++) {
      c.push(centerX(i * S));
      dc.push(dirtCenterX(i * S));
    }

    // Dashes get longer with speed (a cheap motion-blur effect).
    // shorter, denser dashes so the motion reads strongly; they stretch a little with speed
    const dashCell = FX.dashCell;
    const dashOn = FX.dashOn + (speed01 > 0.75 ? 1 : 0);
    const laneW = ROAD.laneWidth;

    for (let i = i0; i <= i1; i++) {
      const dB = i * S;
      const dMid = dB + S / 2;
      const cB = c[i - i0];
      const cT = c[i - i0 + 1];
      const dcB = dc[i - i0];
      const dcT = dc[i - i0 + 1];
      const yT = -(dB + S);
      const yB = -dB + 1;
      const pal = paletteAt(dMid);
      const wet = this.scene?.wet || 0;

      const band = (a, b, color, alpha = 1) => {
        g.fillStyle(color, alpha);
        g.fillTriangle(cT + a, yT, cT + b, yT, cB + b, yB);
        g.fillTriangle(cT + a, yT, cB + b, yB, cB + a, yB);
      };
      const dirtBand = (a, b, color, alpha = 1) => {
        g.fillStyle(color, alpha);
        g.fillTriangle(dcT + a, yT, dcT + b, yT, dcB + b, yB);
        g.fillTriangle(dcT + a, yT, dcB + b, yB, dcB + a, yB);
      };

      // Dirt tone variation (big blocks) so the dirt isn't one flat colour.
      if ((i >> 3) & 1) {
        g.fillStyle(pal.groundAlt, 0.55);
        g.fillRect(left, yT, width, S + 1);
      }

      // Zone ground detail: grass, pale sand, snow, or gorge rock. Faint.
      if (pal.detailAmt > 0.05 && pal.detail !== 'none') {
        for (let k = 0; k < 2; k++) {
          const r = hash(i * 2.9 + k * 5.1);
          if (r > 0.55) continue;
          const side = hash(i * 1.3 + k * 9.7) < 0.5 ? -1 : 1;
          const off = ROAD_HALF + 30 + hash(i * 6.1 + k) * 1000;
          const sx = cB + side * off;
          if (Math.abs(sx - view.cx) > view.halfW + 60) continue;
          const alpha = 0.4 * pal.detailAmt;
          if (pal.detail === 'snow') {
            g.fillStyle(pal.detailColor, alpha);
            g.fillRect(sx, (yT + yB) / 2, 3 + r * 4, 2 + r * 2);
          } else {
            g.fillStyle(pal.detailColor, pal.detail === 'rock' ? alpha * 0.8 : alpha);
            g.fillEllipse(sx, (yT + yB) / 2, 70 + r * 140, pal.detail === 'rock' ? 28 + r * 30 : 40 + r * 60);
          }
        }
      }

      // Near shoulder.
      const shoulderCol = ((i >> 2) & 1) ? pal.dirtA : pal.dirtB;
      band(-OFFROAD_HALF, -ROAD_HALF, shoulderCol, 0.5);
      band(ROAD_HALF, OFFROAD_HALF, shoulderCol, 0.5);

      // Deterministic dirt speckle (pebbles/clumps).
      for (let k = 0; k < 3; k++) {
        const r = hash(i * 7.3 + k * 1.7);
        const side = hash(i * 3.1 + k) < 0.5 ? -1 : 1;
        const off = ROAD_HALF + 14 + r * 1100;
        const sx = cB + side * off;
        if (Math.abs(sx - view.cx) > view.halfW + 20) continue;
        g.fillStyle(k === 1 ? pal.speckleA : pal.speckleB, 0.45);
        g.fillRect(sx, yB - 4 - r * 8, 3 + r * 5, 2 + r * 3);
      }

      // Packed dirt road. Under the river and the bitumen, so a crossing stays
      // drivable and croc water still covers the dirt road where they meet.
      const packed = mixColor(((i >> 3) & 1) ? 0x8d5a32 : 0x7a4e2a, pal.dirtB, 0.35);
      dirtBand(-DIRT_HALF, DIRT_HALF, packed);
      dirtBand(-DIRT_HALF, -DIRT_HALF + 5, 0xe6d2a2, 0.92);
      dirtBand(DIRT_HALF - 5, DIRT_HALF, 0xe6d2a2, 0.92);
      dirtBand(-8, -3, 0x4a301c, 0.5);
      dirtBand(3, 8, 0x4a301c, 0.5);

      // ---- RIVER: muddy water across the dirt on both sides of the road ----
      const waterHere = this.inWater(dMid);
      if (waterHere) {
        const waterCol = mixColor(TOPEND_COLORS.river, TOPEND_COLORS.riverDeep, ((i >> 1) & 1) ? 0.5 : 0);
        g.fillStyle(waterCol, 1);
        g.fillRect(left, yT, cT - ROAD_HALF - left, S + 1);                    // left of road
        g.fillRect(cT + ROAD_HALF, yT, left + width - (cT + ROAD_HALF), S + 1); // right of road
        // muddy streaks
        for (let k = 0; k < 3; k++) {
          const r = hash(i * 4.7 + k * 3.3);
          const side = k % 2 ? -1 : 1;
          const off = ROAD_HALF + 40 + r * 900;
          const sx = cB + side * off;
          if (Math.abs(sx - view.cx) > view.halfW + 20) continue;
          g.fillStyle(0x8a7a48, 0.28);
          g.fillEllipse(sx, (yT + yB) / 2, 60 + r * 80, 8);
        }
      } else {
        // muddy banks just before/after the water
        const ro = this.riverOffset(dMid);
        if (ro < 26) {
          g.fillStyle(TOPEND_COLORS.riverBank, 0.55);
          g.fillRect(left, yT, cT - ROAD_HALF - left, S + 1);
          g.fillRect(cT + ROAD_HALF, yT, left + width - (cT + ROAD_HALF), S + 1);
        }
      }

      // ---- BITUMEN (lilac-grey, shifted a little per zone) ----
      const asphalt = ((i >> 2) & 1) ? pal.asphaltA : pal.asphaltB;
      band(-ROAD_HALF, ROAD_HALF, wet > 0.2 ? mixColor(asphalt, 0x3e4654, wet * 0.28) : asphalt);
      if (wet > 0.35 && (i % 3) === 0) {
        band(-ROAD_HALF * 0.4, ROAD_HALF * 0.15, 0xd7e4ee, 0.08 * wet);
      }

      // Tyre-wear bands: two darker tracks per lane.
      for (let k = 0; k < ROAD.laneCount; k++) {
        const lc = -ROAD_HALF + (k + 0.5) * laneW;
        band(lc - 20, lc - 11, COLORS.tireWear, 0.22);
        band(lc + 11, lc + 20, COLORS.tireWear, 0.22);
      }

      // Aggregate speckle on the bitumen (deterministic).
      for (let k = 0; k < 4; k++) {
        const r1 = hash(i * 11.1 + k * 2.3), r2 = hash(i * 5.7 + k * 3.9);
        const off = (r1 - 0.5) * (ROAD_HALF * 2 - 24);
        g.fillStyle(r2 < 0.5 ? COLORS.speckleDark : COLORS.speckleLight, 0.35);
        g.fillRect(cB + off, yB - 3 - r2 * 9, 2 + r2 * 2, 2 + r1 * 2);
      }

      // Faded yellow edge lines.
      band(-ROAD_HALF + 5, -ROAD_HALF + 10, COLORS.edgeLine);
      band(ROAD_HALF - 10, ROAD_HALF - 5, COLORS.edgeLine);

      // Lane dividers: dashed off-white, double off-white in the middle.
      const dashPhase = ((i % dashCell) + dashCell) % dashCell;
      const dashVisible = dashPhase < dashOn;
      for (let k = 1; k < ROAD.laneCount; k++) {
        const x = -ROAD_HALF + k * laneW;
        if (k === ROAD.laneCount / 2) {
          band(x - 5, x - 2, COLORS.centerLine);
          band(x + 2, x + 5, COLORS.centerLine);
        } else if (dashVisible) {
          band(x - 2.5, x + 2.5, COLORS.laneDash);
        }
      }

      // ---- BRIDGE: full-width deck, no rails. Concrete only marks the lip. ----
      if (this.onBridge(dMid)) {
        band(-ROAD_HALF, -ROAD_HALF + 8, 0x9a9188, 0.85);
        band(ROAD_HALF - 8, ROAD_HALF, 0x9a9188, 0.85);
      }

      // Shallow flood sitting ON the roadway (the croc water off the edges is separate).
      if (waterHere) {
        const t = this.scene?.time?.now || 0;
        const wave = 0.5 + 0.5 * Math.sin(dMid * 0.09 + t * 0.004);
        const col = mixColor(0x6e8f55, 0xd7eeb4, 0.35 + 0.45 * wave);
        band(-ROAD_HALF + 2, ROAD_HALF - 2, col, 0.4 + 0.1 * wave);
        const rip = Math.sin(dMid * 0.16 + t * 0.006);
        g.fillStyle(0xf4ffe8, 0.16 + 0.16 * wave);
        g.fillEllipse(cB + rip * ROAD_HALF * 0.42, (yT + yB) / 2, 48 + wave * 36, 3.5);
        g.fillStyle(0xffffff, 0.14);
        g.fillEllipse(cB - rip * 36, yB - 3, 26, 2.5);
      }

      const zoneId = zoneAt(dMid).id;
      if (zoneId === 'coastal') this.drawCoast(g, cB, cT, yT, yB, dMid, left, width, i);
      if (zoneId === 'snowy') this.drawSnowStage(g, cB, yT, yB, dMid, i);
    }
  }

  /** Golden beach, rolling surf, deep ocean, and headlands on the sea side. */
  drawCoast(g, cB, cT, yT, yB, dMid, left, width, i) {
    const dirt = dirtOffset(dMid);
    // Keep the sea beside the highway, on the side the dirt road is not using.
    const side = dirt >= 0 ? -1 : 1;
    const seaInner = Math.max(ROAD_HALF + 28, side < 0 ? -(dirt - DIRT_HALF - 28) : dirt + DIRT_HALF + 28);
    const beach = 150;
    const beachX = side > 0 ? cT + seaInner : cT - seaInner - beach;
    g.fillStyle(0xe6d2a0, 1);
    g.fillRect(beachX, yT, beach, yB - yT + 1);
    const foam = 0.55 + 0.45 * Math.sin(dMid * 0.08 + i * 0.4);
    const foamX = side > 0 ? cB + seaInner + beach - 8 : cB - seaInner - beach + 8;
    g.fillStyle(0xf7fbff, 0.55 + 0.3 * foam);
    g.fillEllipse(foamX, (yT + yB) / 2, 36 + foam * 18, 7);
    g.fillStyle(0x1a5f8a, 1);
    if (side > 0) {
      g.fillRect(cT + seaInner + beach, yT, Math.max(40, left + width - (cT + seaInner + beach)), yB - yT + 1);
    } else {
      g.fillRect(left, yT, Math.max(40, (cT - seaInner - beach) - left), yB - yT + 1);
    }
    g.fillStyle(0x2478a8, 0.55);
    g.fillEllipse(side > 0 ? cB + seaInner + beach + 80 : cB - seaInner - beach - 80, (yT + yB) / 2, 90, 8);
    if ((i % 12) === 0) {
      const hx = side > 0 ? cB + seaInner + 30 : cB - seaInner - 30;
      g.fillStyle(0x5a4a3a, 1);
      g.fillTriangle(hx, yB, hx + side * 90, yT - 36, hx + side * 180, yB);
      g.fillStyle(0x8a7a62, 1);
      g.fillTriangle(hx + side * 40, yB, hx + side * 90, yT - 12, hx + side * 138, yB);
    }
  }

  /** Snowbanks on the verges and snow-dusted alpine rises beside the highway. */
  drawSnowStage(g, cB, yT, yB, dMid, i) {
    const dirt = dirtOffset(dMid);
    const leftBank = Math.min(-ROAD_HALF - 36, dirt - DIRT_HALF - 36);
    const rightBank = Math.max(ROAD_HALF + 36, dirt + DIRT_HALF + 36);
    g.fillStyle(0xe8eef4, 0.82);
    g.fillRect(cB + leftBank - 420, yT, 380, yB - yT + 1);
    g.fillRect(cB + rightBank + 40, yT, 420, yB - yT + 1);
    // Continuous snowbanks, not posts.
    g.fillStyle(0xf4f7fb, 0.95);
    g.fillRect(cB + leftBank - 28, yT, 56, yB - yT + 1);
    g.fillRect(cB + rightBank - 28, yT, 56, yB - yT + 1);
    // Peaks only every so often, so the range reads as mountains rather than stairs.
    if ((i % 14) === 0) {
      const rise = 170 + hash(i * 1.7) * 70;
      const leftMtn = leftBank - 230;
      const rightMtn = rightBank + 230;
      g.fillStyle(0x6f7882, 0.96);
      g.fillTriangle(cB + leftMtn - 150, yB + 40, cB + leftMtn, yT - rise, cB + leftMtn + 150, yB + 40);
      g.fillTriangle(cB + rightMtn - 150, yB + 40, cB + rightMtn, yT - rise * 0.9, cB + rightMtn + 150, yB + 40);
      g.fillStyle(0xf7fbff, 0.94);
      g.fillTriangle(cB + leftMtn - 46, yB - 10, cB + leftMtn, yT - rise * 0.72, cB + leftMtn + 44, yB - 10);
      g.fillTriangle(cB + rightMtn - 44, yB - 10, cB + rightMtn, yT - rise * 0.64, cB + rightMtn + 46, yB - 10);
    }
    if ((i % 7) === 0) {
      g.fillStyle(0xdfe7c8, 1);
      g.fillRect(cB + rightBank + 48, yB - 22, 5, 22);
      g.fillStyle(0x6a8a58, 1);
      g.fillEllipse(cB + rightBank + 50, yB - 26, 18, 14);
    }
    void dMid;
  }

  /** Is distance d on the bridge deck (water plus a little each side)? */
  onBridge(d) {
    for (const r of this.rivers) {
      if (Math.abs(d - r) < RIVER.waterWidth / 2 + RIVER.bridgeExtend) return true;
    }
    return false;
  }

  /** True when a jump's approach or landing covers this distance. */
  inJumpClear(d) {
    for (const z of this.jumpClears) {
      if (d >= z.a && d <= z.b) return true;
    }
    return false;
  }
}
