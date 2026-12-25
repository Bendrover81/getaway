// Integer pot-split math. Amounts are token units (TOKEN_PRECISION decimals).
// 95% weekly pot / 5% rollover / 0% creator take. Every unit is assigned.

import { POT_SPLIT } from './config.js';

export function assertSplit(split = POT_SPLIT) {
  const weeklyPot = Number(split.weeklyPot);
  const rollover = Number(split.rollover);
  const devFee = Number(split.devFee);
  if (![weeklyPot, rollover, devFee].every((n) => Number.isInteger(n) && n >= 0)) {
    throw new Error('POT_SPLIT values must be non-negative integers');
  }
  if (weeklyPot + rollover + devFee !== 100) {
    throw new Error('POT_SPLIT must add up to 100');
  }
  return { weeklyPot, rollover, devFee };
}

/**
 * Split an entry (or seed top-up) into weekly pot, rollover, and creator take.
 * Remainder units from integer division go to the weekly pot so nothing leaks.
 */
export function splitAmount(amountUnits, split = POT_SPLIT) {
  const amount = Math.max(0, Math.floor(Number(amountUnits) || 0));
  const { weeklyPot, rollover, devFee } = assertSplit(split);
  const rolloverUnits = Math.floor((amount * rollover) / 100);
  const devUnits = Math.floor((amount * devFee) / 100);
  const potUnits = amount - rolloverUnits - devUnits;
  return {
    amount,
    potUnits,
    rolloverUnits,
    devUnits,
    weeklyPot,
    rollover,
    devFee,
  };
}

export function splitIsConserved(result) {
  if (!result) return false;
  return result.potUnits + result.rolloverUnits + result.devUnits === result.amount
    && result.potUnits >= 0 && result.rolloverUnits >= 0 && result.devUnits >= 0;
}
