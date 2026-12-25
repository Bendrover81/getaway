// Read weekly pot tables from the configured XPR RPC.
// While PAID_RUNS_ENABLED is false, missing or empty chain state is shown as a
// labelled preview. Live balances and winners are never invented.

import {
  POT_ACCOUNT, PAID_RUNS_ENABLED, PRACTICE_BADGE, rpcEndpoints, tokenAsset,
} from './config.js';
import { currentWeekly } from '../sim/weekly.js';
import { weekIdToUint } from './week.js';

async function rpcPost(path, body) {
  const endpoints = rpcEndpoints();
  let lastError = null;
  for (const endpoint of endpoints) {
    try {
      const res = await fetch(`${endpoint.replace(/\/$/, '')}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        const detail = json?.error?.details?.[0]?.message || json?.message || `RPC ${res.status}`;
        // Missing placeholder accounts are expected until the pot is deployed.
        if (/account/i.test(String(detail)) || res.status === 400 || res.status === 500) {
          return { rows: [], missing: true };
        }
        lastError = new Error(detail);
        continue;
      }
      return json || {};
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('No RPC endpoint responded');
}

export async function getTableRows({ table, scope, limit = 20, lower, upper, index, keyType }) {
  const body = {
    json: true,
    code: POT_ACCOUNT,
    scope: scope || POT_ACCOUNT,
    table,
    limit,
  };
  if (lower != null) body.lower_bound = lower;
  if (upper != null) body.upper_bound = upper;
  if (index) body.index_position = index;
  if (keyType) body.key_type = keyType;
  const json = await rpcPost('/v1/chain/get_table_rows', body);
  return Array.isArray(json?.rows) ? json.rows : [];
}

function previewState(week) {
  return {
    live: false,
    preview: true,
    label: PAID_RUNS_ENABLED ? 'Pot account not readable yet' : PRACTICE_BADGE,
    weekId: week.weekId,
    pot: null,
    rollover: null,
    scores: [],
    note: 'Preview only. On-chain pot totals and ranked accounts appear here after the GETAWAY token and pot contract are live.',
  };
}

export async function loadPotPreview(date = new Date()) {
  const week = currentWeekly(date);
  if (typeof fetch !== 'function') return previewState(week);
  // Placeholder pot accounts are not queried until paid runs are switched on.
  if (!PAID_RUNS_ENABLED) return previewState(week);

  try {
    const scope = String(weekIdToUint(week.weekId));
    const [stateRows, scoreRows] = await Promise.all([
      getTableRows({ table: 'state', limit: 1 }),
      getTableRows({
        table: 'scores',
        scope,
        limit: 10,
        index: 2,
        keyType: 'i64',
      }),
    ]);
    const row = stateRows[0];
    if (!row) return previewState(week);

    const scores = (scoreRows || [])
      .filter((s) => s && (s.verified === true || s.verified === 1))
      .map((s) => ({
        player: s.player,
        score: Number(s.score) || 0,
        runHash: s.run_hash || '',
        pauseCount: Number(s.pause_count) || 0,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);

    return {
      live: true,
      preview: !PAID_RUNS_ENABLED,
      label: PAID_RUNS_ENABLED ? `Week ${week.weekId}` : PRACTICE_BADGE,
      weekId: week.weekId,
      pot: row.pot_balance || row.pot || null,
      rollover: row.rollover_balance || row.rollover || null,
      scores,
      note: PAID_RUNS_ENABLED
        ? 'Live table state from the pot account.'
        : 'Chain tables were readable. Paid pot launches stay off until GETAWAY is live.',
    };
  } catch (err) {
    const preview = previewState(week);
    preview.error = String(err?.message || err || 'RPC unavailable');
    return preview;
  }
}

export function formatPotLine(preview) {
  if (!preview?.live) return 'Pot  —    Rollover  —';
  const pot = preview.pot || tokenAsset(0);
  const rollover = preview.rollover || tokenAsset(0);
  return `Pot  ${pot}    Rollover  ${rollover}`;
}
