#!/usr/bin/env node
// Offline pot-contract checks. No RPC, no keys, no deploy.
import { readFileSync } from 'node:fs';
import { POT_SPLIT, PAYOUT_SHARES, ENTRY_FEE_UNITS } from '../src/chain/config.js';
import { splitAmount, splitIsConserved, assertSplit } from '../src/chain/split.js';
import {
  distributePot, distributeRanked, payoutIsConserved, nextWeekSeed, weekFromEntryMemo,
} from '../src/chain/payout.js';
import { PotContract, hash64, weekIdAt } from '../src/chain/potLogic.js';
import { weekIdToUint } from '../src/chain/week.js';

let failed = 0;
function check(name, cond, detail = '') {
  if (cond) console.log(`ok  ${name}`);
  else {
    failed++;
    console.error(`FAIL  ${name}${detail ? `  ${detail}` : ''}`);
  }
}

function throws(name, fn, snippet) {
  try {
    fn();
    check(name, false, 'expected a contract error');
  } catch (err) {
    const msg = String(err?.message || err);
    check(name, !snippet || msg.includes(snippet), msg);
  }
}

assertSplit(POT_SPLIT);
check('split includes reserved burn 0', POT_SPLIT.burn === 0);
const split = splitAmount(10000);
check('95/5 split of 1.0000', split.potUnits === 9500 && split.rolloverUnits === 500 && split.devUnits === 0 && split.burnUnits === 0);
check('split conserved', splitIsConserved(split));
const odd = splitAmount(10001);
check('rounding remainder stays in weekly pot', splitIsConserved(odd) && odd.potUnits + odd.rolloverUnits + odd.devUnits + odd.burnUnits === 10001);
check('tiny amount still conserved', splitIsConserved(splitAmount(1)));
check('zero split conserved', splitIsConserved(splitAmount(0)));

const ten = distributePot(10000, 10);
check('ten ranks conserved', payoutIsConserved(ten) && ten.payouts[0].units === 4000);
const one = distributePot(9500, 1);
check('one winner takes the pot', payoutIsConserved(one) && one.payouts[0].units === 9500);
const none = distributePot(7777, 0);
check('zero winners roll the pot forward', payoutIsConserved(none) && none.rolledForward === 7777);
check('next week seed adds rollover', nextWeekSeed(500, none) === 8277);
const dust = distributePot(10001, 10);
check('dust assigned to rank 1', payoutIsConserved(dust) && dust.distributed === 10001);

const tied = distributeRanked(10000, [
  { player: 'alice', score: 500 },
  { player: 'bob', score: 500 },
  { player: 'cara', score: 100 },
]);
check('tie conserved', payoutIsConserved(tied) && tied.payouts.length === 3);
check('tied leaders share rank 1+2', Math.abs(tied.payouts[0].units - tied.payouts[1].units) <= 2);
const topTwo = tied.payouts[0].units + tied.payouts[1].units;
const solo = distributePot(10000, 3);
check('tie pool equals the two solo ranks', topTwo === solo.payouts[0].units + solo.payouts[1].units, `${topTwo} vs ${solo.payouts[0].units + solo.payouts[1].units}`);

check('entry memo dashed week', weekFromEntryMemo('entry:2026-12-21') === 20261221);
check('entry memo compact week', weekFromEntryMemo('entry:20261221') === 20261221);
check('bad memo week', weekFromEntryMemo('seed') === 0);

const monday = Date.UTC(2026, 11, 21) / 1000;
check('week id of 2026-12-21', weekIdAt(monday) === 20261221);
check('week uint helper', weekIdToUint('2026-12-21') === 20261221);

function fundedWeek() {
  const pot = new PotContract({ now: monday });
  pot.init('getawaypot', { tokenContract: 'simpletoken', entryFee: ENTRY_FEE_UNITS });
  return pot;
}

throws('init needs pot auth', () => {
  const pot = new PotContract({ now: monday });
  pot.init('alice');
}, 'authority');

throws('init twice rejected', () => {
  const pot = fundedWeek();
  pot.init('getawaypot');
}, 'already initialised');

throws('entry needs matching week memo', () => {
  const pot = fundedWeek();
  pot.onTransfer({
    from: 'alice', to: 'getawaypot', quantity: ENTRY_FEE_UNITS,
    memo: 'entry:2026-12-28', tokenContract: 'simpletoken',
  });
}, 'does not match');

throws('wrong token rejected', () => {
  const pot = fundedWeek();
  pot.onTransfer({
    from: 'alice', to: 'getawaypot', quantity: ENTRY_FEE_UNITS,
    memo: 'entry:2026-12-21', tokenContract: 'othercoin',
  });
}, 'wrong token');

throws('submit without credit rejected', () => {
  const pot = fundedWeek();
  pot.submitrun('alice', { player: 'alice', week_id: 20261221, score: 10, run_hash: hash64('a') });
}, 'no paid run credit');

throws('submit needs player auth', () => {
  const pot = fundedWeek();
  pot.onTransfer({
    from: 'alice', to: 'getawaypot', quantity: ENTRY_FEE_UNITS,
    memo: 'entry:2026-12-21', tokenContract: 'simpletoken',
  });
  pot.submitrun('bob', { player: 'alice', week_id: 20261221, score: 10, run_hash: hash64('a') });
}, 'authority');

{
  const pot = fundedWeek();
  pot.onTransfer({
    from: 'alice', to: 'getawaypot', quantity: ENTRY_FEE_UNITS,
    memo: 'entry:2026-12-21', tokenContract: 'simpletoken',
  });
  check('entry credit granted', pot.creditOf('alice') === 1);
  check('95 percent in weekly pot', pot.state.pot === 9500 && pot.state.rollover === 500);
  const hash = hash64('alice-run');
  pot.submitrun('alice', { player: 'alice', week_id: 20261221, score: 1200, run_hash: hash });
  check('credit consumed', pot.creditOf('alice') === 0);
  throws('duplicate ticket / hash rejected', () => {
    pot.onTransfer({
      from: 'alice', to: 'getawaypot', quantity: ENTRY_FEE_UNITS,
      memo: 'entry:2026-12-21', tokenContract: 'simpletoken',
    });
    pot.submitrun('alice', { player: 'alice', week_id: 20261221, score: 1300, run_hash: hash });
  }, 'already submitted');
}

throws('markverified needs pot auth', () => {
  const pot = fundedWeek();
  pot.onTransfer({
    from: 'alice', to: 'getawaypot', quantity: ENTRY_FEE_UNITS,
    memo: 'entry:2026-12-21', tokenContract: 'simpletoken',
  });
  const hash = hash64('v');
  pot.submitrun('alice', { player: 'alice', week_id: 20261221, score: 50, run_hash: hash });
  pot.markverified('alice', { week_id: 20261221, player: 'alice', run_hash: hash });
}, 'authority');

throws('settle before week close rejected', () => {
  const pot = fundedWeek();
  pot.settleweek('cron', 20261221);
}, 'still open');

{
  const pot = fundedWeek();
  pot.setNow(monday + 7 * 86400);
  const result = pot.settleweek('anyone', 20261221);
  check('empty week pays nobody', result.payouts.length === 0 && result.rolledForward === 0);
  check('empty week marked settled', pot.state.settled === true);
  pot.openweek('anyone');
  check('empty week opens next round', pot.state.week_id === 20261228 && pot.state.settled === false);
}

{
  const pot = fundedWeek();
  pot.onTransfer({
    from: 'alice', to: 'getawaypot', quantity: ENTRY_FEE_UNITS,
    memo: 'entry:2026-12-21', tokenContract: 'simpletoken',
  });
  const hash = hash64('solo');
  pot.submitrun('alice', { player: 'alice', week_id: 20261221, score: 900, run_hash: hash });
  pot.markverified('getawaypot', { week_id: 20261221, player: 'alice', run_hash: hash });
  pot.setNow(monday + 7 * 86400);
  pot.settleweek('cron', 20261221);
  check('one verified entry paid in full', pot.tokenBalance('alice') === 9500);
  check('rollover stays on the contract', pot.state.rollover === 500 && pot.state.pot === 0);
  throws('double settle rejected', () => pot.settleweek('cron', 20261221), 'already settled');
  pot.openweek('cron');
  check('rollover becomes next opening pot', pot.state.pot === 500);
}

{
  const pot = fundedWeek();
  for (const [name, score] of [['alice', 800], ['bob', 800], ['cara', 100]]) {
    pot.onTransfer({
      from: name, to: 'getawaypot', quantity: ENTRY_FEE_UNITS,
      memo: 'entry:2026-12-21', tokenContract: 'simpletoken',
    });
    const hash = hash64(name);
    pot.submitrun(name, { player: name, week_id: 20261221, score, run_hash: hash });
    pot.markverified('getawaypot', { week_id: 20261221, player: name, run_hash: hash });
  }
  check('three entries pot 95%', pot.state.pot === 28500 && pot.state.rollover === 1500);
  pot.setNow(monday + 7 * 86400);
  pot.settleweek('cron', 20261221);
  check('tied pair both paid', pot.tokenBalance('alice') > 0 && pot.tokenBalance('bob') > 0);
  check('tie payouts stay close', Math.abs(pot.tokenBalance('alice') - pot.tokenBalance('bob')) <= 4);
  const paid = pot.tokenBalance('alice') + pot.tokenBalance('bob') + pot.tokenBalance('cara');
  check('tie week conserved', paid === 28500, `paid=${paid}`);
}

{
  const pot = fundedWeek();
  pot.onTransfer({
    from: 'alice', to: 'getawaypot', quantity: ENTRY_FEE_UNITS,
    memo: 'entry:2026-12-21', tokenContract: 'simpletoken',
  });
  const hash = hash64('unverified');
  pot.submitrun('alice', { player: 'alice', week_id: 20261221, score: 400, run_hash: hash });
  pot.setNow(monday + 7 * 86400);
  pot.settleweek('cron', 20261221);
  check('unverified score is not paid', pot.tokenBalance('alice') === 0 && pot.state.pot === 9500);
  pot.openweek('cron');
  check('unverified week rolls leftover pot', pot.state.pot === 9500 + 500);
}

{
  const pot = fundedWeek();
  pot.setpaused('getawaypot', true);
  throws('paused pot rejects entries', () => {
    pot.onTransfer({
      from: 'alice', to: 'getawaypot', quantity: ENTRY_FEE_UNITS,
      memo: 'entry:2026-12-21', tokenContract: 'simpletoken',
    });
  }, 'paused');
}

{
  const pot = fundedWeek();
  pot.onTransfer({
    from: 'treasury', to: 'getawaypot', quantity: 50000,
    memo: 'seed', tokenContract: 'simpletoken',
  });
  check('seed sits aside', pot.state.seed === 50000 && pot.creditOf('treasury') === 0);
  pot.setNow(monday + 7 * 86400);
  pot.settleweek('cron', 20261221);
  pot.openweek('cron');
  check('seed folds into next week', pot.state.pot === 50000);
}

const cpp = readFileSync('contracts/getawaypot/src/getawaypot.cpp', 'utf8');
const hpp = readFileSync('contracts/getawaypot/include/getawaypot.hpp', 'utf8');
check('contract keeps 95/5/0', hpp.includes('pot_percent = 95') && hpp.includes('rollover_percent = 5') && hpp.includes('dev_percent = 0'));
check('contract reserves burn config', hpp.includes('burn_percent = 0'));
check('contract rejects double init', cpp.includes('pot already initialised'));
check('contract checks entry week memo', cpp.includes('entry week does not match the open round'));
check('contract settles before payout send', cpp.indexOf('row.settled = true') < cpp.indexOf('GETAWAY weekly pot distribution'));
check('contract rolls leftover pot', cpp.includes('row.pot_balance.amount'));
check('contract uses overflow-safe mul', cpp.includes('__int128'));
check('settle remains permissionless', !cpp.includes('ACTION getawaypot::settleweek') || !/settleweek[\s\S]{0,80}require_auth/.test(cpp));

const guide = readFileSync('contracts/getawaypot/TESTNET.md', 'utf8');
check('testnet guide has no private key', !/PVT_K1_|5K[1-9A-HJ-NP-Za-km-z]{49}/.test(guide));
check('testnet guide numbered steps', guide.includes('1.') && guide.includes('faucet') && guide.includes('© 2026 Bendrover. All rights reserved.'));
check('testnet guide avoids prize wording', !/prize|income|returns/i.test(guide));

if (failed) {
  console.error(`\n${failed} pot check(s) failed`);
  process.exit(1);
}
console.log('\nall pot checks passed');
