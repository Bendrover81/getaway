// After a competitive run, package the proof for the pot contract.
// Free play never waits on this. Paid live mode can broadcast; otherwise the
// payload is stored as a dry-run so the flow can be tested.

import { PAID_RUNS_ENABLED, PRACTICE_BADGE, STORAGE } from './config.js';
import { buildSubmitRunAction, buildEntryTransferAction, isCompetitiveProof, payloadLooksComplete } from './payload.js';
import { connectedAccount, isWalletConnected, transactActions, walletSnapshot } from './webauth.js';
import { writeStore, readStore } from './storage.js';

let lastStatus = {
  state: 'idle',
  message: '',
  payload: null,
  dryRun: true,
};

const listeners = new Set();

function emit() {
  for (const fn of listeners) {
    try { fn(lastStatus); } catch (e) { /* ignore */ }
  }
}

export function submitSnapshot() {
  return { ...lastStatus };
}

export function onSubmitChange(fn) {
  if (typeof fn !== 'function') return () => {};
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function lastSubmitStatus() {
  if (lastStatus.state !== 'idle') return lastStatus;
  try {
    const raw = readStore(STORAGE.lastSubmit);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* ignore */ }
  return lastStatus;
}

function remember(status) {
  lastStatus = status;
  try { writeStore(STORAGE.lastSubmit, JSON.stringify({
    state: status.state,
    message: status.message,
    dryRun: status.dryRun,
    payload: status.payload,
  })); } catch (e) { /* ignore */ }
  emit();
  return lastStatus;
}

export async function payPaidEntry(weekId) {
  if (!PAID_RUNS_ENABLED) {
    return { ok: true, dryRun: true, message: PRACTICE_BADGE };
  }
  if (!isWalletConnected()) return { ok: false, error: 'Connect WebAuth first.' };
  const wallet = walletSnapshot();
  const action = buildEntryTransferAction({
    account: connectedAccount(),
    permission: wallet.permission || 'active',
    weekId,
  });
  const result = await transactActions([action]);
  if (!result.ok) return { ok: false, error: result.error || 'Entry transfer cancelled.' };
  return { ok: true, dryRun: false, tx: result.tx };
}

export async function submitCompletedRun({ proof, paid = false, score } = {}) {
  if (!isCompetitiveProof(proof) && !(paid && proof?.proofHash && proof?.weekId && !proof?.dev)) {
    return remember({
      state: 'skipped',
      message: 'Practice run. No pot submission.',
      payload: null,
      dryRun: true,
    });
  }

  if (!isWalletConnected()) {
    return remember({
      state: 'local',
      message: 'Connect WebAuth to package this competitive run for the pot.',
      payload: null,
      dryRun: true,
    });
  }

  const wallet = walletSnapshot();
  const action = buildSubmitRunAction({
    account: connectedAccount(),
    permission: wallet.permission || 'active',
    proof,
    score,
  });

  if (!payloadLooksComplete(action.data)) {
    return remember({
      state: 'error',
      message: 'Run proof was incomplete, so nothing was submitted.',
      payload: action,
      dryRun: true,
    });
  }

  const live = PAID_RUNS_ENABLED && paid;
  if (!live) {
    return remember({
      state: 'dry-run',
      message: `${PRACTICE_BADGE}. Payload ready for ${action.data.player} · hash ${action.data.run_hash.slice(0, 12)}…`,
      payload: action,
      dryRun: true,
    });
  }

  remember({
    state: 'sending',
    message: 'Submitting verified run to the community pot…',
    payload: action,
    dryRun: false,
  });

  const result = await transactActions([action]);
  if (!result.ok) {
    return remember({
      state: 'error',
      message: result.error || 'Submission cancelled. Free play is unchanged.',
      payload: action,
      dryRun: false,
    });
  }
  return remember({
    state: 'sent',
    message: result.tx ? `Submitted · ${result.tx}` : 'Submitted to the community pot.',
    payload: action,
    dryRun: false,
  });
}
