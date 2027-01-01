// Offline model of contracts/getawaypot. Used by unit tests with no network.
// Mirrors init, entry split, credits, submit, verify, settle, and week open.

import { POT_SPLIT, PAYOUT_SHARES, ENTRY_FEE_UNITS, TOKEN_SYMBOL } from './config.js';
import { splitAmount } from './split.js';
import { distributeRanked, weekFromEntryMemo } from './payout.js';

const WEEK_SECONDS = 7 * 24 * 60 * 60;
const MONDAY_EPOCH = 4 * 24 * 60 * 60;

export function weekStartAt(unixSec) {
  const t = Math.max(0, Math.floor(Number(unixSec) || 0));
  if (t < MONDAY_EPOCH) return MONDAY_EPOCH;
  const delta = t - MONDAY_EPOCH;
  return t - (delta % WEEK_SECONDS);
}

export function weekIdAt(unixSec) {
  const start = weekStartAt(unixSec);
  const days = Math.floor(start / 86400);
  let z = days + 719468;
  const era = Math.floor((z >= 0 ? z : z - 146096) / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  let y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp + (mp < 10 ? 3 : -9);
  y += m <= 2 ? 1 : 0;
  return y * 10000 + m * 100 + d;
}

function fail(message) {
  const err = new Error(message);
  err.contract = true;
  return err;
}

export class PotContract {
  constructor({ now = Date.UTC(2026, 11, 21) / 1000 } = {}) {
    this.now = Math.floor(now);
    this.self = 'getawaypot';
    this.config = null;
    this.state = null;
    this.credits = new Map();
    this.scores = new Map(); // weekId -> Map(player -> row)
    this.used = new Set();
    this.balances = new Map(); // account -> units held by the token ledger
    this.payouts = [];
    this.split = { ...POT_SPLIT };
    this.shares = [...PAYOUT_SHARES];
  }

  setNow(unixSec) {
    this.now = Math.floor(unixSec);
  }

  auth(actor, needed) {
    if (actor !== needed) throw fail('missing required authority');
  }

  requireConfig() {
    if (!this.config) throw fail('pot is not initialised');
    return this.config;
  }

  requireState() {
    if (!this.state) throw fail('week state missing');
    return this.state;
  }

  creditOf(player) {
    return this.credits.get(player) || 0;
  }

  tokenBalance(account) {
    return this.balances.get(account) || 0;
  }

  addTokens(account, amount) {
    this.balances.set(account, this.tokenBalance(account) + amount);
  }

  ensureWeek() {
    const current = weekIdAt(this.now);
    if (!this.state) {
      this.state = {
        week_id: current,
        pot: 0,
        rollover: 0,
        seed: 0,
        burn: 0,
        opened_at: weekStartAt(this.now),
        settled: false,
      };
      return;
    }
    if (this.state.week_id === current) return;
    if (!this.state.settled) throw fail('previous week must be settled before a new week opens');
    const rolled = this.state.rollover + this.state.seed + this.state.pot;
    this.state = {
      week_id: current,
      pot: rolled,
      rollover: 0,
      seed: 0,
      burn: this.state.burn,
      opened_at: weekStartAt(this.now),
      settled: false,
    };
  }

  init(actor, { tokenContract = 'simpletoken', entryFee = ENTRY_FEE_UNITS } = {}) {
    this.auth(actor, this.self);
    if (this.config) throw fail('pot already initialised');
    if (!tokenContract) throw fail('token contract missing');
    if (!(entryFee > 0)) throw fail('entry fee must be positive');
    this.config = {
      token_contract: tokenContract,
      entry_fee: entryFee,
      paused: false,
      symbol: TOKEN_SYMBOL,
    };
    this.ensureWeek();
  }

  setfee(actor, entryFee) {
    this.auth(actor, this.self);
    this.requireConfig();
    if (!(entryFee > 0)) throw fail('bad entry fee');
    this.config.entry_fee = entryFee;
  }

  setpaused(actor, paused) {
    this.auth(actor, this.self);
    this.requireConfig();
    this.config.paused = !!paused;
  }

  onTransfer({ from, to, quantity, memo, tokenContract, symbol = TOKEN_SYMBOL }) {
    if (to !== this.self || from === this.self) return;
    const cfg = this.requireConfig();
    if (cfg.paused) throw fail('pot is paused');
    if (tokenContract !== cfg.token_contract) throw fail('wrong token contract');
    if (symbol !== cfg.symbol) throw fail('wrong token symbol');
    const amount = Math.floor(Number(quantity) || 0);
    if (!(amount > 0)) throw fail('quantity must be positive');

    this.ensureWeek();
    const row = this.requireState();
    if (row.settled) throw fail('week already settled');

    if (memo === 'seed' || String(memo || '').startsWith('seed:')) {
      this.addTokens(this.self, amount);
      row.seed += amount;
      return;
    }

    if (amount < cfg.entry_fee) throw fail('entry fee too small');
    if (!String(memo || '').startsWith('entry:')) throw fail('memo must be entry:<week> or seed');
    const memoWeek = weekFromEntryMemo(memo);
    if (memoWeek !== row.week_id) throw fail('entry week does not match the open round');

    this.addTokens(this.self, amount);
    const split = splitAmount(amount, this.split);
    row.pot += split.potUnits;
    row.rollover += split.rolloverUnits;
    row.burn += split.burnUnits;
    if (split.devUnits > 0) {
      this.addTokens(this.self, -split.devUnits);
      this.addTokens('devfee', split.devUnits);
    }
    this.credits.set(from, this.creditOf(from) + 1);
  }

  submitrun(actor, { player, week_id, score, run_hash }) {
    this.auth(actor, player);
    const cfg = this.requireConfig();
    if (cfg.paused) throw fail('pot is paused');
    if (String(run_hash || '').length !== 64) throw fail('run hash must be a SHA-256 hex digest');
    if (!(score > 0)) throw fail('score must be positive');

    this.ensureWeek();
    const st = this.requireState();
    if (st.settled) throw fail('week already settled');
    if (st.week_id !== week_id) throw fail('week id does not match the open round');
    if (this.used.has(run_hash)) throw fail('run hash already submitted');
    if (this.creditOf(player) <= 0) throw fail('no paid run credit');

    const left = this.creditOf(player) - 1;
    if (left <= 0) this.credits.delete(player);
    else this.credits.set(player, left);
    this.used.add(run_hash);

    if (!this.scores.has(week_id)) this.scores.set(week_id, new Map());
    const table = this.scores.get(week_id);
    const prev = table.get(player);
    if (!prev || score > prev.score) {
      table.set(player, { player, score, run_hash, verified: false });
    }
  }

  markverified(actor, { week_id, player, run_hash }) {
    this.auth(actor, this.self);
    const table = this.scores.get(week_id);
    const row = table?.get(player);
    if (!row) throw fail('score row missing');
    if (row.run_hash !== run_hash) throw fail('run hash mismatch');
    row.verified = true;
  }

  settleweek(actor, week_id) {
    // Permissionless after the UTC week closes.
    void actor;
    const row = this.requireState();
    if (row.week_id !== week_id) throw fail('week id mismatch');
    if (row.settled) throw fail('week already settled');
    if (this.now < row.opened_at + WEEK_SECONDS) throw fail('week is still open');

    const table = this.scores.get(week_id) || new Map();
    const verified = [...table.values()].filter((r) => r.verified);
    const result = distributeRanked(row.pot, verified, this.shares);

    row.settled = true;
    const paid = [];
    if (result.payouts.length && row.pot > 0) {
      for (const cut of result.payouts) {
        if (cut.units <= 0) continue;
        this.addTokens(this.self, -cut.units);
        this.addTokens(cut.player, cut.units);
        paid.push({ to: cut.player, units: cut.units });
      }
      row.pot = 0;
    }
    this.payouts.push({ week_id, paid, rolledForward: result.rolledForward, result });
    return result;
  }

  openweek(actor) {
    void actor;
    const row = this.requireState();
    if (!row.settled) throw fail('current week is not settled');
    if (this.now < row.opened_at + WEEK_SECONDS) throw fail('next week has not started');
    this.ensureWeek();
  }
}

export function hash64(label) {
  const text = String(label || 'run');
  let hex = '';
  for (let i = 0; hex.length < 64; i++) {
    hex += ((text.charCodeAt(i % text.length) + i * 17) % 16).toString(16);
  }
  return hex.slice(0, 64);
}
