// 18+ confirmation, stored per connected XPR account.
// Free practice play never consults this gate.

import { STORAGE } from './config.js';
import { readStore, writeStore, removeStore } from './storage.js';

export const AGE_GATE_COPY = {
  title: '18+ CONFIRMATION',
  body: 'GETAWAY is a skill-based community pot game. Paid entry fees go into the automated community pot. There are no refunds once a run starts.',
  tick: 'I confirm I am 18 or older, I understand this is a skill-based community pot game, and I understand entry fees go into the automated community pot with no refunds once a run starts.',
  confirm: 'CONFIRM  18+',
  cancel: 'BACK TO PRACTICE',
};

function accountKey(account) {
  const name = String(account || '').trim().toLowerCase();
  if (!name) return '';
  return `${STORAGE.ageGatePrefix}${name}`;
}

export function hasAgeAcceptance(account) {
  const key = accountKey(account);
  if (!key) return false;
  return readStore(key) === '1';
}

export function acceptAgeGate(account) {
  const key = accountKey(account);
  if (!key) return false;
  writeStore(key, '1');
  return true;
}

export function resetAgeGate(account) {
  const key = accountKey(account);
  if (!key) return false;
  removeStore(key);
  return true;
}

/**
 * Paid competitive mode needs a connected account and a stored 18+ tick.
 * Practice and free weekly-seed play ignore this.
 */
export function canEnterPaidMode({ account, paidMode = true } = {}) {
  if (!paidMode) return { ok: true, reason: 'free_play' };
  if (!account) return { ok: false, reason: 'wallet_required' };
  if (!hasAgeAcceptance(account)) return { ok: false, reason: 'age_gate' };
  return { ok: true, reason: 'accepted' };
}

export function paidStartBlockReason({ account, ticked } = {}) {
  if (!account) return 'Connect WebAuth before a paid competitive run.';
  if (!ticked && !hasAgeAcceptance(account)) return 'Tick the 18+ box to continue.';
  return '';
}
