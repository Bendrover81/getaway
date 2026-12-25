// Builds the exact pot-contract action payload for a finished competitive run.
// Uses Build 4's proof hash, weekly seed id, pause log, and score.

import { GAME_VERSION } from '../config.js';
import { POT_ACCOUNT, TOKEN_CONTRACT, TOKEN_SYMBOL, tokenAsset, ENTRY_FEE_UNITS } from './config.js';
import { weekIdToUint } from './week.js';

export function pauseCountOf(proof) {
  if (Array.isArray(proof?.pauses)) return proof.pauses.length;
  return Math.max(0, Math.floor(Number(proof?.pauseCount) || 0));
}

export function pauseMsOf(proof) {
  if (!Array.isArray(proof?.pauses)) return Math.max(0, Math.floor(Number(proof?.pauseMs) || 0));
  let ms = 0;
  for (const pause of proof.pauses) {
    const start = Math.max(0, Math.floor(Number(pause?.startTick) || 0));
    const end = Math.max(start, Math.floor(Number(pause?.endTick) || start));
    ms += Math.round(((end - start) / 60) * 1000);
  }
  return ms;
}

export function isCompetitiveProof(proof) {
  if (!proof || typeof proof !== 'object') return false;
  if (proof.dev) return false;
  if (proof.mode !== 'weekly' && !proof.paid) return false;
  if (!proof.weekId) return false;
  if (!proof.proofHash) return false;
  return true;
}

/**
 * Contract action `submitrun` data. Field names match contracts/getawaypot.
 */
export function buildSubmitRunData({ account, proof, score } = {}) {
  const player = String(account || '').trim();
  const week = String(proof?.weekId || '');
  const runHash = String(proof?.proofHash || '');
  const claimed = proof?.claimedStats || proof?.finalStats || {};
  const points = Math.max(0, Math.floor(Number(score ?? claimed.score) || 0));
  return {
    player,
    week_id: weekIdToUint(week),
    week_label: week,
    seed: (proof?.seed >>> 0) || 0,
    score: points,
    run_hash: runHash,
    pause_count: pauseCountOf(proof),
    pause_ms: pauseMsOf(proof),
    ticks: Math.max(0, Math.floor(Number(proof?.ticks) || 0)),
    version: String(proof?.version || GAME_VERSION),
  };
}

export function buildSubmitRunAction({ account, permission = 'active', proof, score } = {}) {
  return {
    account: POT_ACCOUNT,
    name: 'submitrun',
    authorization: [{ actor: String(account || ''), permission }],
    data: buildSubmitRunData({ account, proof, score }),
  };
}

export function buildEntryTransferAction({ account, permission = 'active', weekId } = {}) {
  return {
    account: TOKEN_CONTRACT,
    name: 'transfer',
    authorization: [{ actor: String(account || ''), permission }],
    data: {
      from: String(account || ''),
      to: POT_ACCOUNT,
      quantity: tokenAsset(ENTRY_FEE_UNITS),
      memo: `entry:${weekId || ''}`,
    },
  };
}

export function payloadLooksComplete(data) {
  if (!data || typeof data !== 'object') return false;
  return !!(
    data.player
    && data.week_id
    && data.week_label
    && data.run_hash
    && data.run_hash.length === 64
    && Number.isFinite(data.score)
    && data.score >= 0
    && Number.isFinite(data.seed)
    && data.version
  );
}

export function entryMemo(weekId) {
  return `entry:${weekId || ''}`;
}

export function seedMemo() {
  return 'seed';
}

export { TOKEN_SYMBOL };
