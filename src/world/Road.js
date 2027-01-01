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

      // Coast sits under the dirt road and bitumen so those stay readable.
      const zoneId = zoneAt(dMid).id;
      if (zoneId === 'coastal') this.drawCoast(g, cB, cT, yT, yB, dMid, left, width, i, view);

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

      if (zoneId === 'snowy') this.drawSnowStage(g, cB, yT, yB, dMid, i);
    }
  }

  /**
   * Coastal Highway: sand along the right verge, ocean at the screen edge.
   * Drawn under the roads so the strip never covers traffic or the bitumen.
   */
  drawCoast(g, cB, cT, yT, yB, dMid, left, width, i, view) {
    const right = Math.max(left + width, (view?.cx || 0) + (view?.halfW || 640) + 40);
    const sandInner = ROAD_HALF + 48;
    const sandOuter = sandInner + 128;
    const quad = (a, b, color, alpha = 1) => {
      g.fillStyle(color, alpha);
      g.fillTriangle(cT + a, yT, cT + b, yT, cB + b, yB);
      g.fillTriangle(cT + a, yT, cB + b, yB, cB + a, yB);
    };
    const seaToEdge = (inner, color, alpha = 1) => {
      const xT = cT + inner;
      const xB = cB + inner;
      if (right <= Math.min(xT, xB) + 4) return;
      g.fillStyle(color, alpha);
      g.fillTriangle(xT, yT, right, yT, right, yB);
      g.fillTriangle(xT, yT, right, yB, xB, yB);
    };

    quad(sandInner, sandOuter, 0xe8d4a2, 1);
    quad(sandInner, sandInner + 28, 0xf2e2b6, 0.45);
    quad(sandOuter - 22, sandOuter, 0xd2ba84, 0.7);

    seaToEdge(sandOuter, 0x1b719c, 1);
    seaToEdge(sandOuter + 78, 0x14587e, 1);
    quad(sandOuter + 10, sandOuter + 62, 0x3d92b8, 0.38);

    const foam = 0.5 + 0.5 * Math.sin(dMid * 0.07);
    quad(sandOuter - 4, sandOuter + 5 + foam * 4, 0xf7fbff, 0.55 + 0.25 * foam);
    quad(sandOuter + 8 + foam * 6, sandOuter + 16 + foam * 8, 0xe8f6fc, 0.22 + 0.12 * foam);
    void i;
  }

  /** Snowbanks and open snow ground beside the Snowy highway. No mountain range. */
  drawSnowStage(g, cB, yT, yB, dMid, i) {
    const dirt = dirtOffset(dMid);
    const leftBank = Math.min(-ROAD_HALF - 36, dirt - DIRT_HALF - 36);
    const rightBank = Math.max(ROAD_HALF + 36, dirt + DIRT_HALF + 36);
    // Fill the verges and the far snowfield so the old mountain band stays covered.
    g.fillStyle(0xe8eef4, 0.88);
    g.fillRect(cB + leftBank - 520, yT, 500, yB - yT + 1);
    g.fillRect(cB + rightBank + 20, yT, 540, yB - yT + 1);
    // Continuous snowbanks, not posts.
    g.fillStyle(0xf4f7fb, 0.95);
    g.fillRect(cB + leftBank - 28, yT, 56, yB - yT + 1);
    g.fillRect(cB + rightBank - 28, yT, 56, yB - yT + 1);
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
