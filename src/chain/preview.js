// Pure preview helpers used by the pot panel and unit tests.
// These never invent live winners or balances.

import { PAID_RUNS_ENABLED, PRACTICE_BADGE, PAYOUT_SHARES, POT_SPLIT } from './config.js';

export function previewCopy(weekId) {
  return {
    title: 'WEEKLY POT  &  LEADERBOARD',
    badge: PAID_RUNS_ENABLED ? `WEEK ${weekId}` : PRACTICE_BADGE,
    emptyBoard: 'No verified on-chain scores to show.',
    previewNote: 'Preview / not yet live. This panel does not invent balances or ranked accounts.',
    split: `${POT_SPLIT.weeklyPot}% weekly pot  ·  ${POT_SPLIT.rollover}% rollover  ·  ${POT_SPLIT.devFee}% creator take`,
    ranks: PAYOUT_SHARES.map((share, i) => `#${i + 1}  ${share}%`).join('   '),
  };
}

export function boardLines(preview) {
  if (!preview?.live || !preview.scores?.length) {
    return [previewCopy(preview?.weekId).emptyBoard];
  }
  return preview.scores.map((row, i) => {
    const hash = String(row.runHash || '').slice(0, 10);
    return `${i + 1}   @${row.player}   ${row.score}   ${hash}`;
  });
}
