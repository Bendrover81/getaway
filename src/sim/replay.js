import { GAME_VERSION } from '../config.js';
import Simulation from './Simulation.js';
import { inputAt } from './inputs.js';
import { proofHash } from './proof.js';
import { inspectRun } from './anomaly.js';
import { installNodeShims } from './headless.js';

const MAX_TICKS = 60 * 60 * 3; // 3 hours of sim time

export function replayRun(proof, opts = {}) {
  installNodeShims();
  const seed = (proof.seed >>> 0) || 1;
  const sim = new Simulation({
    seed,
    mode: proof.mode,
    vehicleId: proof.vehicleId || 'van',
    headless: true,
    persist: false,
    dev: false, // competitive replay never honours ?dev=1 skips
  });

  const inputs = proof.inputs || [];
  const target = Math.min(
    MAX_TICKS,
    Math.max(proof.ticks || 0, lastInputTick(inputs) + 1, 1),
  );

  for (let t = 0; t < target; t++) {
    sim.step(inputAt(inputs, t));
    if (sim.gameOver && sim.player.vel.f < 5) break;
  }

  // Keep stepping a short tail so a claimed tick count can still match after death.
  while (sim.tick < (proof.ticks || 0) && sim.tick < MAX_TICKS) {
    sim.step(inputAt(inputs, sim.tick));
  }

  const stats = sim.stats();
  return {
    stats,
    maxSpeed: sim.maxSpeed,
    maxAbsX: sim.maxAbsX,
    gameOver: sim.gameOver,
    sim,
  };
}

export function verifyRun(proof) {
  const flags = [];
  if (!proof || typeof proof !== 'object') {
    return { valid: false, flags: ['missing_proof'], replayedStats: null, proofHash: null };
  }
  if (proof.version && proof.version !== GAME_VERSION) flags.push('version_mismatch');

  const expectedHash = proofHash(proof);
  if (proof.proofHash && proof.proofHash !== expectedHash) flags.push('proof_hash_mismatch');

  let replayed;
  try {
    replayed = replayRun(proof);
  } catch (err) {
    return {
      valid: false,
      flags: [...flags, 'replay_error'],
      replayedStats: null,
      proofHash: expectedHash,
      error: String(err && err.message ? err.message : err),
    };
  }

  flags.push(...inspectRun(proof, replayed));
  const unique = [...new Set(flags)];
  const competitiveBlock = unique.some((f) => (
    f === 'dev_mode' || f === 'dev_ineligible' || f === 'score_mismatch' || f === 'distance_mismatch'
    || f === 'zone_mismatch' || f === 'lap_mismatch' || f === 'boss_mismatch' || f === 'tick_mismatch'
    || f === 'proof_hash_mismatch' || f === 'pause_limit' || f === 'pause_budget' || f === 'speed_oob'
    || f === 'position_oob' || f === 'score_spike' || f === 'replay_error' || f === 'version_mismatch'
    || f === 'input_tick_oob' || f === 'pause_order'
  ));

  return {
    valid: unique.length === 0 || (!competitiveBlock && unique.every((f) => f === 'uniform_cadence' || f === 'pause_abuse')),
    flags: unique,
    replayedStats: replayed.stats,
    proofHash: expectedHash,
  };
}

function lastInputTick(inputs) {
  if (!Array.isArray(inputs) || !inputs.length) return 0;
  return inputs[inputs.length - 1][0] || 0;
}
