// Integer pot-split math. Amounts are token units (TOKEN_PRECISION decimals).
// 95% weekly pot / 5% rollover / 0% creator take / 0% burn (reserved).
// Every unit is assigned. Remainder from integer division goes to the weekly pot.

import { POT_SPLIT } from './config.js';

export function assertSplit(split = POT_SPLIT) {
  const weeklyPot = Number(split.weeklyPot);
  const rollover = Number(split.rollover);
  const devFee = Number(split.devFee);
  const burn = Number(split.burn ?? 0);
  if (![weeklyPot, rollover, devFee, burn].every((n) => Number.isInteger(n) && n >= 0)) {
    throw new Error('POT_SPLIT values must be non-negative integers');
  }
  if (weeklyPot + rollover + devFee + burn !== 100) {
    throw new Error('POT_SPLIT must add up to 100');
  }
  return { weeklyPot, rollover, devFee, burn };
}

/**
 * Split an entry into weekly pot, rollover, creator take, and reserved burn.
 * Remainder units from integer division go to the weekly pot so nothing leaks.
 */
export function splitAmount(amountUnits, split = POT_SPLIT) {
  const amount = Math.max(0, Math.floor(Number(amountUnits) || 0));
  const { weeklyPot, rollover, devFee, burn } = assertSplit(split);
  const rolloverUnits = Math.floor((amount * rollover) / 100);
  const devUnits = Math.floor((amount * devFee) / 100);
  const burnUnits = Math.floor((amount * burn) / 100);
  const potUnits = amount - rolloverUnits - devUnits - burnUnits;
  return {
    amount,
    potUnits,
    rolloverUnits,
    devUnits,
    burnUnits,
    weeklyPot,
    rollover,
    devFee,
    burn,
  };
}

export function splitIsConserved(result) {
  if (!result) return false;
  const burnUnits = Math.max(0, Math.floor(Number(result.burnUnits) || 0));
  return result.potUnits + result.rolloverUnits + result.devUnits + burnUnits === result.amount
    && result.potUnits >= 0 && result.rolloverUnits >= 0 && result.devUnits >= 0 && burnUnits >= 0;
}
