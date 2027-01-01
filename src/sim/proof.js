import { GAME_VERSION } from '../config.js';
import { canonical, sha256Hex } from './hash.js';

export function proofPayload(proof) {
  const stats = proof.finalStats || proof.claimedStats || {};
  return {
    version: proof.version || GAME_VERSION,
    mode: proof.mode,
    seed: proof.seed >>> 0,
    weekId: proof.weekId || null,
    vehicleId: proof.vehicleId || 'van',
    dev: !!proof.dev,
    inputs: proof.inputs || [],
    pauses: proof.pauses || [],
    ticks: proof.ticks || 0,
    score: proof.score ?? stats.score ?? null,
    distanceM: proof.distanceM ?? stats.distanceM ?? null,
    zone: proof.zone ?? stats.zone ?? null,
    finalStats: stats,
  };
}

/** Compact replay a finished run can hand to the headless checker. */
export function compactReplay(proof) {
  const stats = proof.finalStats || proof.claimedStats || {};
  const packed = attachProofHash({
    version: proof.version || GAME_VERSION,
    mode: proof.mode,
    seed: proof.seed >>> 0,
    weekId: proof.weekId || null,
    vehicleId: proof.vehicleId || 'van',
    dev: !!proof.dev,
    inputs: proof.inputs || [],
    pauses: proof.pauses || [],
    ticks: proof.ticks || 0,
    score: proof.score ?? stats.score ?? 0,
    distanceM: proof.distanceM ?? stats.distanceM ?? 0,
    zone: proof.zone ?? stats.zone ?? '',
    finalStats: stats,
    claimedStats: proof.claimedStats || stats,
  });
  return packed;
}

export function proofHash(proof) {
  return sha256Hex(canonical(proofPayload(proof)));
}

export function attachProofHash(proof) {
  const hash = proofHash(proof);
  return { ...proof, proofHash: hash };
}
