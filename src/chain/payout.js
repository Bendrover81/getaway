// Weekly pot distribution. Integer units only. Dust goes to rank 1 so the
// allocated pot is fully assigned. Unused rank shares are renormalised when
// fewer verified accounts finished than there are payout slots.
// Tied scores share the combined ranks they occupy, split equally.

import { PAYOUT_SHARES } from './config.js';

export function payoutShares(shares = PAYOUT_SHARES) {
  const list = (shares || []).map((n) => Math.max(0, Math.floor(Number(n) || 0)));
  const sum = list.reduce((a, b) => a + b, 0);
  if (!list.length || sum !== 100) {
    throw new Error('PAYOUT_SHARES must be a non-empty list that sums to 100');
  }
  return list;
}

/** Safe integer (a * b) / d. Throws if the inputs are not finite integers. */
export function mulDiv(a, b, d) {
  const aa = Math.floor(Number(a) || 0);
  const bb = Math.floor(Number(b) || 0);
  const dd = Math.floor(Number(d) || 0);
  if (dd === 0) throw new Error('division by zero');
  const prod = aa * bb;
  if (!Number.isSafeInteger(prod)) {
    return Number((BigInt(aa) * BigInt(bb)) / BigInt(dd));
  }
  return Math.floor(prod / dd);
}

/**
 * @param {number} potUnits  weekly pot to distribute (the 95% side)
 * @param {number} winnerCount  verified ranked accounts this week
 */
export function distributePot(potUnits, winnerCount, shares = PAYOUT_SHARES) {
  const n = Math.max(0, Math.floor(Number(winnerCount) || 0));
  const scores = Array.from({ length: n }, (_, i) => n - i);
  return distributeRanked(potUnits, scores.map((score, i) => ({ player: `p${i}`, score })), shares);
}

/**
 * Rank verified scores and split the pot.
 * @param {number} potUnits
 * @param {{player: string, score: number}[]} entries
 */
export function distributeRanked(potUnits, entries, shares = PAYOUT_SHARES) {
  const pot = Math.max(0, Math.floor(Number(potUnits) || 0));
  const table = payoutShares(shares);
  const ranked = (entries || [])
    .map((row) => ({
      player: String(row?.player || ''),
      score: Math.max(0, Math.floor(Number(row?.score) || 0)),
    }))
    .filter((row) => row.player && row.score > 0)
    .sort((a, b) => b.score - a.score || a.player.localeCompare(b.player));

  if (!ranked.length) {
    return emptyPayout(pot, 0);
  }

  // Keep every account tied with the last paid rank so equal scores are never split.
  const cutoff = ranked[Math.min(table.length, ranked.length) - 1]?.score ?? 0;
  const winners = ranked.filter((row, i) => i < table.length || row.score === cutoff);
  const n = winners.length;

  if (pot === 0 || n === 0) {
    return emptyPayout(pot, n);
  }

  const slotCount = Math.min(table.length, n);
  const used = table.slice(0, slotCount);
  const usedSum = used.reduce((a, b) => a + b, 0);
  const slotCuts = used.map((share) => mulDiv(pot, share, usedSum));
  // Extra tied accounts past the last slot share that last slot.
  while (slotCuts.length < n) slotCuts.push(0);

  const cuts = new Array(n).fill(0);
  let i = 0;
  while (i < n) {
    let j = i + 1;
    while (j < n && winners[j].score === winners[i].score) j += 1;
    const groupSize = j - i;
    let groupShare = 0;
    for (let k = i; k < j; k++) groupShare += slotCuts[k] || 0;
    const each = Math.floor(groupShare / groupSize);
    let given = 0;
    for (let k = i; k < j; k++) {
      cuts[k] = each;
      given += each;
    }
    cuts[i] += groupShare - given;
    i = j;
  }

  let distributed = cuts.reduce((a, b) => a + b, 0);
  const dust = pot - distributed;
  cuts[0] += dust;
  distributed += dust;

  return {
    potUnits: pot,
    winnerCount: n,
    payouts: cuts.map((units, idx) => ({
      rank: idx + 1,
      player: winners[idx].player,
      score: winners[idx].score,
      share: used[Math.min(idx, used.length - 1)] || 0,
      units,
    })),
    distributed,
    rolledForward: 0,
    dust: 0,
  };
}

function emptyPayout(pot, winnerCount) {
  return {
    potUnits: pot,
    winnerCount,
    payouts: [],
    distributed: 0,
    rolledForward: pot,
    dust: 0,
  };
}

export function payoutIsConserved(result) {
  if (!result) return false;
  const paid = (result.payouts || []).reduce((sum, row) => sum + row.units, 0);
  return paid === result.distributed
    && result.distributed + result.rolledForward === result.potUnits
    && result.dust === 0
    && paid >= 0;
}

/** Next week's opening pot = this week's 5% rollover + any undistributed pot. */
export function nextWeekSeed(rolloverUnits, payoutResult) {
  const rollover = Math.max(0, Math.floor(Number(rolloverUnits) || 0));
  const leftover = Math.max(0, Math.floor(Number(payoutResult?.rolledForward) || 0));
  return rollover + leftover;
}

/** Parse `entry:YYYY-MM-DD` or `entry:YYYYMMDD` into a compact week id. */
export function weekFromEntryMemo(memo) {
  const text = String(memo || '');
  if (!text.startsWith('entry:')) return 0;
  const digits = text.slice(6).replace(/-/g, '');
  if (!/^\d{8}$/.test(digits)) return 0;
  return Number(digits);
}
