// ---------------------------------------------------------------------------
// Spawner.js  -  Decides what appears on the road ahead.
//
// Every so often it drops a "pattern" (moving traffic, a road train, off-road
// rocks, a ramp...) a long way ahead of the car. There are no police roadblocks,
// barricades, or parked dead cars: nothing on the asphalt is a wall.
// Everything gets harder with difficulty(d).
//
// All objects are added to the EntityManager, so later systems (cops, oil,
// spikes) can live in the same world and use the same collision groups.
// ---------------------------------------------------------------------------
import { ROAD, ROAD_HALF, OFFROAD_HALF, DIRT_ROAD, DIRT_HALF, JUMP, SPAWN, OBSTACLES, laneCenter, ROO, ROO_SIGN, ROADTRAIN, RIVER, OUTBACK, POTHOLE, PICKUP, RAMP, WILDLIFE, CURVE_JUMP } from '../config.js';
import { topEndSegments, zoneAt } from './Zones.js';
import Kangaroo from '../objects/Kangaroo.js';
import Wildlife, { wildlifeForZone } from '../objects/Wildlife.js';
import { centerX, roadSlope, dirtOffset, dirtCenterX, crossingDistance, nextCurveStart, curveJumpPlan, nearCrossing } from './RoadPath.js';
import { difficulty } from './RoadPath.js';
import { airTimeFor } from '../systems/Airborne.js';
import { lerp, clamp, hash } from '../utils/math.js';
import { simRand as rand, simRandInt as randInt, simPick as pick, simChance as chance, simRandom } from '../sim/rng.js';

const clampOff = (off) => clamp(off, -(ROAD_HALF - 24), ROAD_HALF - 24);
import Obstacle from '../objects/Obstacle.js';
import Ramp from '../objects/Ramp.js';
import Pothole from '../objects/Pothole.js';
import Pickup, { PICKUP_TYPES } from '../objects/Pickup.js';
import { rollSnack } from './snacks.js';
import { onDrivingBand } from './RoadPath.js';
import { landmarksForZone } from '../art/landmarks.js';
import RoughPatch from '../objects/RoughPatch.js';

// Vivid body colours only. No grey, slate, lilac, or anything that matches the bitumen.
// `badge` is the colourblind shape drawn on the roof.
const CIV_PAINTS = [
  { tint: 0xffe14a, badge: 'dot' },   // bright yellow
  { tint: 0xd00000, badge: 'tri' },   // crimson
  { tint: 0xff6a00, badge: 'sq' },    // tangerine
  { tint: 0x1a5cff, badge: 'dia' },   // electric blue
  { tint: 0x00c853, badge: 'plus' },  // emerald
  { tint: 0xb6ff2a, badge: 'ring' },  // lime
  { tint: 0xffffff, badge: 'bar' },   // crisp white
  { tint: 0x00e5d0, badge: 'chev' },  // cyan / teal
];

/** How far a launch at `speed` carries you (used to aim shortcut ramps). */
function jumpReach(speed, big) {
  const boosted = speed * RAMP.launchSpeedBoost;
  let t = airTimeFor(boosted);
  if (big) t = Math.min(2.3, t * RAMP.bigAirMult);
  return boosted * t * 0.88;
}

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
    this.nextWildD = WILDLIFE.firstD;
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

    this.spawnRivers(horizon); // first, so patterns can avoid rivers
    this.spawnCrossings(horizon);
    this.spawnCurveJumps(horizon);
    if (this.scene.road) {
      this.scene.road.jumpClears = this.scene.road.jumpClears.filter((z) => z.b > playerD - 500);
    }

    while (this.nextD < horizon) {
      // keep clear of rivers (water + banks + ramps) ... except the ramps we place ourselves
      // (a road train is ~500 px long and extends BEHIND its spawn point)
      if (this.plannedRiverNear(this.nextD, 1300)) {
        this.nextD += 150;
        continue;
      }
      const name = this.spawnPattern(this.nextD);
      const diff = difficulty(this.nextD);
      let gap = lerp(SPAWN.spacingStart, SPAWN.spacingEnd, diff) * rand(0.85, 1.35);
      // Traffic gets a long stretch of open lanes after it so top speed can weave.
      if (name === 'traffic') gap += SPAWN.trafficExtraGap * rand(0.85, 1.15);
      this.nextD += gap;
    }

    this.spawnRoos(horizon);
    this.spawnWildlife(horizon);
    this.spawnDirtScenery(horizon);
    this.spawnLandmarks(horizon);
    this.spawnIce(horizon);
    this.spawnPotholes(horizon);
    this.spawnPickups(horizon);

    this.roadblocks = this.roadblocks.filter((r) => r.d > playerD - 600);
    this.rivers = this.rivers.filter((r) => {
      if (r.d > playerD - 900) return true;
      this.spawnedRivers.delete(Math.round(r.d));
      return false;
    });
  }

  /** Jump the spawn cursors forward (used by debug tools). */
  skipTo(d) {
    this.nextD = Math.max(this.nextD, d);
    const behind = Math.max(0, d - 500);
    if ((this.nextSceneryD ?? 0) < behind) this.nextSceneryD = behind;
    if ((this.nextLandmarkD ?? 0) < behind) this.nextLandmarkD = behind;
    if ((this.nextIceD ?? 0) < behind) this.nextIceD = behind;
    if ((this.nextPotholeD ?? 0) < behind) this.nextPotholeD = behind;
    if ((this.nextPickupD ?? 0) < behind) this.nextPickupD = behind;
    if ((this.nextRooD ?? 0) < behind) this.nextRooD = behind;
    if ((this.nextWildD ?? 0) < behind) this.nextWildD = behind;
    let n = this.nextCrossN ?? 1;
    while (crossingDistance(n) < d - 200) n++;
    this.nextCrossN = n;
    if ((this.nextCurveScanD ?? 0) < d - 200) this.nextCurveScanD = d - 200;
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
    const x = this.at(offset, d);
    let aim = null;
    if (opts.aimD != null && opts.aimOff != null) {
      aim = { d: opts.aimD, x: centerX(opts.aimD) + opts.aimOff };
    }
    const ramp = this.entities.add(new Ramp(this.scene, {
      x, d, big: opts.big, aim, shortcut: !!opts.shortcut, safe: !!opts.safe, kind: opts.kind,
    }));
    this.markJumpClear(d, opts.clearBefore, opts.clearAfter);
    return ramp;
  }

  markJumpClear(d, before = JUMP.clearBefore, after = JUMP.clearAfter) {
    const road = this.scene.road;
    if (!road) return;
    road.jumpClears.push({ a: d - before, b: d + after });
  }

  inJumpClear(d, pad = 0) {
    const zones = this.scene.road?.jumpClears;
    if (!zones) return false;
    for (const z of zones) if (d >= z.a - pad && d <= z.b + pad) return true;
    return false;
  }

  /**
   * Red octagonal Bendrover sign on the shoulder before a crossroads.
   * Placed periodically, well off the bitumen, dirt road, and crossover strip.
   */
  placeCrossroadsSign(d) {
    const signD = d - JUMP.warnLead;
    if (signD < 500 || this.plannedRiverNear(signD, 160)) return;
    if ((this.nextCrossN - 1) % 2 !== 1) return;
    const dirt = dirtOffset(signD);
    const side = dirt >= 0 ? -1 : 1;
    let signOff = side * (ROAD_HALF + 78);
    if (onDrivingBand(signOff, signD, 48)) {
      signOff = dirt + (Math.sign(dirt) || side) * (DIRT_HALF + 86);
    }
    if (onDrivingBand(signOff, signD, 48)) {
      signOff = side * (Math.max(ROAD_HALF, Math.abs(dirt) + DIRT_HALF) + 96);
    }
    this.obstacle('bendsign', signOff, signD, { solid: false });
  }

  /** Long X crossings: a ramp on each road so you can jump your own line. */
  spawnCrossings(horizon) {
    if (this.nextCrossN == null) {
      this.nextCrossN = 1;
      while (crossingDistance(this.nextCrossN) < 3200) this.nextCrossN++;
    }
    while (crossingDistance(this.nextCrossN) < horizon) {
      const d = crossingDistance(this.nextCrossN);
      this.nextCrossN++;
      if (this.plannedRiverNear(d, 1700)) continue;
      const d0 = d - DIRT_ROAD.rampLead;
      const aim = d0 + DIRT_ROAD.landDist;
      const warn = DIRT_ROAD.warnLead;
      const clearBefore = warn + 160;
      this.placeCrossroadsSign(d);
      this.ramp(0, d0, {
        cross: 'tarmac', aimD: aim, aimOff: 0, safe: true, warn, clearBefore, noSign: true, kind: 'cross',
      });
      const off = dirtOffset(d0);
      this.ramp(off, d0, {
        cross: 'dirt', aimD: aim, aimOff: dirtOffset(aim), safe: true, warn, clearBefore, noSign: true, kind: 'cross',
      });
    }
  }

  /**
   * Bitumen shortcut at the start of a bend: launch across the bush, cut the
   * corner, and land back on the road past the bend.
   */
  spawnCurveJumps(horizon) {
    if (this.nextCurveScanD == null) this.nextCurveScanD = CURVE_JUMP.firstD;
    while (this.nextCurveScanD < horizon) {
      const start = nextCurveStart(this.nextCurveScanD, horizon + CURVE_JUMP.lookAhead);
      if (start == null || start >= horizon) {
        this.nextCurveScanD = horizon;
        break;
      }
      this.nextCurveScanD = start + CURVE_JUMP.minGap;
      this.placeCurveJump(start);
    }
  }

  placeCurveJump(startD) {
    if (this.plannedRiverNear(startD, 900) || nearCrossing(startD, CURVE_JUMP.crossClear)) return;
    const plan = curveJumpPlan(startD);
    if (plan.peak < CURVE_JUMP.enter) return;
    if (this.plannedRiverNear(plan.landD, 700) || nearCrossing(plan.landD, 700)) return;
    // Sit on the inside of the coming bend, still on the bitumen.
    const off = plan.side * Math.min(ROAD_HALF * 0.38, ROAD_HALF - 48);
    this.ramp(off, plan.startD, {
      shortcut: true,
      kind: 'curve',
      aimD: plan.landD,
      aimOff: 0,
      safe: true,
    });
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
    const flavour = zoneAt(d).traffic ?? 1;
    const w = {
      // Still sparse: a zone can thin the traffic out, not pack it into a wall.
      // Jumps are placed only at crossroads and curve starts, never as a random pattern.
      traffic: (10 + diff * 5) * flavour,
      offroad: 16,
    };
    // some traffic patterns become a ROAD TRAIN
    let r = simRandom() * Object.values(w).reduce((a, b) => a + b, 0);
    for (const [name, weight] of Object.entries(w)) {
      r -= weight;
      if (r <= 0) {
        this['p_' + name](d, diff);
        return name;
      }
    }
    return null;
  }

  p_traffic(d, diff) {
    const zone = zoneAt(d);
    const trainChance = zone.train != null ? zone.train : ROADTRAIN.patternChance;
    if (chance(trainChance)) return this.p_roadtrain(d, diff, zone);
    // Some traffic lives on the dirt road, so a jump at a crossing has something underneath.
    if (chance(0.34) && !this.plannedRiverNear(d, 400)) {
      const key = this.pickCivKey(true, d);
      const def = OBSTACLES[key];
      const paint = this.zonePaint(d);
      this.obstacle(key, 0, d, {
        road: 'dirt',
        lane: rand(-DIRT_HALF * 0.45, DIRT_HALF * 0.45),
        tint: paint.tint,
        badge: paint.badge,
        speedF: rand(def.speedMin, def.speedMax) * (1 + diff * 0.2),
      });
      return;
    }
    // Usually one car. A second only late, and never in a neighbouring lane,
    // so several lanes stay open to weave through at top speed.
    const n = 1 + (diff > 0.65 && chance(0.22) ? 1 : 0);
    const used = [];
    for (let k = 0; k < Math.min(n, SPAWN.trafficMax); k++) {
      let lane = randInt(0, ROAD.laneCount - 1);
      let guard = 0;
      while (guard++ < 16 && used.some((u) => Math.abs(u - lane) < 3)) {
        lane = randInt(0, ROAD.laneCount - 1);
      }
      if (used.some((u) => Math.abs(u - lane) < 3)) continue;
      used.push(lane);
      const key = this.pickCivKey(false, d + k * 17);
      const def = OBSTACLES[key];
      const paint = this.zonePaint(d);
      this.obstacle(key, laneCenter(lane), d + k * rand(80, 220), {
        tint: paint.tint,
        badge: paint.badge,
        speedF: rand(def.speedMin, def.speedMax) * (1 + diff * 0.25),
      });
    }
  }

  p_offroad(d) {
    const side = chance(0.5) ? -1 : 1;
    const n = randInt(2, 4);
    for (let k = 0; k < n; k++) {
      const off = this.shoulderOffset(side);
      const dd = d + rand(-120, 160);
      const t = simRandom();
      if (onDrivingBand(off, dd, 40) && t < 0.67) continue;
      if (t < 0.34) this.entities.add(new RoughPatch(this.scene, { x: this.at(off, dd), d: dd }));
      else if (t < 0.67) this.obstacle('rock', off, dd, { angle: rand(0, 360) });
      else this.obstacle('bush', off, dd);
    }
  }


  // =========================================================================
  // KANGAROOS + WARNING SIGNS
  // =========================================================================
  spawnRoos(horizon) {
    while (this.nextRooD < horizon) {
      const crossD = this.nextRooD;
      const zoneId = zoneAt(crossD).id;
      // warning sign on a shoulder, ROO.signDistance before the crossing
      const signSide = chance(0.5) ? -1 : 1;
      const signD = crossD - ROO.signDistance;
      const signOff = signSide * (ROAD_HALF + ROO_SIGN.shoulderOffset);
      if (zoneId === 'red' && !this.nearRiver(crossD) && !this.nearRoadblock(crossD)) {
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

  spawnWildlife(horizon) {
    while (this.nextWildD < horizon) {
      const d = this.nextWildD;
      const zoneId = zoneAt(d).id;
      const kind = wildlifeForZone(zoneId);
      const diff = difficulty(d);
      this.nextWildD = d + lerp(WILDLIFE.intervalStart, WILDLIFE.intervalEnd, diff) * rand(0.8, 1.25);
      if (!kind) continue;
      if (this.nearRiver(d) || this.nearRoadblock(d) || this.inJumpClear(d, 40)) continue;
      const side = chance(0.5) ? -1 : 1;
      this.entities.add(new Wildlife(this.scene, { kind, d, side }));
      if (zoneId === 'snowy' && chance(0.45)) {
        this.entities.add(new Wildlife(this.scene, {
          kind: kind === 'wombat' ? 'dropbear' : 'wombat',
          d: d + rand(80, 160),
          side: -side,
        }));
      }
    }
  }

  nearRoadblock(d) {
    return this.roadblocks.some((r) => d > r.d - 700 && d < r.d + 500);
  }

  // =========================================================================
  // DIRT SCENERY (on the drivable dirt): gum trees, termite mounds, red rocks,
  // spinifex (slowdown), windmills; in the Top End: pandanus, cathedral mounds,
  // billabongs. Everything you can see on the dirt is dodge-able or a patch.
  // =========================================================================
  pickScenery(zone) {
    const list = zone.scenery || [];
    let total = 0;
    for (const s of list) total += s.w;
    let r = simRandom() * (total || 1);
    for (const s of list) {
      r -= s.w;
      if (r <= 0) return s.key;
    }
    return list[0]?.key || 'bush';
  }

  spawnDirtScenery(horizon) {
    if (this.nextSceneryD === undefined) this.nextSceneryD = 600;
    while (this.nextSceneryD < horizon) {
      const d = this.nextSceneryD;
      const zone = zoneAt(d);
      const gap = zone.spacing || [50, 110];
      this.nextSceneryD += rand(gap[0], gap[1]);
      if (this.plannedRiverNear(d, 320) || this.nearRoadblock(d) || this.inJumpClear(d, 30)) continue;
      const side = chance(0.5) ? -1 : 1;
      // distance out from the asphalt edge: mostly near, sometimes far
      const out = Math.pow(simRandom(), 1.6) * 1500 + 70;
      let off = side * (ROAD_HALF + out);
      const dirt = dirtOffset(d);
      if (Math.abs(off - dirt) < DIRT_HALF + 80) {
        const dir = Math.sign(off - dirt) || side;
        off = dirt + dir * (DIRT_HALF + 120 + rand(10, 180));
      }
      if (onDrivingBand(off, d, 48)) continue;
      const key = this.pickScenery(zone);
      const tint = zone.propTint;
      if (key === 'gum') {
        this.entities.add(new Obstacle(this.scene, 'gum', { x: this.at(off, d), d, angle: rand(0, 360), tint }));
        const e = this.entities.all[this.entities.all.length - 1];
        e.sprite.setTexture(chance(0.5) ? 'gum0' : 'gum1').setScale(rand(0.85, 1.3));
        if (tint) e.sprite.setTint(tint);
      } else if (key === 'cattle') {
        const e = this.obstacle('cattle', off, d, { angle: rand(-20, 20), solid: false, tint });
        e.sprite.setScale(rand(0.85, 1.15));
      } else {
        const e = this.obstacle(key, off, d, { angle: key === 'bush' ? rand(0, 360) : rand(-15, 15), tint });
        if (key === 'bush' || key === 'pandanus') e.sprite.setScale(rand(0.8, 1.3));
        if (tint && key !== 'billabong') e.sprite.setTint(tint);
      }
    }
  }

  /** Icy patches on the Snowy roads. Grip only — they do not slow the van. */
  spawnIce(horizon) {
    if (this.nextIceD === undefined) this.nextIceD = 4000;
    while (this.nextIceD < horizon) {
      const d = this.nextIceD;
      this.nextIceD += rand(2400, 4200);
      if (zoneAt(d).id !== 'snowy') continue;
      if (this.plannedRiverNear(d, 400) || this.inJumpClear(d, 80)) continue;
      const onDirt = chance(0.45);
      const off = onDirt
        ? dirtOffset(d) + rand(-DIRT_HALF * 0.4, DIRT_HALF * 0.4)
        : rand(-(ROAD_HALF - 40), ROAD_HALF - 40);
      const e = this.obstacle('ice', off, d, { angle: rand(-8, 8) });
      e.sprite.setAlpha(0.42);
      if (chance(0.35)) {
        const e2 = this.obstacle('ice', off + rand(-80, 80), d + rand(70, 160), { angle: rand(-8, 8) });
        e2.sprite.setAlpha(0.36);
      }
    }
  }

  // =========================================================================
  // ROAD TRAINS
  // =========================================================================
  pickCivKey(onDirt, d = 0) {
    // Hash, not simRandom: keep the original spawn stream so existing fights stay stable.
    const r = hash((d || 0) * 0.173 + (onDirt ? 19 : 7));
    if (r < 0.16) return 'tradie';
    if (r < 0.32) return 'pplate';
    if (!onDirt && r < 0.46) return 'boattow';
    return 'civ';
  }

  spawnLandmarks(horizon) {
    if (this.nextLandmarkD === undefined) this.nextLandmarkD = 1600;
    while (this.nextLandmarkD < horizon) {
      const d = this.nextLandmarkD;
      this.nextLandmarkD += 1700 + hash(d * 0.11) * 1100;
      if (this.plannedRiverNear(d, 360) || this.nearRoadblock(d) || this.inJumpClear(d, 40)) continue;
      const zone = zoneAt(d);
      const list = landmarksForZone(zone.id);
      if (!list.length) continue;
      const side = hash(d * 0.29) < 0.5 ? -1 : 1;
      const dirt = dirtOffset(d);
      let off = side * (ROAD_HALF + 560 + hash(d * 0.41) * 260);
      if (Math.abs(off - dirt) < DIRT_HALF + 220) {
        off = dirt + (Math.sign(off - dirt) || side) * (DIRT_HALF + 280 + hash(d * 0.53) * 120);
      }
      if (onDrivingBand(off, d, 90)) continue;
      const mark = list[Math.floor(hash(d * 0.67) * list.length) % list.length];
      const e = this.obstacle('landmark', off, d, { solid: false, tex: mark.key, angle: 0 });
      e.sprite.setDepth(3);
    }
  }

  zonePaint(d) {
    const paints = zoneAt(d).paints;
    if (!paints || !paints.length) return pick(CIV_PAINTS);
    return CIV_PAINTS[paints[randInt(0, paints.length - 1)]] || pick(CIV_PAINTS);
  }

  p_roadtrain(d, diff, zone) {
    const lanes = [1, 2, 3, 4];
    const lane = pick(lanes);
    const off = laneCenter(lane);
    const speed = rand(ROADTRAIN.speedMin, ROADTRAIN.speedMax) * (1 + diff * 0.2);
    const cabLen = 104, trailerLen = 128, gap = 14;
    const tint = zone?.id === 'pilbara' ? 0xffb090 : undefined;
    this.obstacle('rtcab', off, d, { speedF: speed, tint });
    for (let t = 0; t < ROADTRAIN.trailers; t++) {
      const back = cabLen / 2 + gap + trailerLen / 2 + t * (trailerLen + gap);
      const e = this.obstacle('rttrailer', off, d - back, { speedF: speed, tint });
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
      if (this.plannedRiverNear(d, 450) || this.nearRoadblock(d) || this.inJumpClear(d)) continue;
      const put = (off, dd) => this.entities.add(new Pothole(this.scene, { x: this.at(off, dd), d: dd }));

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
    let r = simRandom() * total;
    for (const [k, w] of Object.entries(weights)) { r -= w; if (r <= 0) return k; }
    return Object.keys(weights)[0];
  }

  pickup(type, offset, d) {
    const snack = type === 'snack' || type === 'health' ? rollSnack(d) : null;
    return this.entities.add(new Pickup(this.scene, {
      type: snack ? 'snack' : type, snackKey: snack?.key, x: this.at(offset, d), d,
    }));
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

      if (this.plannedRiverNear(d, 500) || this.inJumpClear(d, 40)) continue; // keep jumps clean

      // Both roads carry pickups. About half the spawns sit on the dirt road.
      if (chance(0.5)) {
        this.pickup(type, dirtOffset(d) + rand(-DIRT_HALF * 0.55, DIRT_HALF * 0.55), d);
        continue;
      }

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

    // No guard rails. Off-road ramps are shortcut jumps over the croc water,
    // aimed so the landing comes back onto the asphalt past the far bank.
    const bankD = d - RIVER.waterWidth / 2 - RIVER.rampLead;
    const reach = jumpReach(860, true);
    const aimD = bankD + Math.max(reach, RIVER.waterWidth + RIVER.rampLead + 420);
    for (const side of [-1, 1]) {
      const off = side * (ROAD_HALF + rand(40, 78));
      const aimOff = side * rand(16, ROAD_HALF * 0.4);
      const r = this.ramp(off, bankD + rand(-12, 12), { big: true, aimD, aimOff, kind: 'river' });
      river.ramps.push(r);
      if (chance(RIVER.rampChanceSecond)) {
        const off2 = side * (ROAD_HALF + rand(110, 170));
        const r2 = this.ramp(off2, bankD - rand(16, 48), { big: true, aimD, aimOff: side * rand(8, 36), kind: 'river' });
        river.ramps.push(r2);
      }
    }
      river.bankD = bankD;
      // A dirt-road driver gets a ramp on their own line when the river cuts it.
      const dirtOff = dirtOffset(bankD);
      if (Math.abs(dirtOff) > ROAD_HALF + 24) {
        const rd = this.ramp(dirtOff, bankD, {
          big: true, aimD, aimOff: dirtOffset(aimD), cross: 'dirt', kind: 'river',
        });
        river.ramps.push(rd);
      }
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
