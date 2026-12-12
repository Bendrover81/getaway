// ---------------------------------------------------------------------------
// Spawner.js  -  Decides what appears on the road ahead.
//
// Every so often it drops a "pattern" (cone line, barrels, traffic, a broken
// car, off-road rocks, a ramp...) a long way ahead of the car, and now and then
// a police ROADBLOCK with a gap to thread through (sometimes with a ramp in
// front so you can jump over it). Everything gets harder with difficulty(d).
//
// All objects are added to the EntityManager, so later systems (cops, oil,
// spikes) can live in the same world and use the same collision groups.
// ---------------------------------------------------------------------------
import { ROAD, ROAD_HALF, OFFROAD_HALF, SPAWN, OBSTACLES, CAR, laneCenter, ROO, ROO_SIGN, ROADTRAIN, RIVER, ZONES, OUTBACK, POTHOLE, PICKUP } from '../config.js';
import { topEndMix, topEndSegments } from './Zones.js';
import Kangaroo from '../objects/Kangaroo.js';
import { centerX, roadSlope } from './RoadPath.js';
import { difficulty } from './RoadPath.js';
import { lerp, rand, randInt, pick, chance, clamp } from '../utils/math.js';

const clampOff = (off) => clamp(off, -(ROAD_HALF - 24), ROAD_HALF - 24);
import Obstacle from '../objects/Obstacle.js';
import Ramp from '../objects/Ramp.js';
import Pothole from '../objects/Pothole.js';
import Pickup, { PICKUP_TYPES } from '../objects/Pickup.js';
import RoughPatch from '../objects/RoughPatch.js';

const CIV_COLORS = [0x3b82f6, 0xf5c542, 0x4ade80, 0xa78bfa, 0xf97316, 0x94a3b8, 0xffffff];

export default class Spawner {
  constructor(scene, entities) {
    this.scene = scene;
    this.entities = entities;
    this.nextD = SPAWN.firstD;
    this.nextRoadblockD = SPAWN.firstRoadblockD;
    this.roadblocks = []; // { id, d, gapX, gapW, spawned }
    this.rbCounter = 1;
    this.rooSigns = [];        // distances of kangaroo warning signs (visual markers)
    this.rooCrossings = [];    // { signD, crossD }
    this.nextRooD = ROO.firstD;
    this.rooBoost = 0;         // crossings that come sooner after a sign
    this.rivers = [];          // [{ d, ramps:[...] }]
    this.spawnedRivers = new Set();
    this.nextRiverCheck = 0;
    this.riverCursor = 0;
  }

  /** Call every frame with the player's distance. */
  update(playerD) {
    const horizon = playerD + SPAWN.ahead;
    this.playerD = playerD;

    this.spawnRivers(horizon); // first, so roadblocks / patterns can avoid rivers

    // Roadblocks first (they reserve the road around them)
    while (this.nextRoadblockD < horizon) {
      if (this.plannedRiverNear(this.nextRoadblockD, 1200)) { this.nextRoadblockD += 400; continue; }
      this.spawnRoadblock(this.nextRoadblockD);
      const diff = difficulty(this.nextRoadblockD);
      this.nextRoadblockD += lerp(SPAWN.roadblockIntervalStart, SPAWN.roadblockIntervalEnd, diff) * rand(0.9, 1.2);
    }

    while (this.nextD < horizon) {
      // keep clear of the roadblock "reserved zone" (a ramp lead-in and clutter-free run-out)
      const rb = this.nextRoadblockD;
      const nearRb = this.roadblocks.some((r) => this.nextD > r.d - 700 && this.nextD < r.d + 500);
      if (nearRb || (this.nextD > rb - 700 && this.nextD < rb + 500)) {
        this.nextD += 150;
        continue;
      }
      // keep clear of rivers (water + banks + ramps) ... except the ramps we place ourselves
      // (a road train is ~500 px long and extends BEHIND its spawn point)
      if (this.plannedRiverNear(this.nextD, 1300)) {
        this.nextD += 150;
        continue;
      }
      this.spawnPattern(this.nextD);
      const diff = difficulty(this.nextD);
      this.nextD += lerp(SPAWN.spacingStart, SPAWN.spacingEnd, diff) * rand(0.8, 1.4);
    }

    this.spawnRoos(horizon);
    this.spawnDirtScenery(horizon);
    this.spawnPotholes(horizon);
    this.spawnPickups(horizon);

    this.roadblocks = this.roadblocks.filter((r) => r.d > playerD - 600);
    this.rivers = this.rivers.filter((r) => {
      if (r.d > playerD - 900) return true;
      this.spawnedRivers.delete(Math.round(r.d));
      return false;
    });
  }

  /** Jump the spawn cursor forward (used by debug tools). */
  skipTo(d) {
    this.nextD = Math.max(this.nextD, d);
  }

  /** The next roadblock still ahead of the car (for the HUD warning). */
  nextRoadblockAhead(playerD) {
    let best = null;
    for (const r of this.roadblocks) {
      if (r.d > playerD - 40 && (!best || r.d < best.d)) best = r;
    }
    return best;
  }

  // ---- helpers ---------------------------------------------------------------
  /** world x for a sideways offset at distance d */
  at(offset, d) { return centerX(d) + offset; }

  obstacle(key, offset, d, extra = {}) {
    return this.entities.add(new Obstacle(this.scene, key, { x: this.at(offset, d), d, ...extra }));
  }

  ramp(offset, d, opts = {}) {
    return this.entities.add(new Ramp(this.scene, { x: this.at(offset, d), d, ...opts }));
  }

  randLaneOffset() {
    return laneCenter(randInt(0, ROAD.laneCount - 1)) + rand(-12, 12);
  }

  shoulderOffset(side) {
    const mid = (ROAD_HALF + OFFROAD_HALF) / 2;
    return side * (mid + rand(-45, 45));
  }

  // ---- patterns ----------------------------------------------------------------
  spawnPattern(d) {
    const diff = difficulty(d);
    const w = {
      cones: 20,
      barrels: 14 + diff * 6,
      traffic: 22 + diff * 14,
      broken: 8 + diff * 4,
      offroad: 14,
      rampCluster: 9,
      ramp: 7,
    };
    // some traffic patterns become a ROAD TRAIN
    
    let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0);
    for (const [name, weight] of Object.entries(w)) {
      r -= weight;
      if (r <= 0) return this['p_' + name](d, diff);
    }
  }

  p_cones(d) {
    // a diagonal line of cones funnelling across the lanes
    const n = randInt(4, 7);
    const start = this.randLaneOffset();
    const dir = chance(0.5) ? 1 : -1;
    for (let k = 0; k < n; k++) this.obstacle('cone', start + dir * k * 32, d + k * 42);
  }

  p_barrels(d, diff) {
    const n = randInt(1, 2 + Math.round(diff * 2));
    const used = new Set();
    for (let k = 0; k < n; k++) {
      let lane = randInt(0, ROAD.laneCount - 1);
      while (used.has(lane)) lane = randInt(0, ROAD.laneCount - 1);
      used.add(lane);
      this.obstacle('barrel', laneCenter(lane) + rand(-10, 10), d + rand(-60, 60));
    }
  }

  p_traffic(d, diff) {
    if (chance(ROADTRAIN.patternChance)) return this.p_roadtrain(d, diff);
    const n = 1 + (diff > 0.25 && chance(0.55) ? 1 : 0) + (diff > 0.6 && chance(0.5) ? 1 : 0);
    const used = new Set();
    for (let k = 0; k < Math.min(n, SPAWN.trafficMax); k++) {
      let lane = randInt(0, ROAD.laneCount - 1);
      while (used.has(lane)) lane = randInt(0, ROAD.laneCount - 1);
      used.add(lane);
      const def = OBSTACLES.civ;
      this.obstacle('civ', laneCenter(lane), d + rand(-150, 150), {
        tint: pick(CIV_COLORS),
        speedF: rand(def.speedMin, def.speedMax) * (1 + diff * 0.25),
      });
    }
  }

  p_broken(d) {
    const lane = randInt(0, ROAD.laneCount - 1);
    const off = laneCenter(lane);
    this.obstacle('broken', off, d, { tint: 0x7a5a3a, angle: rand(-8, 8) });
    // warning cones behind it
    this.obstacle('cone', off - 18, d - 130);
    this.obstacle('cone', off + 18, d - 170);
    this.obstacle('cone', off, d - 215);
  }

  p_offroad(d) {
    const side = chance(0.5) ? -1 : 1;
    const n = randInt(2, 4);
    for (let k = 0; k < n; k++) {
      const off = this.shoulderOffset(side);
      const dd = d + rand(-120, 160);
      const t = Math.random();
      if (t < 0.34) this.entities.add(new RoughPatch(this.scene, { x: this.at(off, dd), d: dd }));
      else if (t < 0.67) this.obstacle('rock', off, dd, { angle: rand(0, 360) });
      else this.obstacle('bush', off, dd);
    }
  }

  p_ramp(d) {
    // Mostly on the off-road shoulders, sometimes on the tarmac.
    const off = chance(0.7) ? this.shoulderOffset(chance(0.5) ? -1 : 1) : this.randLaneOffset();
    this.ramp(off, d);
  }

  /** A ramp followed by an obstacle cluster right in its path (jump over it!). */
  p_rampCluster(d) {
    const off = chance(0.55) ? this.shoulderOffset(chance(0.5) ? -1 : 1) : this.randLaneOffset();
    this.ramp(off, d);
    const cd = d + 340;
    if (chance(0.5)) {
      this.obstacle('broken', off, cd, { tint: 0x5a6b7a });
    } else {
      for (let k = -1; k <= 1; k++) this.obstacle('barrel', off + k * 34, cd + Math.abs(k) * 20);
    }
    this.obstacle('barrier', off + (off > 0 ? -90 : 90), cd);
  }

  // ---- police roadblock --------------------------------------------------------
  spawnRoadblock(d) {
    const diff = difficulty(d);
    const gapW = lerp(SPAWN.gapStart, SPAWN.gapEnd, diff) * CAR.width;
    const id = this.rbCounter++;
    const limit = OFFROAD_HALF - 8;

    // Where is the gap? Mostly on the tarmac, sometimes out on the dirt.
    const onDirt = chance(0.18);
    let gapX;
    if (onDirt) gapX = (chance(0.5) ? -1 : 1) * ((ROAD_HALF + OFFROAD_HALF) / 2);
    else gapX = rand(-ROAD_HALF + gapW / 2 + 20, ROAD_HALF - gapW / 2 - 20);
    gapX = Math.max(-limit + gapW / 2, Math.min(limit - gapW / 2, gapX));

    this.roadblocks.push({ id, d, gapX: this.at(gapX, d), gapW, gapOffset: gapX });

    // Fill both sides of the gap with police cars and barriers.
    const fill = (from, to) => {
      const len = to - from;
      if (len < 24) return;
      const n = Math.max(1, Math.round(len / 74));
      const seg = len / n;
      for (let k = 0; k < n; k++) {
        const cx = from + seg * (k + 0.5);
        const police = (k + (from < 0 ? 0 : 1)) % 3 === 0 || k === n - 1 && seg < 80 && len < 120;
        const dd = d + rand(-6, 6);
        if (police) {
          this.obstacle('police', cx, dd, { angle: 90 + rand(-14, 14), rbId: id });
        } else {
          this.obstacle('barrier', cx, dd, { rbId: id, angle: rand(-3, 3) });
        }
      }
    };
    fill(-limit, gapX - gapW / 2);
    fill(gapX + gapW / 2, limit);

    // Optional ramp in front: placed over the BLOCKED part, so you can jump it.
    if (chance(SPAWN.roadblockRampChance)) {
      const candidates = [
        -(ROAD_HALF + OFFROAD_HALF) / 2, (ROAD_HALF + OFFROAD_HALF) / 2, // shoulders
        laneCenter(0), laneCenter(1), laneCenter(2), laneCenter(3), laneCenter(4), laneCenter(5),
      ].filter((x) => Math.abs(x - gapX) > gapW / 2 + 70);
      const weights = candidates.map((x) => (Math.abs(x) > ROAD_HALF ? 3 : 1));
      let r = Math.random() * weights.reduce((a, b) => a + b, 0), idx = 0;
      for (; idx < weights.length - 1; idx++) { r -= weights[idx]; if (r <= 0) break; }
      if (candidates.length) this.ramp(candidates[idx] + rand(-10, 10), d - SPAWN.roadblockRampLead);
    }
  }

  // =========================================================================
  // KANGAROOS + WARNING SIGNS
  // =========================================================================
  spawnRoos(horizon) {
    while (this.nextRooD < horizon) {
      const crossD = this.nextRooD;
      // warning sign on a shoulder, ROO.signDistance before the crossing
      const signSide = chance(0.5) ? -1 : 1;
      const signD = crossD - ROO.signDistance;
      const signOff = signSide * (ROAD_HALF + ROO_SIGN.shoulderOffset);
      if (!this.nearRiver(crossD) && !this.nearRoadblock(crossD)) {
        this.obstacle('roosign', signOff, signD, { solid: false });
        this.rooSigns.push(signD);

        // the mob: 1 roo, or 2-3
        const n = chance(ROO.mobChance) ? randInt(2, 3) : 1;
        const side = signSide; // they come from the side where the sign is
        for (let k = 0; k < n; k++) {
          this.entities.add(new Kangaroo(this.scene, {
            side, d: crossD + k * rand(70, 140), delay: k * rand(0.3, 0.9),
          }));
        }
        this.rooCrossings.push({ signD, crossD });
      }
      const diff = difficulty(crossD);
      let interval = lerp(ROO.intervalStart, ROO.intervalEnd, diff) * rand(0.8, 1.25);
      if (this.rooBoost > 0) { interval *= ROO.boostedFactor; this.rooBoost--; }
      else this.rooBoost = ROO.boostedIntervals; // after each signed crossing, the next few come sooner
      this.nextRooD = crossD + interval;
    }
    this.rooSigns = this.rooSigns.filter((d) => d > horizon - 8000);
  }

  nearRoadblock(d) {
    return this.roadblocks.some((r) => d > r.d - 700 && d < r.d + 500);
  }

  // =========================================================================
  // DIRT SCENERY (on the drivable dirt): gum trees, termite mounds, red rocks,
  // spinifex (slowdown), windmills; in the Top End: pandanus, cathedral mounds,
  // billabongs. Everything you can see on the dirt is dodge-able or a patch.
  // =========================================================================
  spawnDirtScenery(horizon) {
    if (this.nextSceneryD === undefined) this.nextSceneryD = 600;
    while (this.nextSceneryD < horizon) {
      const d = this.nextSceneryD;
      this.nextSceneryD += rand(45, 110);   // denser outback scenery on the dirt
      if (this.plannedRiverNear(d, 320) || this.nearRoadblock(d)) continue;
      const top = topEndMix(d);
      const side = chance(0.5) ? -1 : 1;
      // distance out from the asphalt edge: mostly near, sometimes far
      const out = Math.pow(Math.random(), 1.6) * 1500 + 25;
      const off = side * (ROAD_HALF + out);
      const r = Math.random();
      let key;
      if (top < 0.5) {
        key = r < 0.36 ? 'gum' : r < 0.56 ? 'bush' : r < 0.74 ? 'rock' : r < 0.9 ? 'mound' : 'windmill';
      } else {
        key = r < 0.3 ? 'gum' : r < 0.5 ? 'pandanus' : r < 0.66 ? 'bush' : r < 0.8 ? 'cathedral' : r < 0.9 ? 'billabong' : 'rock';
      }
      if (key === 'gum') {
        this.entities.add(new Obstacle(this.scene, 'gum', { x: this.at(off, d), d, angle: rand(0, 360) }));
        const e = this.entities.all[this.entities.all.length - 1];
        e.sprite.setTexture(chance(0.5) ? 'gum0' : 'gum1').setScale(rand(0.85, 1.3));
      } else {
        const e = this.obstacle(key, off, d, { angle: key === 'bush' ? rand(0, 360) : rand(-15, 15) });
        if (key === 'bush' || key === 'pandanus') e.sprite.setScale(rand(0.8, 1.3));
      }
    }
  }

  // =========================================================================
  // ROAD TRAINS
  // =========================================================================
  p_roadtrain(d, diff) {
    const lanes = [1, 2, 3, 4];
    const lane = pick(lanes);
    const off = laneCenter(lane);
    const speed = rand(ROADTRAIN.speedMin, ROADTRAIN.speedMax) * (1 + diff * 0.2);
    const cabLen = 104, trailerLen = 128, gap = 14;
    this.obstacle('rtcab', off, d, { speedF: speed });
    for (let t = 0; t < ROADTRAIN.trailers; t++) {
      const back = cabLen / 2 + gap + trailerLen / 2 + t * (trailerLen + gap);
      const e = this.obstacle('rttrailer', off, d - back, { speedF: speed });
      e.wobbleT = t * 1.3;
    }
  }

  // =========================================================================
  // POTHOLES: sparse singles (occasional pair) on the bitumen,
  // gently more frequent with distance.
  // =========================================================================
  spawnPotholes(horizon) {
    if (this.nextPotholeD === undefined) this.nextPotholeD = POTHOLE.firstD;
    const roadLane = () => rand(-(ROAD_HALF - 30), ROAD_HALF - 30);
    while (this.nextPotholeD < horizon) {
      const d = this.nextPotholeD;
      const diff = difficulty(d);
      this.nextPotholeD += lerp(POTHOLE.spacingStart, POTHOLE.spacingEnd, diff) * rand(0.6, 1.4);
      // keep potholes off the bridge and away from roadblocks
      if (this.plannedRiverNear(d, 450) || this.nearRoadblock(d)) continue;
      const bigChance = lerp(POTHOLE.bigChanceStart, POTHOLE.bigChanceEnd, diff);
      const put = (off, dd) => this.entities.add(new Pothole(this.scene, { x: this.at(off, dd), d: dd, big: chance(bigChance) }));

      // sparse singles; occasionally a pair, never clusters or patched stretches
      const off = roadLane();
      put(off, d);
      if (chance(POTHOLE.pairChance)) put(clampOff(off + (chance(0.5) ? 1 : -1) * rand(60, 110)), d + rand(60, 140));
    }
  }

  // =========================================================================
  // PICKUPS: skill-rewarding placement (drift lines on bends, after ramps,
  // risky off-road spots, roadblock gaps). Never slows the player.
  // =========================================================================
  pickWeighted(weights) {
    const total = Object.values(weights).reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (const [k, w] of Object.entries(weights)) { r -= w; if (r <= 0) return k; }
    return Object.keys(weights)[0];
  }

  pickup(type, offset, d) {
    return this.entities.add(new Pickup(this.scene, { type, x: this.at(offset, d), d }));
  }

  spawnPickups(horizon) {
    if (this.nextPickupD === undefined) this.nextPickupD = PICKUP.firstD;
    while (this.nextPickupD < horizon) {
      const d = this.nextPickupD;
      const diff = difficulty(d);
      this.nextPickupD += lerp(PICKUP.spacingStart, PICKUP.spacingEnd, diff) * rand(0.7, 1.3);
      const type = this.pickWeighted(PICKUP.weights);
      let spot = this.pickWeighted(PICKUP.spots);

      // roadblock gap: a pickup sitting in the gap of a roadblock ahead
      if (spot === 'roadblockGap') {
        const rb = this.roadblocks.find((r) => r.d > d - 400 && r.d < d + 2500);
        if (rb) { this.pickup(type, rb.gapOffset, rb.d); continue; }
        spot = 'driftLine';
      }

      // after a ramp: on the landing line a bit past a ramp
      if (spot === 'afterRamp') {
        const ramp = this.entities.all.find((e) => e.constructor.name === 'Ramp' && e.d > d - 300 && e.d < d + 1500 && !e.big);
        if (ramp) {
          const off = ramp.x - centerX(ramp.d);
          this.pickup(type, off, ramp.d + rand(380, 520));
          continue;
        }
        spot = 'driftLine';
      }

      if (this.plannedRiverNear(d, 500)) continue; // keep the river jump clean

      if (spot === 'offroadRisk') {
        // risky off-road spot: out on the dirt, sometimes further out where it's rough
        const side = chance(0.5) ? -1 : 1;
        this.pickup(type, side * (ROAD_HALF + rand(120, 520)), d);
        continue;
      }

      if (spot === 'driftLine') {
        // outside of the bend: where a drifting car slides wide
        const slope = roadSlope(d);
        if (Math.abs(slope) > 0.04) {
          const outside = -Math.sign(slope);
          this.pickup(type, outside * rand(ROAD_HALF * 0.45, ROAD_HALF - 30), d);
          continue;
        }
      }
      // lane: off-centre lane (not dead centre)
      const lane = pick([0, 1, 4, 5]);
      this.pickup(type, laneCenter(lane) + rand(-10, 10), d);
    }
  }

  // =========================================================================
  // CROC RIVERS (Top End only)
  // =========================================================================
  nearRiver(d, margin = 520) {
    return this.rivers.some((r) => Math.abs(d - r.d) < RIVER.waterWidth / 2 + RIVER.rampLead + margin);
  }

  /** Rivers are planned from the zone layout, so this works before they spawn. */
  plannedRiverNear(d, margin) {
    for (const seg of topEndSegments(d - margin - 1000, d + margin + 1000)) {
      let r = seg.start + RIVER.firstAfterZoneStart;
      while (r < seg.end - 3000) {
        if (Math.abs(d - r) < margin) return true;
        r += RIVER.spacing;
      }
    }
    return false;
  }

  spawnRivers(horizon) {
    // rivers live inside Top End segments
    for (const seg of topEndSegments(0, horizon + 500)) {
      let d = seg.start + RIVER.firstAfterZoneStart;
      while (d < seg.end - 3000) {
        // only rivers still ahead of (or just behind) the car; a debug teleport backwards can then respawn them
        if (d < horizon && d > this.playerD - 600 && !this.spawnedRivers.has(Math.round(d))) {
          this.spawnedRivers.add(Math.round(d));
          if (!this.nearRoadblock(d)) this.spawnRiver(d);
        }
        d += RIVER.spacing;
      }
    }
  }

  spawnRiver(d) {
    const river = { d, ramps: [] };
    this.rivers.push(river);

    // Bridge railings on the bitumen: they narrow the road (chokepoint).
    const wHalf = RIVER.waterWidth / 2 + RIVER.bridgeExtend;
    for (const side of [-1, 1]) {
      const off = side * (ROAD_HALF - RIVER.bridgeNarrow + 4);
      for (let dd = d - wHalf; dd <= d + wHalf; dd += 40) {
        this.obstacle('railing', off, dd);
      }
    }

    // Ramps on the near bank of the dirt, both sides.
    const bankD = d - RIVER.waterWidth / 2 - RIVER.rampLead;
    for (const side of [-1, 1]) {
      const mid = (ROAD_HALF + OFFROAD_HALF) / 2;
      const r = this.ramp(side * (mid + rand(-20, 20)), bankD, { big: true });
      river.ramps.push(r);
      if (chance(RIVER.rampChanceSecond)) {
        const r2 = this.ramp(side * (OFFROAD_HALF + rand(30, 90)), bankD - rand(0, 60), { big: true });
        river.ramps.push(r2);
      }
    }
    river.bankD = bankD;
  }

  /** The next river ahead of the car (for the HUD warning). */
  nextRiverAhead(playerD) {
    let best = null;
    for (const r of this.rivers) {
      if (r.d > playerD - RIVER.waterWidth && (!best || r.d < best.d)) best = r;
    }
    return best;
  }
}
