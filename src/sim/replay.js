import { GAME_VERSION } from '../config.js';
import Simulation from './Simulation.js';
import { inputAt } from './inputs.js';
import { proofHash, compactReplay } from './proof.js';
import { inspectRun, BLOCKING_FLAGS } from './anomaly.js';
import { installNodeShims } from './headless.js';
import { zoneOrdinal, lapIndex } from '../world/Zones.js';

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
    demo: !!proof.demo || !!opts.demo,
    dev: false, // competitive replay never honours ?dev=1 skips
  });

  const inputs = proof.inputs || [];
  const target = Math.min(
    MAX_TICKS,
    Math.max(proof.ticks || 0, lastInputTick(inputs) + 1, 1),
  );

  let prevZone = 0;
  let skippedZone = false;
  const noteZone = () => {
    const ord = lapIndex(sim.player.d) * 8 + zoneOrdinal(sim.player.d);
    if (ord > prevZone + 1) skippedZone = true;
    if (ord > prevZone) prevZone = ord;
  };

  for (let t = 0; t < target; t++) {
    sim.step(inputAt(inputs, t));
    noteZone();
    if (sim.gameOver && sim.player.vel.f < 5) break;
  }

  // Keep stepping a short tail so a claimed tick count can still match after death.
  while (sim.tick < (proof.ticks || 0) && sim.tick < MAX_TICKS) {
    sim.step(inputAt(inputs, sim.tick));
    noteZone();
  }

  const stats = sim.stats();
  return {
    stats,
    maxSpeed: sim.maxSpeed,
    maxAbsX: sim.maxAbsX,
    gameOver: sim.gameOver,
    skippedZone,
    sim,
  };
}

export function verifyRun(proof, opts = {}) {
  const flags = [];
  if (!proof || typeof proof !== 'object') {
    return { valid: false, flags: ['missing_proof'], replayedStats: null, proofHash: null };
  }
  if (!proof.version || proof.version !== GAME_VERSION) flags.push('version_mismatch');

  const expectedHash = proofHash(proof);
  const claimedHash = proof.proofHash || proof.hash;
  if (claimedHash && claimedHash !== expectedHash) flags.push('proof_hash_mismatch');
  if (!claimedHash) flags.push('proof_hash_mismatch');

  let replayed;
  try {
    replayed = replayRun(proof, opts);
  } catch (err) {
    return {
      valid: false,
      flags: [...new Set([...flags, 'replay_error'])],
      replayedStats: null,
      proofHash: expectedHash,
      error: String(err && err.message ? err.message : err),
    };
  }

  flags.push(...inspectRun(proof, replayed));
  const unique = [...new Set(flags)];
  const competitiveBlock = unique.some((f) => BLOCKING_FLAGS.includes(f));

  return {
    valid: unique.length === 0 || !competitiveBlock,
    flags: unique,
    replayedStats: replayed.stats,
    proofHash: expectedHash,
    replay: compactReplay({ ...proof, finalStats: proof.finalStats || proof.claimedStats }),
  };
}

/** Reusable alias for the CLI, tests, and later GitHub Actions. */
export function verifyReplay(replay, opts = {}) {
  return verifyRun(replay, opts);
}

export function verifyReplayFolder(entries, opts = {}) {
  const seen = new Map();
  const results = [];
  for (const entry of entries) {
    const replay = entry.replay || entry;
    const name = entry.name || replay.proofHash || replay.hash || 'replay';
    const verdict = verifyReplay(replay, opts);
    const hash = verdict.proofHash || replay.proofHash || replay.hash;
    if (hash && seen.has(hash)) {
      verdict.flags = [...new Set([...(verdict.flags || []), 'duplicate_replay'])];
      verdict.valid = false;
      verdict.duplicateOf = seen.get(hash);
    } else if (hash) {
      seen.set(hash, name);
    }
    results.push({ name, ...verdict });
  }
  return {
    valid: results.every((r) => r.valid),
    count: results.length,
    rejected: results.filter((r) => !r.valid).length,
    results,
  };
}

function lastInputTick(inputs) {
  if (!Array.isArray(inputs) || !inputs.length) return 0;
  return inputs[inputs.length - 1][0] || 0;
}

export { compactReplay };
