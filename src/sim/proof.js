import { GAME_VERSION } from '../config.js';
import { canonical, sha256Hex } from './hash.js';

export function proofPayload(proof) {
  return {
    version: proof.version || GAME_VERSION,
    mode: proof.mode,
    seed: proof.seed >>> 0,
    vehicleId: proof.vehicleId || 'van',
    dev: !!proof.dev,
    inputs: proof.inputs || [],
    pauses: proof.pauses || [],
    ticks: proof.ticks || 0,
    finalStats: proof.finalStats || {},
  };
}

export function proofHash(proof) {
  return sha256Hex(canonical(proofPayload(proof)));
}

export function attachProofHash(proof) {
  const hash = proofHash(proof);
  return { ...proof, proofHash: hash };
}
