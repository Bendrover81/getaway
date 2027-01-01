import { HUD, PAUSE, HARD_TOP_SPEED_KMH, hardTopSpeed, ZONE_LEN } from '../config.js';
import { TICK_HZ } from './clock.js';
import { ACTION } from './inputs.js';
import { weeklySeed } from './weekly.js';
import { zoneAt } from '../world/Zones.js';

const MAX_SCORE_PER_SEC = 12000;
const MAX_SPEED = hardTopSpeed() + 1;
const HUMAN_MIN_REACTION_TICKS = 3; // 50 ms at 60 Hz
const INHUMAN_CHANGES_PER_SEC = 28;
const CADENCE_SAMPLES = 24;

export function inspectRun(proof, replayed) {
  const flags = [];
  const stats = replayed?.stats || {};
  const claimed = proof.claimedStats || proof.finalStats || {};
  const ticks = proof.ticks || stats.ticks || 0;
  const seconds = Math.max(ticks / TICK_HZ, 0.001);

  if (proof.dev) flags.push('dev_mode');
  if (proof.mode === 'weekly' && proof.dev) flags.push('dev_ineligible');

  if (!proof.version) flags.push('version_mismatch');

  if (claimed.score != null && stats.score != null && claimed.score !== stats.score) flags.push('score_mismatch');
  if (proof.score != null && stats.score != null && proof.score !== stats.score) flags.push('score_mismatch');
  if (claimed.distanceM != null && stats.distanceM != null && claimed.distanceM !== stats.distanceM) flags.push('distance_mismatch');
  if (proof.distanceM != null && stats.distanceM != null && proof.distanceM !== stats.distanceM) flags.push('distance_mismatch');
  if (claimed.zone && stats.zone && claimed.zone !== stats.zone) flags.push('zone_mismatch');
  if (proof.zone && stats.zone && proof.zone !== stats.zone) flags.push('zone_mismatch');
  if (claimed.lap != null && stats.lap != null && claimed.lap !== stats.lap) flags.push('lap_mismatch');
  if (claimed.bosses != null && stats.bosses != null && claimed.bosses !== stats.bosses) flags.push('boss_mismatch');

  if (proof.ticks != null && stats.ticks != null && proof.ticks !== stats.ticks) flags.push('tick_mismatch');

  const score = stats.score || 0;
  if (score / seconds > MAX_SCORE_PER_SEC) flags.push('score_spike');

  const claimedKmh = claimed.maxSpeedKmh ?? proof.maxSpeedKmh;
  if (replayed?.maxSpeed > MAX_SPEED) flags.push('speed_oob');
  if (claimedKmh != null && claimedKmh > HARD_TOP_SPEED_KMH) flags.push('speed_oob');
  if (stats.maxSpeedKmh != null && stats.maxSpeedKmh > HARD_TOP_SPEED_KMH) flags.push('speed_oob');
  if (replayed?.maxAbsX > 8000) flags.push('position_oob');

  flags.push(...inspectZones(proof, replayed, stats, claimed));
  flags.push(...inspectSeed(proof));

  const pauses = Array.isArray(proof.pauses) ? proof.pauses : [];
  let pauseMs = 0;
  for (const p of pauses) {
    const dur = Math.max(0, (p.endTick ?? p.startTick) - (p.startTick || 0));
    pauseMs += (dur / TICK_HZ) * 1000;
    if (p.endTick != null && p.endTick < p.startTick) flags.push('pause_order');
    if (proof.mode === 'weekly' && dur / TICK_HZ > PAUSE.maxPerPauseSec + PAUSE.graceSec + 0.5) {
      flags.push('pause_limit');
    }
  }
  if (proof.mode === 'weekly' && pauseMs > (PAUSE.budgetSec + 1) * 1000) flags.push('pause_budget');
  if (pauses.length > 40) flags.push('pause_abuse');

  flags.push(...inspectInputs(proof.inputs || [], ticks));

  if ((proof.inputs || []).some((row) => !row || row[0] < 0 || row[0] > ticks + 1)) flags.push('input_tick_oob');

  return flags;
}

function inspectSeed(proof) {
  const flags = [];
  if (proof.mode === 'weekly' && proof.weekId) {
    const expected = weeklySeed({ weekId: proof.weekId });
    if ((proof.seed >>> 0) !== (expected >>> 0)) flags.push('seed_mismatch');
  }
  if (proof.seed == null || proof.seed === '') flags.push('seed_mismatch');
  return flags;
}

function inspectZones(proof, replayed, stats, claimed) {
  const flags = [];
  const sim = replayed?.sim;
  const distancePx = sim?.player?.d;
  if (distancePx == null) return flags;

  const expected = zoneAt(distancePx);
  if (stats.zone && stats.zone !== expected.name) flags.push('zone_mismatch');
  if (claimed.zone && claimed.zone !== expected.name && claimed.zone !== stats.zone) flags.push('skipped_zone');

  if (replayed?.skippedZone) flags.push('skipped_zone');

  if (proof.demo && (distancePx >= ZONE_LEN + 40 || (stats.zoneId && stats.zoneId !== 'red'))) {
    flags.push('skipped_zone');
  }
  return flags;
}

function inspectInputs(changes, ticks) {
  const flags = [];
  if (!Array.isArray(changes) || changes.length < 2) return flags;

  const cadence = inputCadence(changes);
  if (cadence.samples >= CADENCE_SAMPLES && cadence.uniform) flags.push('uniform_cadence');
  if (cadence.samples >= CADENCE_SAMPLES && cadence.zeroVariance) flags.push('zero_reaction_variance');

  let burst = 0;
  let maxBurst = 0;
  let fastReactions = 0;
  let reactionSamples = 0;
  const perSecond = new Map();

  for (let i = 1; i < changes.length; i++) {
    const gap = (changes[i][0] || 0) - (changes[i - 1][0] || 0);
    if (gap <= 1) {
      burst += 1;
      maxBurst = Math.max(maxBurst, burst);
    } else {
      burst = 0;
    }
    if (gap > 0 && gap < HUMAN_MIN_REACTION_TICKS) {
      fastReactions += 1;
      reactionSamples += 1;
    } else if (gap > 0) {
      reactionSamples += 1;
    }
    const sec = Math.floor((changes[i][0] || 0) / TICK_HZ);
    perSecond.set(sec, (perSecond.get(sec) || 0) + 1);
  }

  if (maxBurst >= 18) flags.push('inhuman_input_rate');
  let peak = 0;
  for (const n of perSecond.values()) peak = Math.max(peak, n);
  if (peak >= INHUMAN_CHANGES_PER_SEC) flags.push('inhuman_input_rate');
  if (reactionSamples >= 20 && fastReactions / reactionSamples > 0.85) flags.push('perfect_timing');

  void ticks;
  return flags;
}

function inputCadence(changes) {
  if (changes.length < 8) return { samples: changes.length, uniform: false, zeroVariance: false };
  const gaps = [];
  for (let i = 1; i < changes.length; i++) gaps.push(changes[i][0] - changes[i - 1][0]);
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  if (mean <= 0) return { samples: gaps.length, uniform: true, zeroVariance: true };
  const variance = gaps.reduce((a, g) => a + (g - mean) ** 2, 0) / gaps.length;
  const cv = Math.sqrt(variance) / mean;
  const onlySteer = changes.every((row) => {
    const m = row[1] | 0;
    return (m & ~(ACTION.left | ACTION.right | ACTION.throttle)) === 0;
  });
  return {
    samples: gaps.length,
    uniform: cv < 0.02 && onlySteer && mean <= 2,
    zeroVariance: variance === 0 && gaps.length >= CADENCE_SAMPLES,
  };
}

export function statsClose(a, b) {
  if (!a || !b) return false;
  return a.score === b.score
    && a.distanceM === b.distanceM
    && a.zone === b.zone
    && a.lap === b.lap
    && a.bosses === b.bosses;
}

export const BLOCKING_FLAGS = [
  'dev_mode', 'dev_ineligible', 'score_mismatch', 'distance_mismatch',
  'zone_mismatch', 'lap_mismatch', 'boss_mismatch', 'tick_mismatch',
  'proof_hash_mismatch', 'pause_limit', 'pause_budget', 'speed_oob',
  'position_oob', 'score_spike', 'replay_error', 'version_mismatch',
  'input_tick_oob', 'pause_order', 'seed_mismatch', 'skipped_zone',
  'uniform_cadence', 'zero_reaction_variance', 'inhuman_input_rate',
  'perfect_timing', 'duplicate_replay', 'missing_proof',
];

export { MAX_SCORE_PER_SEC, MAX_SPEED, HUD };
