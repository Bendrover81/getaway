import { HUD, PAUSE, hardTopSpeed } from '../config.js';
import { TICK_HZ } from './clock.js';
import { ACTION } from './inputs.js';

const MAX_SCORE_PER_SEC = 12000;
const MAX_SPEED = hardTopSpeed() + 1;

export function inspectRun(proof, replayed) {
  const flags = [];
  const stats = replayed?.stats || {};
  const claimed = proof.claimedStats || proof.finalStats || {};
  const ticks = proof.ticks || stats.ticks || 0;
  const seconds = Math.max(ticks / TICK_HZ, 0.001);

  if (proof.dev) flags.push('dev_mode');
  if (proof.mode === 'weekly' && proof.dev) flags.push('dev_ineligible');

  if (claimed.score != null && stats.score != null && claimed.score !== stats.score) flags.push('score_mismatch');
  if (claimed.distanceM != null && stats.distanceM != null && claimed.distanceM !== stats.distanceM) flags.push('distance_mismatch');
  if (claimed.zone && stats.zone && claimed.zone !== stats.zone) flags.push('zone_mismatch');
  if (claimed.lap != null && stats.lap != null && claimed.lap !== stats.lap) flags.push('lap_mismatch');
  if (claimed.bosses != null && stats.bosses != null && claimed.bosses !== stats.bosses) flags.push('boss_mismatch');

  if (proof.ticks != null && stats.ticks != null && proof.ticks !== stats.ticks) flags.push('tick_mismatch');

  const score = stats.score || 0;
  if (score / seconds > MAX_SCORE_PER_SEC) flags.push('score_spike');

  if (replayed?.maxSpeed > MAX_SPEED) flags.push('speed_oob');
  if (replayed?.maxAbsX > 8000) flags.push('position_oob');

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

  const cadence = inputCadence(proof.inputs || []);
  if (cadence.samples >= 24 && cadence.uniform) flags.push('uniform_cadence');

  if ((proof.inputs || []).some((row) => !row || row[0] < 0 || row[0] > ticks + 1)) flags.push('input_tick_oob');

  return flags;
}

function inputCadence(changes) {
  if (changes.length < 8) return { samples: changes.length, uniform: false };
  const gaps = [];
  for (let i = 1; i < changes.length; i++) gaps.push(changes[i][0] - changes[i - 1][0]);
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  if (mean <= 0) return { samples: gaps.length, uniform: true };
  const variance = gaps.reduce((a, g) => a + (g - mean) ** 2, 0) / gaps.length;
  const cv = Math.sqrt(variance) / mean;
  const onlySteer = changes.every((row) => {
    const m = row[1] | 0;
    return (m & ~(ACTION.left | ACTION.right | ACTION.throttle)) === 0;
  });
  return { samples: gaps.length, uniform: cv < 0.02 && onlySteer && mean <= 2 };
}

export function statsClose(a, b) {
  if (!a || !b) return false;
  return a.score === b.score
    && a.distanceM === b.distanceM
    && a.zone === b.zone
    && a.lap === b.lap
    && a.bosses === b.bosses;
}

export { MAX_SCORE_PER_SEC, MAX_SPEED, HUD };
