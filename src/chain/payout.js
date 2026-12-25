// Weekly pot distribution. Integer units only. Dust goes to rank 1 so the
// allocated pot is fully assigned. Unused rank shares are renormalised when
// fewer verified accounts finished than there are payout slots.

import { PAYOUT_SHARES } from './config.js';

export function payoutShares(shares = PAYOUT_SHARES) {
  const list = (shares || []).map((n) => Math.max(0, Math.floor(Number(n) || 0)));
  const sum = list.reduce((a, b) => a + b, 0);
  if (!list.length || sum !== 100) {
    throw new Error('PAYOUT_SHARES must be a non-empty list that sums to 100');
  }
  return list;
}

/**
 * @param {number} potUnits  weekly pot to distribute (the 95% side)
 * @param {number} winnerCount  verified ranked accounts this week
 */
export function distributePot(potUnits, winnerCount, shares = PAYOUT_SHARES) {
  const pot = Math.max(0, Math.floor(Number(potUnits) || 0));
  const table = payoutShares(shares);
  const n = Math.max(0, Math.min(table.length, Math.floor(Number(winnerCount) || 0)));

  if (pot === 0 || n === 0) {
    return {
      potUnits: pot,
      winnerCount: n,
      payouts: [],
      distributed: 0,
      rolledForward: pot,
      dust: 0,
    };
  }

  const used = table.slice(0, n);
  const usedSum = used.reduce((a, b) => a + b, 0);
  const raw = used.map((share) => Math.floor((pot * share) / usedSum));
  let distributed = raw.reduce((a, b) => a + b, 0);
  let dust = pot - distributed;
  raw[0] += dust;
  distributed += dust;
  dust = 0;

  return {
    potUnits: pot,
    winnerCount: n,
    payouts: raw.map((units, i) => ({ rank: i + 1, share: used[i], units })),
    distributed,
    rolledForward: 0,
    dust,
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
