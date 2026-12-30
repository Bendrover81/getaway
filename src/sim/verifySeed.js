// Fairness / layout checks for a candidate weekly seed.
import { LAP_LEN, ZONE_LEN, ROAD_HALF, DIRT_HALF, CURVE_JUMP } from '../config.js';
import { setSimSeed } from './rng.js';
import { installNodeShims, createHeadlessScene } from './headless.js';
import EntityManager from '../objects/EntityManager.js';
import Spawner from '../world/Spawner.js';
import { GROUPS } from '../objects/Entity.js';
import { centerX, dirtOffset, onDrivingBand, crossingDistance, nextCurveStart, nearCrossing } from '../world/RoadPath.js';
import { zoneAt, ZONE_LIST } from '../world/Zones.js';
import { bossForZone } from '../systems/BossCatalog.js';
import { rollSnack } from '../world/snacks.js';

export function verifySeed(seed, opts = {}) {
  installNodeShims();
  const n = (Number(seed) >>> 0) || 1;
  setSimSeed(n);
  const scene = createHeadlessScene();
  const entities = new EntityManager();
  const spawner = new Spawner(scene, entities);

  const horizon = opts.distance || LAP_LEN;
  const step = 400;
  for (let d = 0; d <= horizon; d += step) spawner.update(d);

  const issues = [];
  const solids = entities.all.filter((e) => e.alive && e.group === GROUPS.SOLID && e.solid);
  const pickups = entities.all.filter((e) => e.alive && e.group === GROUPS.PICKUP);
  const ramps = entities.all.filter((e) => e.alive && e.group === GROUPS.RAMP);

  // Zone / boss / snack progression across one lap.
  const zonesSeen = [];
  for (let i = 0; i < ZONE_LIST.length; i++) {
    const d = i * ZONE_LEN + 2000;
    const z = zoneAt(d);
    zonesSeen.push(z.id);
    if (z.id !== ZONE_LIST[i].id) issues.push(`zone_order:${i}:${z.id}`);
    if (!bossForZone(z.id)) issues.push(`missing_boss:${z.id}`);
    const snack = rollSnack(d);
    if (!snack || !snack.key) issues.push(`missing_snack:${z.id}`);
  }

  if (pickups.length < 8) issues.push('too_few_pickups');
  if (ramps.length < 4) issues.push('too_few_ramps');
  if (ramps.length > 1800) issues.push('too_many_ramps');
  for (const r of ramps) {
    const kind = r.kind || (r.big ? 'river' : r.shortcut ? 'curve' : r.safe ? 'cross' : 'jump');
    if (kind === 'river' || kind === 'boss') continue;
    if (kind === 'cross') {
      if (!nearCrossing(r.d + 880, 400) && !nearCrossing(r.d, 1200)) {
        issues.push(`cross_ramp_off_crossing:${Math.round(r.d)}`);
      }
      continue;
    }
    if (kind === 'curve') {
      const start = nextCurveStart(Math.max(CURVE_JUMP.firstD, r.d - 80), r.d + 80);
      if (start == null || Math.abs(start - r.d) > 80) issues.push(`curve_ramp_off_start:${Math.round(r.d)}`);
      const off = r.x - centerX(r.d);
      if (Math.abs(off) > ROAD_HALF - 8) issues.push(`curve_ramp_off_bitumen:${Math.round(r.d)}`);
      continue;
    }
    issues.push(`unexpected_ramp:${kind}:${Math.round(r.d)}`);
    if (issues.length > 24) break;
  }

  // Solid scenery must stay off the driving band.
  for (const e of solids) {
    if (e.def && (e.def.kind === 'traffic' || e.def.kind === 'heavy')) continue;
    const off = e.x - centerX(e.d);
    if (onDrivingBand(off, e.d, 20) && e.def?.kind === 'static') {
      issues.push(`scenery_on_road:${Math.round(e.d)}`);
      if (issues.length > 24) break;
    }
  }

  // Impossible clusters: three or more solids stacked on the driving band.
  const blockers = solids.filter((e) => {
    const off = e.x - centerX(e.d);
    return onDrivingBand(off, e.d, 8);
  });
  blockers.sort((a, b) => a.d - b.d);
  for (let i = 0; i < blockers.length; i++) {
    let nCluster = 1;
    for (let j = i + 1; j < blockers.length && blockers[j].d - blockers[i].d < 70; j++) {
      if (Math.abs(blockers[j].x - blockers[i].x) < 40) nCluster++;
    }
    if (nCluster >= 4) {
      issues.push(`cluster:${Math.round(blockers[i].d)}`);
      break;
    }
  }

  // Crossing ramps exist and sit near the weave points.
  let crossings = 0;
  for (let n = 1; n < 40; n++) {
    const d = crossingDistance(n);
    if (d > horizon) break;
    crossings++;
    const near = ramps.some((r) => Math.abs(r.d - (d - 880)) < 220 || Math.abs(r.d - d) < 900);
    if (!near) issues.push(`crossing_ramp_missing:${n}`);
  }
  if (crossings < 2) issues.push('too_few_crossings');

  // Rivers in the Top End must have bank ramps.
  for (const river of spawner.rivers) {
    if (!river.ramps || !river.ramps.length) issues.push(`river_unjumpable:${Math.round(river.d)}`);
  }

  // Open lane check: at sampled distances, at least one asphalt lane is free of solids.
  for (let d = 2000; d < Math.min(horizon, 40000); d += 1800) {
    let open = 0;
    for (let lane = 0; lane < 6; lane++) {
      const x = centerX(d) + (lane - 2.5) * 66;
      const blocked = solids.some((e) => Math.abs(e.d - d) < 50 && Math.abs(e.x - x) < 28);
      if (!blocked) open++;
    }
    if (open < 1) issues.push(`no_open_lane:${d}`);
  }

  const unique = [...new Set(issues)];
  return {
    seed: n,
    pass: unique.length === 0,
    issues: unique,
    summary: {
      zones: zonesSeen,
      solids: solids.length,
      pickups: pickups.length,
      ramps: ramps.length,
      rivers: spawner.rivers.length,
      dirtHalf: DIRT_HALF,
      roadHalf: ROAD_HALF,
    },
  };
}
