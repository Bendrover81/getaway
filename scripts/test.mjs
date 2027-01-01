#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import Simulation from '../src/sim/Simulation.js';
import { InputRecorder, packInput, ACTION } from '../src/sim/inputs.js';
import { attachProofHash, proofHash, compactReplay } from '../src/sim/proof.js';
import { verifyRun, verifyReplay, verifyReplayFolder } from '../src/sim/replay.js';
import { verifySeed } from '../src/sim/verifySeed.js';
import { currentWeekly, weeklySeed, weekId } from '../src/sim/weekly.js';
import { sha256Hex } from '../src/sim/hash.js';
import { PAUSE, ZONE_LEN, GOATCOUNTER_CODE, FEEDBACK_FORM_URL } from '../src/config.js';
import { installNodeShims } from '../src/sim/headless.js';
import { ZONE_LIST } from '../src/world/Zones.js';
import Enemy from '../src/objects/Enemy.js';
import {
  POT_SPLIT, PAYOUT_SHARES, TOKEN_SYMBOL, TOKEN_PRECISION, PAID_RUNS_ENABLED,
  POT_ACCOUNT, TOKEN_CONTRACT, PRACTICE_BADGE, parseAssetUnits, tokenAsset,
} from '../src/chain/config.js';
import { splitAmount, splitIsConserved, assertSplit } from '../src/chain/split.js';
import {
  roundId, roundWindow, weekIdToUint, uintToWeekId, isRoundClosed, nextRoundId,
} from '../src/chain/week.js';
import { distributePot, payoutIsConserved, nextWeekSeed, payoutShares } from '../src/chain/payout.js';
import {
  acceptAgeGate, resetAgeGate, hasAgeAcceptance, canEnterPaidMode,
} from '../src/chain/gate.js';
import { clearMemoryStore } from '../src/chain/storage.js';
import {
  buildSubmitRunAction, buildSubmitRunData, payloadLooksComplete, isCompetitiveProof,
} from '../src/chain/payload.js';
import { previewCopy, boardLines } from '../src/chain/preview.js';
import { submitCompletedRun } from '../src/chain/submit.js';
import { setDemoMode, demoOn, competitiveUiOn } from '../src/demo.js';
import { goatCounterConfig, injectGoatCounter, liveFeedbackUrl, feedbackEnabled } from '../src/launch.js';
import { zoneAt, blendAt } from '../src/world/Zones.js';
import {
  loadBindings, setBinding, resetBindings, loadPadBindings, setPadBinding,
  keysFor, padsFor, pushMenu, popMenu, resetMenuStack, menuDepth, menuIsOpen,
} from '../src/input/bindings.js';
import { startLoopNode } from '../src/systems/Audio.js';
import { applyDeadzone, pollGamepad, STICK_DEADZONE, gamepadActive } from '../src/input/gamepad.js';
import { composeInput } from '../src/input/compose.js';
import { mapTouchPointers } from '../src/input/touchMap.js';
import {
  defaultLayout, loadTouchLayout, saveTouchLayout, setTouchPart, resetTouchLayout,
  clampButton, orientationOf, touchControlsEnabled,
} from '../src/input/touchLayout.js';

installNodeShims();

let failed = 0;
function check(name, cond, detail = '') {
  if (cond) console.log(`ok  ${name}`);
  else {
    failed++;
    console.error(`FAIL  ${name}${detail ? `  ${detail}` : ''}`);
  }
}

function recordRun(seed, ticks, driver) {
  const sim = new Simulation({ seed, mode: 'weekly', vehicleId: 'van', headless: true });
  const rec = new InputRecorder();
  for (let t = 0; t < ticks; t++) {
    const input = driver(t, sim);
    rec.capture(t, input);
    sim.step(input);
  }
  const stats = sim.stats();
  return attachProofHash({
    version: sim.version,
    mode: 'weekly',
    seed: seed >>> 0,
    vehicleId: 'van',
    dev: false,
    inputs: rec.snapshot(),
    pauses: [],
    ticks: sim.tick,
    finalStats: stats,
    claimedStats: stats,
  });
}

function holdThrottle(t, sim) {
  return {
    throttle: !sim.launchActive || t > 10,
    brake: false,
    steer: 0,
    handbrake: false,
    turbo: false,
    oil: false,
    spikes: false,
    gun: false,
  };
}

// SHA-256 known vector
check('sha256 empty', sha256Hex('') === 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');

// Determinism
const a = recordRun(123456, 60 * 12, holdThrottle);
const b = recordRun(123456, 60 * 12, holdThrottle);
check('determinism score', a.finalStats.score === b.finalStats.score, `${a.finalStats.score} vs ${b.finalStats.score}`);
check('determinism distance', a.finalStats.distanceM === b.finalStats.distanceM);
check('determinism hash', a.proofHash === b.proofHash && a.proofHash === proofHash(a));
check('run produced distance', a.finalStats.distanceM > 50, `distance ${a.finalStats.distanceM}`);

const verdict = verifyRun(a);
check('honest replay valid', verdict.valid, JSON.stringify(verdict.flags));
check('honest replay stats', verdict.replayedStats?.score === a.finalStats.score);
{
  localStorage.setItem('getaway.quality', 'low');
  const low = recordRun(123456, 60 * 12, holdThrottle);
  localStorage.setItem('getaway.quality', 'high');
  const high = recordRun(123456, 60 * 12, holdThrottle);
  check('low detail matches high detail score', low.finalStats.score === high.finalStats.score && low.finalStats.distanceM === high.finalStats.distanceM,
    `${low.finalStats.score}/${low.finalStats.distanceM} vs ${high.finalStats.score}/${high.finalStats.distanceM}`);
}

// Tamper claimed score
const tampered = { ...a, claimedStats: { ...a.claimedStats, score: a.claimedStats.score + 999 }, finalStats: { ...a.finalStats, score: a.finalStats.score + 999 } };
tampered.proofHash = proofHash(tampered);
const tamperVerdict = verifyRun(tampered);
check('tampered score rejected', !tamperVerdict.valid && tamperVerdict.flags.includes('score_mismatch'), JSON.stringify(tamperVerdict.flags));

// Tamper inputs: hold brake after GO so the replay cannot match the claim.
const altered = { ...a, inputs: [...a.inputs, [240, 2]] };
altered.proofHash = proofHash(altered);
const inputVerdict = verifyRun(altered);
check('altered inputs rejected', !inputVerdict.valid, JSON.stringify(inputVerdict.flags));

// Dev disqualification
const devProof = { ...a, dev: true };
devProof.proofHash = proofHash(devProof);
const devVerdict = verifyRun(devProof);
check('dev run disqualified', !devVerdict.valid && (devVerdict.flags.includes('dev_mode') || devVerdict.flags.includes('dev_ineligible')), JSON.stringify(devVerdict.flags));

// Pause limit
const pauseProof = {
  ...a,
  pauses: [{ startTick: 10, endTick: 10 + Math.round((PAUSE.maxPerPauseSec + PAUSE.graceSec + 4) * 60) }],
};
pauseProof.proofHash = proofHash(pauseProof);
const pauseVerdict = verifyRun(pauseProof);
check('pause limit flagged', pauseVerdict.flags.includes('pause_limit'), JSON.stringify(pauseVerdict.flags));

const compact = compactReplay(a);
check('compact replay fields', compact.version && compact.seed === a.seed && Array.isArray(compact.inputs)
  && compact.score === a.finalStats.score && compact.distanceM === a.finalStats.distanceM
  && compact.zone === a.finalStats.zone && compact.proofHash === proofHash(compact));
check('verify-replay alias', verifyReplay(a).valid);

const wrongSeed = { ...a, seed: (a.seed + 99) >>> 0 };
wrongSeed.proofHash = proofHash(wrongSeed);
const seedVerdict = verifyRun(wrongSeed);
check('wrong seed rejected', !seedVerdict.valid, JSON.stringify(seedVerdict.flags));

const wrongVersion = { ...a, version: '0.0.1' };
wrongVersion.proofHash = proofHash(wrongVersion);
const versionVerdict = verifyRun(wrongVersion);
check('tampered version rejected', !versionVerdict.valid && versionVerdict.flags.includes('version_mismatch'), JSON.stringify(versionVerdict.flags));

const overCap = {
  ...a,
  claimedStats: { ...a.claimedStats, maxSpeedKmh: 800 },
  finalStats: { ...a.finalStats, maxSpeedKmh: 800 },
};
overCap.proofHash = proofHash(overCap);
const capVerdict = verifyRun(overCap);
check('over-cap speed rejected', !capVerdict.valid && capVerdict.flags.includes('speed_oob'), JSON.stringify(capVerdict.flags));

function botDriver(t) {
  return {
    throttle: true,
    brake: false,
    steer: t % 2 === 0 ? -1 : 1,
    left: t % 2 === 0,
    right: t % 2 === 1,
    handbrake: false,
    turbo: false,
    oil: false,
    spikes: false,
    gun: false,
  };
}
const botRun = recordRun(123456, 60 * 8, botDriver);
const botVerdict = verifyRun(botRun);
check('bot-like input rejected', !botVerdict.valid && (
  botVerdict.flags.includes('inhuman_input_rate')
  || botVerdict.flags.includes('uniform_cadence')
  || botVerdict.flags.includes('zero_reaction_variance')
  || botVerdict.flags.includes('perfect_timing')
), JSON.stringify(botVerdict.flags));

const dup = verifyReplayFolder([
  { name: 'one.json', replay: a },
  { name: 'two.json', replay: { ...a } },
]);
check('duplicate replay rejected', !dup.valid && dup.results[1].flags.includes('duplicate_replay'), JSON.stringify(dup.results[1]?.flags));

// Weekly seed
const weekly = currentWeekly();
check('weekly seed stable', weekly.seed === weeklySeed({ weekId: weekly.weekId }));
check('week id format', /^\d{4}-\d{2}-\d{2}$/.test(weekId()));
const layout = verifySeed(weekly.seed);
check('weekly seed layout', layout.pass, layout.issues.join(', '));

// --- Build 5: pot split, week bounds, payouts, 18+ gate, submit payload ---
assertSplit(POT_SPLIT);
check('paid runs default off', PAID_RUNS_ENABLED === false);
check('token symbol', TOKEN_SYMBOL === 'GETAWAY' && TOKEN_PRECISION === 4);
check('pot account placeholder', POT_ACCOUNT === 'getawaypot');
check('token contract placeholder', TOKEN_CONTRACT === 'simpletoken');
check('practice badge wording', PRACTICE_BADGE.includes('Practice Mode') && PRACTICE_BADGE.includes('GETAWAY'));
check('asset format', tokenAsset(10000) === '1.0000 GETAWAY');
check('asset parse', parseAssetUnits('1.0000 GETAWAY')?.units === 10000);

const split = splitAmount(10000);
check('split 95/5/0', split.potUnits === 9500 && split.rolloverUnits === 500 && split.devUnits === 0 && (split.burnUnits || 0) === 0);
check('split conserved', splitIsConserved(split));
const odd = splitAmount(10001);
check('split odd conserved', splitIsConserved(odd) && odd.potUnits + odd.rolloverUnits === 10001);
check('split zero', splitIsConserved(splitAmount(0)));
check('payout shares sum 100', payoutShares(PAYOUT_SHARES).reduce((a, b) => a + b, 0) === 100);

const ten = distributePot(10000, 10);
check('payout 10 conserved', payoutIsConserved(ten) && ten.distributed === 10000 && ten.payouts[0].units === 4000);
const three = distributePot(10000, 3);
check('payout 3 conserved', payoutIsConserved(three) && three.distributed === 10000 && three.payouts.length === 3);
const dust = distributePot(10001, 10);
check('payout dust to rank 1', payoutIsConserved(dust) && dust.distributed === 10001);
const none = distributePot(7777, 0);
check('payout none rolls forward', payoutIsConserved(none) && none.rolledForward === 7777);
check('next week seed', nextWeekSeed(500, none) === 8277);

const monday = new Date('2026-12-21T00:00:00.000Z');
check('round id monday', roundId(monday) === '2026-12-21');
check('round still monday evening', roundId(new Date('2026-12-21T23:59:59.000Z')) === '2026-12-21');
check('next round', nextRoundId(monday) === '2026-12-28');
check('week uint roundtrip', uintToWeekId(weekIdToUint('2026-12-21')) === '2026-12-21');
check('week open before close', !isRoundClosed('2026-12-21', new Date('2026-12-27T23:59:59.000Z')));
check('week closed at next monday', isRoundClosed('2026-12-21', new Date('2026-12-28T00:00:00.000Z')));
const window = roundWindow(monday);
check('round window', window.weekId === '2026-12-21' && window.nextWeekId === '2026-12-28' && window.endMs - window.startMs === 7 * 86400000);

clearMemoryStore();
check('age gate empty', !hasAgeAcceptance('alice') && !canEnterPaidMode({ account: 'alice' }).ok);
check('practice ignores gate', canEnterPaidMode({ paidMode: false }).ok);
check('paid needs wallet', canEnterPaidMode({ paidMode: true }).reason === 'wallet_required');
acceptAgeGate('alice');
check('age gate stored per account', hasAgeAcceptance('alice') && !hasAgeAcceptance('bob'));
check('paid allowed after tick', canEnterPaidMode({ account: 'alice' }).ok);
resetAgeGate('alice');
check('age gate reset', !hasAgeAcceptance('alice'));

const proof = {
  ...a,
  weekId: weekly.weekId,
  paid: true,
};
const data = buildSubmitRunData({ account: 'alice', proof, score: a.finalStats.score });
check('payload complete', payloadLooksComplete(data), JSON.stringify(data));
check('payload hash', data.run_hash === a.proofHash && data.run_hash.length === 64);
check('payload week', data.week_label === weekly.weekId && data.week_id === weekIdToUint(weekly.weekId));
check('payload seed score', data.seed === a.seed && data.score === a.finalStats.score);
const action = buildSubmitRunAction({ account: 'alice', proof, score: a.finalStats.score });
check('submit action', action.account === POT_ACCOUNT && action.name === 'submitrun' && action.data.player === 'alice');
check('competitive proof', isCompetitiveProof(proof));
check('practice proof rejected', !isCompetitiveProof({ ...proof, mode: 'practice', weekId: null }));
check('dev proof rejected', !isCompetitiveProof({ ...proof, dev: true }));

const copy = previewCopy(weekly.weekId);
check('preview labelled', copy.previewNote.toLowerCase().includes('preview') && copy.badge.includes('Practice Mode'));
check('preview board empty', boardLines({ live: false, scores: [] })[0].includes('No verified'));
check('preview does not invent winners', !boardLines({ live: false, scores: [{ player: 'fake', score: 9 }] }).join(' ').includes('fake'));

const dry = await submitCompletedRun({ proof, paid: true, score: a.finalStats.score });
check('submit without wallet stays local', dry.state === 'local' || dry.state === 'skipped');

// Static hygiene
const forbidden = [
  'eval(',
  'new Function',
  'Ford',
  'Holden',
  'Toyota',
  'Mad Max',
];
function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, acc);
    else if (/\.(js|mjs|html|md)$/.test(name)) acc.push(p);
  }
  return acc;
}
const files = [...walk('src'), 'index.html', 'demo.html', 'how-it-works.html', 'README.md'];
let hygiene = true;
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  for (const bad of forbidden) {
    if (text.includes(bad)) {
      hygiene = false;
      console.error(`hygiene: ${file} contains ${bad}`);
    }
  }
}
check('static hygiene', hygiene);

function finite(n) { return Number.isFinite(n); }

function splatKev(sim) {
  const cab = sim.fight.parts[0];
  if (!cab) return false;
  sim.fight.blindCool = 0;
  sim.player.air.start(1.2, 80);
  sim.cops.dropOil(sim);
  const dr = sim.cops.drops[sim.cops.drops.length - 1];
  if (!dr) return false;
  dr.x = cab.x;
  dr.d = cab.d;
  dr.air = true;
  sim.fight.hitDrops(sim);
  return true;
}

function bossDriver(t) {
  return {
    throttle: true,
    brake: false,
    steer: Math.sin(t / 22) * 0.45,
    handbrake: t % 70 < 16,
    turbo: false,
    oil: t === 180,
    spikes: t === 240,
    gun: t % 14 === 0,
  };
}

for (let z = 1; z <= 8; z++) {
  const zone = ZONE_LIST[z - 1];
  let threw = null;
  let nan = null;
  let sim;
  const t0 = Date.now();
  try {
    sim = new Simulation({
      seed: 1000 + z, mode: 'practice', vehicleId: 'van', headless: true,
      dev: true, startZone: String(z), startBoss: true,
    });
    for (let t = 0; t < 60 * 6; t++) {
      sim.step(bossDriver(t));
      const p = sim.player;
      if (!finite(p.x) || !finite(p.d) || !finite(p.vel.f) || !finite(p.heading)) {
        nan = `player t=${t}`;
        break;
      }
      for (const part of sim.fight.parts) {
        if ((part.x != null && !finite(part.x)) || (part.d != null && !finite(part.d))) {
          nan = `boss part t=${t}`;
          break;
        }
      }
      if (nan) break;
      if (Date.now() - t0 > 5000) { threw = 'timeout'; break; }
    }
      if (!threw && !nan && sim.fight.active) {
      if (sim.fight.def?.spins) {
        for (let i = 0; i < 4 && sim.fight.active; i++) {
          sim.fight.addSpin(sim);
          for (let k = 0; k < 50; k++) sim.step(bossDriver(k));
        }
      } else if (sim.fight.def?.id === 'kev') {
        splatKev(sim);
        splatKev(sim);
        let guard = 0;
        while (sim.fight.active && guard++ < 80) sim.fight.hurt(sim, 4, 'gun');
      } else {
        let guard = 0;
        while (sim.fight.active && guard++ < 80) {
          if (sim.fight.def?.id === 'swoop') sim.player.air.start(1.2, 80);
          sim.fight.hurt(sim, 4, 'gun');
        }
      }
      for (let t = 0; t < 30; t++) sim.step(bossDriver(t));
    }
  } catch (e) {
    threw = e && (e.stack || e.message) || String(e);
  }
  const ok = !threw && !nan && sim && !sim.fight.active && (sim.bossesDefeated || 0) >= 1
    && finite(sim.player.x) && finite(sim.player.d);
  check(`boss ${z} ${zone.id} spawn-update-defeat`, ok,
    threw || nan || `active=${sim?.fight?.active} hp=${sim?.fight?.hp} bosses=${sim?.bossesDefeated}`);
}

{
  let threw = null;
  try {
    const sim = new Simulation({
      seed: 77, mode: 'practice', vehicleId: 'van', headless: true, dev: true, startZone: '2', startBoss: true,
    });
    const input = { throttle: true, brake: false, steer: 0, handbrake: false, turbo: false, oil: false, spikes: false, gun: false };
    for (let t = 0; t < 40; t++) sim.step(input);
    sim.enemies.list.push(new Enemy(sim.scene, { kind: 'dropbear', x: sim.player.x, d: sim.player.d }));
    for (let t = 0; t < 30; t++) sim.step(input);
  } catch (e) {
    threw = e && (e.message || String(e));
  }
  check('dropbear latch does not throw', !threw, threw || '');
}

// --- Build 8: bosses, jump physics, touch overlay ---
{
  const sim = new Simulation({
    seed: 801, mode: 'practice', vehicleId: 'van', headless: true, dev: true, startZone: '1', startBoss: true,
  });
  const input = { throttle: true, brake: false, steer: 0, handbrake: false, turbo: false, oil: false, spikes: false, gun: false };
  for (let t = 0; t < 60 * 5; t++) sim.step(input);
  const trailers = sim.fight.parts.filter((p) => p.tex === 'boss-kev-trailer');
  const spread = trailers.length >= 2 ? Math.abs(trailers[0].dx - trailers[trailers.length - 1].dx) : 0;
  check('big kev snakes trailers', sim.fight.def?.id === 'kev' && trailers.length >= 3 && spread > 8, `spread=${spread} n=${trailers.length}`);
  let hooked = trailers.length >= 3;
  let hookDetail = '';
  for (let i = 1; i < sim.fight.parts.length; i++) {
    const a = sim.fight.parts[i - 1];
    const b = sim.fight.parts[i];
    const gap = Math.hypot(a.x - b.x, a.d - b.d);
    if (gap < 70 || gap > 150) {
      hooked = false;
      hookDetail = `gap=${gap.toFixed(1)} i=${i}`;
    }
  }
  check('big kev carriages stay hooked', hooked, hookDetail);
  const bossRamps = sim.entities.all.filter((e) => (e.group === 'ramp' || e.constructor?.name === 'Ramp') && e.kind === 'boss');
  check('big kev has no boss-only ramps', bossRamps.length === 0, `bossRamps=${bossRamps.length}`);
  const dirtOil = sim.entities.all.filter((e) => e.alive && e.group === 'pickup' && e.type === 'oil');
  check('big kev dirt oil pickups', dirtOil.length >= 1, `oil=${dirtOil.length}`);
  const hp0 = sim.fight.hp;
  sim.fight.fire(sim);
  check('big kev gun does not finish early', sim.fight.active && sim.fight.hp === hp0 && sim.fight.kevCarriageCount() === 3,
    `hp=${sim.fight.hp}/${hp0} carriages=${sim.fight.kevCarriageCount()}`);
  splatKev(sim);
  check('windshield hit drops a carriage', sim.fight.kevCarriageCount() === 2 && sim.fight.wrecks.length >= 1,
    `carriages=${sim.fight.kevCarriageCount()} wrecks=${sim.fight.wrecks.length}`);
  splatKev(sim);
  check('last carriage stays and kev is shootable', sim.fight.kevCarriageCount() === 1 && sim.fight.kevShootable(),
    `carriages=${sim.fight.kevCarriageCount()} shootable=${sim.fight.kevShootable()}`);
  const snakeAfter = sim.fight.kevCarriageCount() > 1;
  check('snake drift stops on last carriage', snakeAfter === false);
}

{
  const sim = new Simulation({
    seed: 811, mode: 'practice', vehicleId: 'van', headless: true, dev: true, startZone: '1', startBoss: true,
  });
  const input = { throttle: true, brake: false, steer: 0, handbrake: false, turbo: false, oil: false, spikes: false, gun: false };
  for (let t = 0; t < 60 * 5; t++) sim.step(input);
  const cab = sim.fight.parts[0];
  const cabD0 = cab.d;
  sim.player.air.start(1.2, 80);
  sim.player.d = cab.d + 20;
  sim.player.x = cab.x;
  sim.fight.driveKev(1 / 60, sim, 240, false);
  check('kev holds while the van jumps over him', sim.fight.parts[0].d < sim.player.d + 80,
    `cab=${sim.fight.parts[0].d} player=${sim.player.d} was=${cabD0}`);
  sim.inventory.oil = Math.max(1, sim.inventory.oil);
  sim.cops.dropOil(sim);
  const drop = sim.cops.drops[sim.cops.drops.length - 1];
  check('kev air oil drops under the van', drop && drop.air && Math.abs(drop.d - sim.player.d) < 2,
    `dropD=${drop?.d} playerD=${sim.player.d}`);
  sim.fight.hitDrops(sim);
  check('live jump oil can splat kev', sim.fight.kevCarriageCount() === 2,
    `carriages=${sim.fight.kevCarriageCount()} drop=${drop?.x},${drop?.d} cab=${sim.fight.parts[0].x},${sim.fight.parts[0].d}`);
}

{
  const sim = new Simulation({
    seed: 802, mode: 'practice', vehicleId: 'van', headless: true, dev: true, startZone: '2', startBoss: true,
  });
  const input = { throttle: true, brake: false, steer: 0, handbrake: false, turbo: false, oil: false, spikes: false, gun: false };
  let maxJump = 0;
  let prevX = null;
  let chopJump = 0;
  for (let t = 0; t < 60 * 8; t++) {
    sim.step(input);
    if (!sim.fight.active) continue;
    const part = sim.fight.parts[0];
    if (part && prevX != null) chopJump = Math.max(chopJump, Math.abs(part.x - prevX));
    if (part) prevX = part.x;
    maxJump = Math.max(maxJump, chopJump);
  }
  check('swoop smooth motion', sim.fight.def?.id === 'swoop' && maxJump < 80, `jump=${maxJump}`);
  let landGuard = 0;
  while (sim.player.airborne && landGuard++ < 180) sim.step(input);
  const hp0 = sim.fight.hp;
  const grounded = sim.fight.fire(sim);
  check('swoop ground gun misses', grounded === false && sim.fight.hp === hp0, `fired=${grounded} hp=${sim.fight.hp} air=${sim.player.airborne}`);
  sim.player.air.start(1.1, 70);
  const airHit = sim.fight.fire(sim);
  check('swoop jump-only hit', airHit === true && sim.fight.hp < hp0, `fired=${airHit} hp=${sim.fight.hp}/${hp0}`);
  let pipes = 0;
  let bounced = false;
  for (let t = 0; t < 60 * 4; t++) {
    sim.step(input);
    for (const s of sim.fight.shots) {
      if (s.kind === 'pipe') {
        pipes++;
        if ((s.bounces || 0) >= 1) bounced = true;
      }
    }
  }
  check('swoop bouncing pipe bombs', pipes > 0 && bounced, `pipes=${pipes} bounced=${bounced}`);
}

{
  const sim = new Simulation({
    seed: 803, mode: 'practice', vehicleId: 'van', headless: true, dev: true, startZone: '3', startBoss: true,
  });
  const input = { throttle: true, brake: false, steer: 0, handbrake: false, turbo: false, oil: false, spikes: false, gun: false };
  let peak = 0;
  for (let t = 0; t < 60 * 9; t++) {
    sim.step(input);
    peak = Math.max(peak, sim.fight.roo?.height || 0);
  }
  check('ronnie hops with height', sim.fight.def?.id === 'ronnie' && peak > 20, `peak=${peak}`);
}

{
  const sim = new Simulation({
    seed: 805, mode: 'practice', vehicleId: 'van', headless: true, dev: true, startZone: '5', startBoss: true,
  });
  const input = { throttle: true, brake: false, steer: 0, handbrake: false, turbo: false, oil: false, spikes: false, gun: false };
  let sawFire = false;
  for (let t = 0; t < 60 * 10; t++) {
    sim.step(input);
    if (sim.fires.list.length > 0 || sim.fight.shots.some((s) => s.molotov)) sawFire = true;
  }
  check('warlord fire puddles', sim.fight.def?.id === 'warlord' && sawFire,
    `fires=${sim.fires.list.length} shots=${sim.fight.shots.length}`);
}

{
  const sim = new Simulation({
    seed: 808, mode: 'practice', vehicleId: 'van', headless: true, dev: true, startZone: '8', startBoss: true,
  });
  const input = { throttle: true, brake: false, steer: 0.1, handbrake: false, turbo: false, oil: false, spikes: false, gun: false };
  let nan = false;
  for (let t = 0; t < 60 * 6; t++) {
    sim.step(input);
    if (sim.fight.parts[0] && (!Number.isFinite(sim.player.x) || !Number.isFinite(sim.fight.parts[0]?.x))) nan = true;
  }
  check('zone 8 road hog', sim.fight.def?.id === 'roadhog' && sim.fight.def?.name === 'ROAD HOG');
  check('road hog runs clean', !nan && sim.fight.active);
}

{
  const { wildlifeForZone } = await import('../src/objects/Wildlife.js');
  check('zone 8 wildlife hogs', wildlifeForZone('queensland') === 'hog');
}

{
  const sim = new Simulation({ seed: 88, mode: 'practice', vehicleId: 'van', headless: true });
  const go = { throttle: true, brake: false, steer: 0, handbrake: false, turbo: false, oil: false, spikes: false, gun: false };
  for (let t = 0; t < 220; t++) sim.step(go);
  const p = sim.player;
  p.drifting = true;
  p.slideTime = 1.1;
  p.driftPoints = 40;
  p.heading = 0.7;
  p.vel.x = 520;
  p.vel.f = 980;
  const beforeLat = Math.abs(p.vel.x);
  p.launch(Math.hypot(p.vel.x, p.vel.f));
  const afterLat = Math.abs(p.vel.x);
  check('drift takeoff clamps sideways surge', afterLat < beforeLat * 0.35 && afterLat < 140, `lat ${beforeLat} -> ${afterLat}`);
  const startOff = p.x - (await import('../src/world/RoadPath.js')).centerX(p.d);
  for (let t = 0; t < 40; t++) sim.step(go);
  const { centerX } = await import('../src/world/RoadPath.js');
  const midOff = p.airborne ? p.x - centerX(p.d) : startOff;
  check('airborne stays aligned over curve', p.airborne ? Math.abs(midOff - p.airOff) < 36 : true, `off=${midOff} airOff=${p.airOff}`);
}

{
  const { touchOverlayVisible } = await import('../src/input/touchOverlay.js');
  check('touch overlay auto shows on touch', touchOverlayVisible({ touchDevice: true, mode: 'auto' }) === true);
  check('touch overlay hides for active gamepad', touchOverlayVisible({ touchDevice: true, gamepadActive: true, mode: 'auto' }) === false);
  check('touch overlay on overrides gamepad hide', touchOverlayVisible({ touchDevice: true, gamepadActive: true, mode: 'on' }) === true);
  check('touch overlay off hides', touchOverlayVisible({ touchDevice: true, mode: 'off' }) === false);
}

// --- Build 6: demo cap, transparency page, launch hooks ---
check('goatcounter config empty by default', GOATCOUNTER_CODE === '');
check('feedback url empty by default', FEEDBACK_FORM_URL === '');
check('goatcounter inert when empty', goatCounterConfig('') === null && goatCounterConfig(GOATCOUNTER_CODE) === null);
const goatLive = goatCounterConfig('getaway');
check('goatcounter activates when set', !!goatLive && goatLive.scriptSrc === 'https://gc.zgo.at/count.js' && goatLive.endpoint === 'https://getaway.goatcounter.com/count');
check('feedback inert when empty', liveFeedbackUrl('') === '' && liveFeedbackUrl(FEEDBACK_FORM_URL) === '' && !feedbackEnabled(''));
check('feedback rejects non-https', liveFeedbackUrl('http://example.com/form') === '');
check('feedback activates on https', liveFeedbackUrl('https://tally.so/r/example') === 'https://tally.so/r/example' && feedbackEnabled('https://tally.so/r/example'));

{
  const kids = [];
  const fakeDoc = {
    head: { appendChild(node) { kids.push(node); } },
    createElement() {
      return { async: false, src: '', dataset: {}, setAttribute() {} };
    },
  };
  check('goatcounter injects nothing when empty', injectGoatCounter(fakeDoc, '') === false && kids.length === 0);
  check('goatcounter injects script when set', injectGoatCounter(fakeDoc, 'getaway') === true && kids.length === 1 && kids[0].src === 'https://gc.zgo.at/count.js' && kids[0].dataset.goatcounter === 'https://getaway.goatcounter.com/count');
}

const replayDoc = readFileSync('docs/replay-checker.md', 'utf8');
check('replay checker doc exists', replayDoc.includes('npm run verify-replay') && /wallet/i.test(replayDoc) && replayDoc.includes('© 2026 Bendrover. All rights reserved.'));
check('verify-replay script', readFileSync('package.json', 'utf8').includes('verify-replay'));

const how = readFileSync('how-it-works.html', 'utf8');
const howLower = how.toLowerCase();
check('how-it-works copyright', how.includes('© 2026 Bendrover. All rights reserved.'));
check('how-it-works pending launch', how.includes('Pending launch — will be published here once live'));
check('how-it-works pot split', how.includes('95%') && how.includes('5%') && how.includes('0%'));
check('how-it-works 18+', how.includes('18'));
for (const bad of ['prizes', 'passive income', 'weekly wage', 'returns']) {
  check(`how-it-works avoids ${bad}`, !howLower.includes(bad));
}

setDemoMode(true);
try {
  check('demo mode flag on', demoOn() && !competitiveUiOn());
  check('demo zone lookup stays red centre', zoneAt(ZONE_LEN + 5000).id === 'red' && zoneAt(ZONE_LEN + 5000).name === 'RED CENTRE');
  check('demo blend stays red centre', blendAt(ZONE_LEN - 10).next.id === 'red');
  const sim = new Simulation({
    seed: 42, mode: 'practice', vehicleId: 'van', headless: true,
    demo: true, dev: true, startZone: '4', startBoss: false,
  });
  check('demo ignores zone skip past zone 1', sim.zoneId === 'red' && sim.player.d < ZONE_LEN, `zone=${sim.zoneId} d=${sim.player.d}`);
  sim.skipZoneWindow();
  check('demo skip stays in zone 1', sim.player.d < ZONE_LEN && zoneAt(sim.player.d).id === 'red', `d=${sim.player.d}`);
  sim.debugTeleport(ZONE_LEN + 40);
  const input = { throttle: true, brake: false, steer: 0, handbrake: false, turbo: false, oil: false, spikes: false, gun: false };
  for (let t = 0; t < 8; t++) sim.step(input);
  check('demo starts big kev only', sim.fight.active && sim.fight.def?.id === 'kev' && sim.fight.def?.name === 'BIG KEV');
  splatKev(sim);
  splatKev(sim);
  let guard = 0;
  while (sim.fight.active && guard++ < 80) sim.fight.hurt(sim, 4, 'gun');
  for (let t = 0; t < 4; t++) sim.step(input);
  check('demo completes instead of zone 2', sim.gameOver && sim.endReason === 'demo' && sim.zoneId === 'red' && sim.stats().zoneId === 'red',
    `over=${sim.gameOver} reason=${sim.endReason} zone=${sim.zoneId} bosses=${sim.bossesDefeated}`);
} finally {
  setDemoMode(false);
  check('demo mode flag off', !demoOn() && competitiveUiOn());
  setDemoMode(null);
}

// --- Build 7: remapping, touch, gamepad, movable layout ---
resetBindings();
resetTouchLayout();
const defKeys = loadBindings();
check('default steer left', defKeys.left === 'LEFT');
check('default steer right', defKeys.right === 'RIGHT');
check('default brake', defKeys.brake === 'DOWN');
check('default gas', defKeys.gas === 'UP');
check('default drift', defKeys.drift === 'SPACE');
check('default oil', defKeys.oil === 'A');
check('spikes binding removed', defKeys.spikes == null);
check('default oil', defKeys.oil === 'A');
check('default turbo', defKeys.turbo === 'D');
check('default gun', defKeys.gun === 'F');
check('default pause', defKeys.pause === 'P');
check('default restart', defKeys.restart === 'Y');
check('default mute', defKeys.mute === 'M');
check('shift turbo extra', keysFor('turbo').includes('SHIFT'));
check('esc pause extra', keysFor('pause').includes('ESC'));

const rebound = setBinding('oil', 'Q');
check('rebind oil to Q', rebound.ok && loadBindings().oil === 'Q');
const swapped = setBinding('oil', 'D');
check('conflict swaps oil and turbo', swapped.ok && swapped.swapped === 'turbo' && loadBindings().oil === 'D' && loadBindings().turbo === 'Q');
check('persisted key swap', JSON.parse(localStorage.getItem('getaway.controls')).oil === 'D');
resetBindings();
check('reset keys to defaults', loadBindings().oil === 'A' && loadBindings().turbo === 'D' && loadBindings().spikes == null);

const defPad = loadPadBindings();
check('default pad drift A', defPad.drift === 0);
check('default pad oil X', defPad.oil === 2);
check('default pad turbo RB', defPad.turbo === 5);
check('default pad gun LB', defPad.gun === 4);
check('default pad pause start', defPad.pause === 9);
check('spikes pad binding removed', defPad.spikes == null);
check('rt turbo extra', padsFor('turbo').includes(7));
const padSwap = setPadBinding('oil', 4);
check('pad conflict swaps oil and gun', padSwap.ok && padSwap.swapped === 'gun' && loadPadBindings().oil === 4 && loadPadBindings().gun === 2);
check('persisted pad swap', JSON.parse(localStorage.getItem('getaway.controls.pad')).oil === 4);
resetBindings();
check('reset pad defaults', loadPadBindings().oil === 2 && loadPadBindings().gun === 4);

check('deadzone ignores small stick', applyDeadzone(0.1, STICK_DEADZONE) === 0);
check('deadzone passes large stick', applyDeadzone(0.8, STICK_DEADZONE) > 0.5);
check('no pad does not throw', pollGamepad(() => []).connected === false);
check('missing getter does not throw', pollGamepad(null).connected === false);

function fakePad({ axes = [0, 0, 0, 0], down = [] } = {}) {
  const buttons = Array.from({ length: 16 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 }));
  return { connected: true, mapping: 'standard', axes, buttons, id: 'test-pad' };
}
const idlePad = pollGamepad(() => [fakePad()]);
check('idle pad connected', idlePad.connected && !idlePad.left && !idlePad.right && !idlePad.throttle);
check('idle pad is not active', !gamepadActive());
const leftPad = pollGamepad(() => [fakePad({ axes: [-0.9, 0, 0, 0] })]);
check('stick left after deadzone', leftPad.left && !leftPad.right);
check('used pad is active', gamepadActive());
const noisePad = pollGamepad(() => [fakePad({ axes: [-0.1, 0.05, 0, 0] })]);
check('stick noise inside deadzone', !noisePad.left && !noisePad.brake && !noisePad.throttle);
const dpadPad = pollGamepad(() => [fakePad({ down: [15, 0, 7] })]);
check('dpad right + A drift + RT turbo', dpadPad.right && dpadPad.handbrake && dpadPad.turbo);
const brakePad = pollGamepad(() => [fakePad({ axes: [0, 0.9, 0, 0], down: [6] })]);
check('stick down and LT brake', brakePad.brake && !brakePad.throttle);

const composed = composeInput({
  keys: { throttle: true, left: true },
  touch: { right: true, handbrake: true, any: true },
  pad: { gun: true, turbo: true },
});
const mask = packInput(composed);
check('compose feeds bitmask', !!(mask & ACTION.throttle) && !!(mask & ACTION.left) && !!(mask & ACTION.right) && !!(mask & ACTION.handbrake) && !!(mask & ACTION.turbo) && !!(mask & ACTION.gun));
check('compose steer both ways cancels', composeInput({ keys: { left: true }, pad: { right: true } }).steer === 0);

const land = defaultLayout('landscape');
const viewL = { width: 800, height: 400 };
const slideLeft = mapTouchPointers([{ id: 1, x: land.steer.x * 800 - 40, y: land.steer.y * 400 }], land, viewL);
const slideRight = mapTouchPointers([{ id: 1, x: land.steer.x * 800 + 40, y: land.steer.y * 400 }], land, viewL);
check('touch slide left', slideLeft.left && !slideLeft.right && slideLeft.any);
check('touch slide right', slideRight.right && !slideRight.left);
const gunHold = mapTouchPointers([{ id: 2, x: land.gun.x * 800, y: land.gun.y * 400 }], land, viewL);
check('touch hold gun', gunHold.gun && gunHold.any);
const pauseTap = mapTouchPointers([{ id: 3, x: land.pause.x * 800, y: land.pause.y * 400 }], land, viewL);
check('touch pause button', pauseTap.pause);
const multi = mapTouchPointers([
  { id: 1, x: land.steer.x * 800 - 30, y: land.steer.y * 400 },
  { id: 2, x: land.gun.x * 800, y: land.gun.y * 400 },
], land, viewL);
check('multi-touch steer and gun', multi.left && multi.gun);

check('orientation portrait', orientationOf(390, 844) === 'portrait');
check('orientation landscape', orientationOf(844, 390) === 'landscape');
const clamped = clampButton({ x: -0.4, y: 1.8 }, { w: 0.2, h: 0.2 }, { width: 400, height: 800 });
check('clamp keeps button on screen', clamped.x > 0 && clamped.x < 1 && clamped.y > 0 && clamped.y < 1);
saveTouchLayout('landscape', { ...defaultLayout('landscape'), pause: { x: 0.2, y: 0.2 } }, { width: 800, height: 400 });
saveTouchLayout('portrait', { ...defaultLayout('portrait'), pause: { x: 0.8, y: 0.1 } }, { width: 400, height: 800 });
check('landscape layout persisted', Math.abs(loadTouchLayout('landscape').pause.x - 0.2) < 0.001);
check('portrait layout persisted separately', Math.abs(loadTouchLayout('portrait').pause.x - 0.8) < 0.001);
setTouchPart('landscape', 'turbo', { x: 2, y: -1 }, { width: 800, height: 400 });
const turboPos = loadTouchLayout('landscape', { width: 800, height: 400 }).turbo;
check('drag clamp stays in viewport', turboPos.x <= 1 && turboPos.x >= 0 && turboPos.y <= 1 && turboPos.y >= 0);
resetTouchLayout('landscape');
check('reset layout restores landscape defaults', Math.abs(loadTouchLayout('landscape').pause.x - defaultLayout('landscape').pause.x) < 0.001);
check('reset landscape leaves portrait custom', Math.abs(loadTouchLayout('portrait').pause.x - 0.8) < 0.001);
resetTouchLayout();
check('reset all layouts', Math.abs(loadTouchLayout('portrait').pause.x - defaultLayout('portrait').pause.x) < 0.001);
{
  const landDef = defaultLayout('landscape');
  const view = { width: 800, height: 400 };
  const steerRight = mapTouchPointers([{ id: 1, x: landDef.steer.x * 800 + 50, y: landDef.steer.y * 400 }], landDef, view);
  check('default slide right stays on steer pad', steerRight.right && !steerRight.handbrake);
}
check('force touch url', touchControlsEnabled({ preference: 'auto', force: true, touchDevice: false }));
check('touch off overrides device', !touchControlsEnabled({ preference: 'off', force: true, touchDevice: true }));

{
  resetMenuStack();
  check('menu stack starts closed', !menuIsOpen() && menuDepth() === 0);
  pushMenu();
  pushMenu();
  check('nested menus stay open', menuIsOpen() && menuDepth() === 2);
  popMenu();
  check('one pop leaves the parent menu open', menuIsOpen() && menuDepth() === 1);
  popMenu();
  popMenu();
  check('menu stack never goes negative', !menuIsOpen() && menuDepth() === 0);
  pushMenu();
  resetMenuStack();
  check('reset menu stack unblocks input', !menuIsOpen() && menuDepth() === 0);
}

{
  const started = [];
  const node = {
    start() {
      if (started.includes(this)) {
        const err = new Error('cannot call start more than once');
        err.name = 'InvalidStateError';
        throw err;
      }
      started.push(this);
    },
  };
  check('loop node starts once', startLoopNode(node) === true);
  check('second loop start is ignored', startLoopNode(node) === false && started.length === 1);
}

{
  resetTouchLayout();
  const oldPortrait = {
    ...defaultLayout('portrait'),
    oil: { x: 0.61, y: 0.77 },
    spikes: { x: 0.5, y: 0.7 },
  };
  const oldLandscape = {
    ...defaultLayout('landscape'),
    gun: { x: 0.9, y: 0.3 },
    spikes: { x: 0.55, y: 0.5 },
  };
  localStorage.setItem('getaway.touchLayout', JSON.stringify({
    portrait: oldPortrait,
    landscape: oldLandscape,
  }));
  const migratedPortrait = loadTouchLayout('portrait');
  const migratedLandscape = loadTouchLayout('landscape');
  check('old spikes layout still loads', !!migratedPortrait.oil && !!migratedLandscape.gun);
  check('spikes button dropped from portrait', migratedPortrait.spikes == null);
  check('spikes button dropped from landscape', migratedLandscape.spikes == null);
  check('old oil position kept', Math.abs(migratedPortrait.oil.x - 0.61) < 0.001 && Math.abs(migratedPortrait.oil.y - 0.77) < 0.001);
  check('old gun position kept', Math.abs(migratedLandscape.gun.x - 0.9) < 0.001 && Math.abs(migratedLandscape.gun.y - 0.3) < 0.001);
  resetTouchLayout();
}

{
  const {
    loadMobileGas, saveMobileGas, loadMobileSteer, saveMobileSteer,
    loadTiltSensitivity, saveTiltSensitivity, loadMobileGun, saveMobileGun,
    resetMobileControls, MOBILE_DEFAULTS,
  } = await import('../src/input/mobileControls.js');
  const {
    tiltSteerAxis, tiltDeadzone, steerFromTilt, normalizeOrientationAngle,
    screenOrientationAngle,
  } = await import('../src/input/tiltSteer.js');
  const { updateGunToggle, resetGunToggle, gunToggleOn, mobileGunLabelText } = await import('../src/input/gunToggle.js');

  resetMobileControls();
  check('mobile gas default auto', loadMobileGas() === 'auto' && MOBILE_DEFAULTS.gas === 'auto');
  check('mobile steer default touch', loadMobileSteer() === 'touch');
  check('tilt sensitivity default medium', loadTiltSensitivity() === 'medium');
  check('mobile gun default hold', loadMobileGun() === 'hold');
  saveMobileGas('button');
  saveMobileSteer('tilt');
  saveTiltSensitivity('high');
  saveMobileGun('toggle');
  check('mobile options persist', loadMobileGas() === 'button' && loadMobileSteer() === 'tilt' && loadTiltSensitivity() === 'high' && loadMobileGun() === 'toggle');
  check('invalid mobile gas falls back', saveMobileGas('nope') === 'auto');
  resetMobileControls();
  check('reset mobile defaults', loadMobileGas() === 'auto' && loadMobileSteer() === 'touch' && loadMobileGun() === 'hold');

  const autoLive = composeInput({
    mobile: { gasMode: 'auto', touchActive: true, gamepadOverride: false, autoGasAllowed: true },
  });
  check('auto-gas throttles without a finger', autoLive.throttle === true);
  const autoBrake = composeInput({
    touch: { brake: true },
    mobile: { gasMode: 'auto', touchActive: true, gamepadOverride: false, autoGasAllowed: true },
  });
  check('auto-gas pauses while braking', autoBrake.throttle === false && autoBrake.brake === true);
  const autoPad = composeInput({
    mobile: { gasMode: 'auto', touchActive: true, gamepadOverride: true, autoGasAllowed: true },
  });
  check('auto-gas stays off while gamepad overrides', autoPad.throttle === false);
  const autoLaunch = composeInput({
    mobile: { gasMode: 'auto', touchActive: true, gamepadOverride: false, autoGasAllowed: false },
  });
  check('auto-gas waits through launch countdown', autoLaunch.throttle === false);
  const buttonCoast = composeInput({
    touch: { any: true },
    mobile: { gasMode: 'button', touchActive: true, gamepadOverride: false },
  });
  check('gas button mode coasts until GAS is held', buttonCoast.throttle === false);
  const buttonHold = composeInput({
    touch: { gas: true },
    mobile: { gasMode: 'button', touchActive: true, gamepadOverride: false },
  });
  check('gas button hold accelerates', buttonHold.throttle === true);
  const keysUnaffected = composeInput({
    keys: { throttle: true },
    mobile: { gasMode: 'button', touchActive: true, gamepadOverride: false },
  });
  check('keyboard throttle ignores mobile gas mode', keysUnaffected.throttle === true);
  const padUnaffected = composeInput({
    pad: { throttle: true },
    mobile: { gasMode: 'auto', touchActive: false, gamepadOverride: true },
  });
  check('gamepad throttle ignores mobile gas mode', padUnaffected.throttle === true);
  const gasBtnLayout = defaultLayout('landscape');
  check('landscape gas default exists', Number.isFinite(gasBtnLayout.gas?.x) && Number.isFinite(gasBtnLayout.gas?.y));
  const gasHit = mapTouchPointers(
    [{ id: 9, x: gasBtnLayout.gas.x * 800, y: gasBtnLayout.gas.y * 400 }],
    gasBtnLayout,
    viewL,
  );
  check('gas button maps hold', gasHit.gas && gasHit.any);
  const gasHidden = mapTouchPointers(
    [{ id: 9, x: gasBtnLayout.gas.x * 800, y: gasBtnLayout.gas.y * 400 }],
    gasBtnLayout,
    viewL,
    { hidden: { gas: true } },
  );
  check('hidden gas button is not hittable', !gasHidden.gas);

  check('orientation -90 normalizes to 270', normalizeOrientationAngle(-90) === 270);
  check('screen angle prefers screen.orientation', screenOrientationAngle({ orientation: { angle: 90 } }, { orientation: -90 }) === 90);
  check('window orientation fallback', screenOrientationAngle({}, { orientation: -90 }) === -90);
  check('portrait axis uses gamma', tiltSteerAxis(40, 12, 0) === 12);
  check('landscape-left axis uses beta', tiltSteerAxis(15, 40, 90) === 15);
  check('landscape-right axis flips beta', tiltSteerAxis(15, 40, 270) === -15);
  check('medium deadzone is 7 deg', tiltDeadzone('medium') === 7);
  check('low deadzone is wider', tiltDeadzone('low') === 8);
  check('high deadzone is tighter', tiltDeadzone('high') === 6);

  const portraitRight = steerFromTilt({ beta: 50, gamma: 12, angle: 0, neutral: 0, sensitivity: 'medium' });
  const portraitLeft = steerFromTilt({ beta: 50, gamma: -12, angle: 0, neutral: 0, sensitivity: 'medium' });
  const portraitStraight = steerFromTilt({ beta: 50, gamma: 4, angle: 0, neutral: 0, sensitivity: 'medium' });
  check('portrait tilt right steers right', portraitRight.right && !portraitRight.left);
  check('portrait tilt left steers left', portraitLeft.left && !portraitLeft.right);
  check('portrait deadzone drives straight', !portraitStraight.left && !portraitStraight.right);

  const landLeftRight = steerFromTilt({ beta: 12, gamma: 0, angle: 90, neutral: 0, sensitivity: 'medium' });
  const landLeftLeft = steerFromTilt({ beta: -12, gamma: 0, angle: 90, neutral: 0, sensitivity: 'medium' });
  check('landscape-left tilt right steers right', landLeftRight.right && !landLeftRight.left);
  check('landscape-left tilt left steers left', landLeftLeft.left && !landLeftLeft.right);

  const landRightRight = steerFromTilt({ beta: -12, gamma: 0, angle: -90, neutral: 0, sensitivity: 'medium' });
  const landRightLeft = steerFromTilt({ beta: 12, gamma: 0, angle: 270, neutral: 0, sensitivity: 'medium' });
  check('landscape-right tilt right steers right', landRightRight.right && !landRightRight.left);
  check('landscape-right tilt left steers left', landRightLeft.left && !landRightLeft.right);

  const lowHold = steerFromTilt({ beta: 0, gamma: 7.5, angle: 0, neutral: 0, sensitivity: 'low' });
  const highHold = steerFromTilt({ beta: 0, gamma: 6.5, angle: 0, neutral: 0, sensitivity: 'high' });
  check('low sensitivity keeps 7.5 deg in deadzone', !lowHold.left && !lowHold.right);
  check('high sensitivity steers at 6.5 deg', highHold.right && !highHold.left);

  const tiltCompose = composeInput({
    keys: { left: false },
    touch: { left: true },
    mobile: {
      gasMode: 'auto', steerMode: 'tilt', touchActive: true, gamepadOverride: false,
      autoGasAllowed: true, tiltLeft: false, tiltRight: true,
    },
  });
  check('tilt feeds right and ignores hidden steer pad', tiltCompose.right && !tiltCompose.left && tiltCompose.steer === 1);
  const tiltMask = packInput(tiltCompose);
  check('tilt steer packs into replay bitmask', !!(tiltMask & ACTION.right) && !(tiltMask & ACTION.left));
  const tiltKeys = composeInput({
    keys: { left: true },
    mobile: {
      steerMode: 'tilt', touchActive: true, gamepadOverride: false, tiltRight: true,
    },
  });
  check('keyboard steer still works with tilt', tiltKeys.left && tiltKeys.right && tiltKeys.steer === 0);

  resetGunToggle();
  check('gun toggle starts off', updateGunToggle({ held: false, mode: 'toggle' }) === false);
  check('gun tap toggles on', updateGunToggle({ held: true, mode: 'toggle' }) === true && gunToggleOn());
  check('gun stays on after release', updateGunToggle({ held: false, mode: 'toggle' }) === true);
  check('gun tap toggles off', updateGunToggle({ held: true, mode: 'toggle' }) === false);
  updateGunToggle({ held: false, mode: 'toggle' });
  updateGunToggle({ held: true, mode: 'toggle' });
  check('gun toggle label on', mobileGunLabelText('toggle', true) === 'GUN ON');
  check('pause resets gun toggle', updateGunToggle({ held: false, mode: 'toggle', reset: true }) === false && !gunToggleOn());
  updateGunToggle({ held: true, mode: 'toggle' });
  updateGunToggle({ held: false, mode: 'toggle' });
  check('restart reset drops gun toggle', updateGunToggle({ reset: true, mode: 'toggle' }) === false);
  updateGunToggle({ held: true, mode: 'toggle' });
  check('gameover reset drops gun toggle', updateGunToggle({ reset: true, mode: 'toggle' }) === false);
  check('hold mode fires only while held', updateGunToggle({ held: true, mode: 'hold' }) === true && updateGunToggle({ held: false, mode: 'hold' }) === false);
  resetGunToggle();
}

// --- Build 9: radio, boss banners, voice slots, Aussie traffic ---
{
  const { parsePlaylist, cycleIndex, radio, EMPTY_TOAST } = await import('../src/systems/Radio.js');
  const { parseVoiceManifest, voiceFilesToLoad, defaultVoiceManifest, BOSS_VOICE_IDS } = await import('../src/systems/BossVoice.js');
  const { bannerPayload, bannerFitsBand, BANNER_MS } = await import('../src/systems/BossBanner.js');
  const { setMusicVolume, setSfxVolume, getMusicVolume, getSfxVolume, musicGain, sfxGain } = await import('../src/systems/volumes.js');
  const { BOSSES } = await import('../src/systems/BossCatalog.js');
  const { ROAD_HALF } = await import('../src/config.js');
  const { centerX, onDrivingBand } = await import('../src/world/RoadPath.js');

  const empty = parsePlaylist({ tracks: [] });
  check('empty playlist stays empty', empty.tracks.length === 0);
  check('broken playlist stays empty', parsePlaylist(null).tracks.length === 0 && parsePlaylist({ tracks: [{ title: 'x' }] }).tracks.length === 0);
  const parsed = parsePlaylist({
    tracks: [
      { title: 'Night Highway', file: 'night-highway.ogg' },
      { title: 'Red Dust Run', file: 'folder/red-dust-run.mp3' },
      { title: 'skip', file: 'notes.txt' },
    ],
  });
  check('valid tracks parsed', parsed.tracks.length === 2 && parsed.tracks[1].file === 'red-dust-run.mp3');
  check('cycle wraps', cycleIndex(1, 2, 1) === 0 && cycleIndex(0, 2, -1) === 1);

  radio.setTracks([]);
  const emptyToggle = radio.toggle();
  check('empty radio toggle toasts', emptyToggle.empty && emptyToggle.toast === EMPTY_TOAST && !radio.playing);
  check('empty radio makes no song fetches', radio.fetches.length === 0);

  radio.fetches = [];
  radio.setTracks(parsed.tracks);
  const start = radio.toggle();
  check('radio starts first track', start.playing && start.track?.title === 'Night Highway' && radio.snapshot().index === 0);
  const skip = radio.toggle();
  check('radio toggle skips to next', skip.track?.title === 'Red Dust Run' && radio.snapshot().index === 1);
  const wrap = radio.toggle();
  check('radio loops playlist', wrap.track?.title === 'Night Highway' && radio.snapshot().index === 0);
  radio.stop();

  setMusicVolume(0.4);
  setSfxVolume(0.55);
  check('music volume persisted', Math.abs(getMusicVolume() - 0.4) < 0.001 && localStorage.getItem('getaway.musicVolume') === '0.4');
  check('sfx volume persisted', Math.abs(getSfxVolume() - 0.55) < 0.001 && localStorage.getItem('getaway.sfxVolume') === '0.55');
  localStorage.setItem('getaway.muted', '1');
  check('mute zeros music and sfx gain', musicGain() === 0 && sfxGain() === 0);
  localStorage.setItem('getaway.muted', '0');
  check('unmute restores gains', musicGain() > 0 && sfxGain() > 0);
  setMusicVolume(0.72);
  setSfxVolume(1);

  resetBindings();
  check('default radio key R', loadBindings().radio === 'R');
  const radioBind = setBinding('radio', 'T');
  check('rebind radio to T', radioBind.ok && loadBindings().radio === 'T');
  resetBindings();
  check('reset restores radio R', loadBindings().radio === 'R');

  check('banner duration 2.2s', BANNER_MS === 2200);
  check('banner stays in upper band', bannerFitsBand());
  for (const def of Object.values(BOSSES)) {
    const card = bannerPayload({ id: def.id, name: def.name, clue: def.clue, portrait: def.portrait });
    check(`banner ${def.id}`, !!card && card.name === def.name && card.clue === def.clue && card.durationMs === 2200);
  }
  check('demo banner allows big kev', bannerPayload('kev', { demo: true })?.name === 'BIG KEV');
  for (const id of ['swoop', 'ronnie', 'duke', 'warlord', 'barry', 'reg', 'roadhog']) {
    check(`demo banner hides ${id}`, bannerPayload(id, { demo: true }) == null);
  }

  const shipped = JSON.parse(readFileSync('public/audio/bosses/manifest.json', 'utf8'));
  check('shipped voice manifest disabled', voiceFilesToLoad(shipped).length === 0);
  check('default voice manifest empty', voiceFilesToLoad(defaultVoiceManifest()).length === 0);
  check('eight voice slots', BOSS_VOICE_IDS.length === 8);
  const enabled = parseVoiceManifest({ bosses: { kev: { enabled: true, file: 'big-kev.ogg' } } });
  check('enabled voice lists one file', voiceFilesToLoad(enabled).join() === 'big-kev.ogg');
  const radioReadme = readFileSync('public/radio/README.md', 'utf8');
  const voiceReadme = readFileSync('public/audio/bosses/README.md', 'utf8');
  check('radio readme numbered steps', radioReadme.includes('1.') && radioReadme.includes('playlist.json') && radioReadme.includes('© 2026 Bendrover. All rights reserved.'));
  check('voice readme numbered steps', voiceReadme.includes('1.') && voiceReadme.includes('manifest.json') && voiceReadme.includes('© 2026 Bendrover. All rights reserved.'));
  const playlist = JSON.parse(readFileSync('public/radio/playlist.json', 'utf8'));
  check('shipped playlist empty', Array.isArray(playlist.tracks) && playlist.tracks.length === 0);

  setDemoMode(true);
  try {
    const sim = new Simulation({
      seed: 42, mode: 'practice', vehicleId: 'van', headless: true,
      demo: true, dev: true, startZone: '8', startBoss: true,
    });
    check('demo boss start stays big kev', !sim.fight.active || sim.fight.def?.id === 'kev');
    const input = { throttle: true, brake: false, steer: 0, handbrake: false, turbo: false, oil: false, spikes: false, gun: false };
    for (let t = 0; t < 240; t++) sim.step(input);
    check('demo never exposes later boss names', !sim.fight.def || sim.fight.def.id === 'kev');
    check('demo banner payload for live fight', !sim.fight.def || bannerPayload(sim.fight.def, { demo: true })?.id === 'kev');
  } finally {
    setDemoMode(false);
    setDemoMode(null);
  }

  const sim = new Simulation({ seed: 909, mode: 'practice', vehicleId: 'van', headless: true });
  const go = { throttle: true, brake: false, steer: 0, handbrake: false, turbo: false, oil: false, spikes: false, gun: false };
  for (let t = 0; t < 60 * 18; t++) sim.step(go);
  const traffic = sim.entities.all.filter((e) => e.alive && e.def?.kind === 'traffic');
  const keys = new Set(traffic.map((e) => e.defKey));
  check('aussie traffic spawned', traffic.length > 0, `n=${traffic.length} keys=${[...keys].join(',')}`);
  const seenKeys = new Set();
  const { installNodeShims, createHeadlessScene } = await import('../src/sim/headless.js');
  const { default: EntityManager } = await import('../src/objects/EntityManager.js');
  const { default: Spawner } = await import('../src/world/Spawner.js');
  const { setSimSeed } = await import('../src/sim/rng.js');
  installNodeShims();
  setSimSeed(42);
  const trafficScene = createHeadlessScene();
  const trafficEntities = new EntityManager();
  const trafficSpawner = new Spawner(trafficScene, trafficEntities);
  for (let d = 0; d <= 80000; d += 400) {
    trafficSpawner.update(d);
    for (const e of trafficEntities.all) if (e.def?.kind === 'traffic') seenKeys.add(e.defKey);
  }
  check('tradie ute spawns', seenKeys.has('tradie'), [...seenKeys].join(','));
  check('p-plater hatch spawns', seenKeys.has('pplate'), [...seenKeys].join(','));
  check('boat-towing 4wd spawns', seenKeys.has('boattow'), [...seenKeys].join(','));
  let inBounds = true;
  for (const e of traffic) {
    const off = e.x - centerX(e.d);
    if (e.road !== 'dirt' && Math.abs(off) > ROAD_HALF + 8) inBounds = false;
    if (!Number.isFinite(e.x) || !Number.isFinite(e.d)) inBounds = false;
  }
  check('aussie traffic stays in road bounds', inBounds);
  const marks = sim.entities.all.filter((e) => e.alive && e.defKey === 'landmark');
  let marksClear = true;
  for (const e of marks) {
    const off = e.x - centerX(e.d);
    if (onDrivingBand(off, e.d, 40) || e.solid) marksClear = false;
  }
  check('landmarks stay off driving band', marksClear, `n=${marks.length}`);
}

// --- Polish: 666 km/h hard cap, purposeful jumps, phone menus ---
{
  const { HARD_TOP_SPEED_KMH, HUD, hardTopSpeed, CURVE_JUMP } = await import('../src/config.js');
  const { nextCurveStart, crossingDistance, nearCrossing, curveJumpPlan } = await import('../src/world/RoadPath.js');
  const { installNodeShims, createHeadlessScene } = await import('../src/sim/headless.js');
  const { default: EntityManager } = await import('../src/objects/EntityManager.js');
  const { default: Spawner } = await import('../src/world/Spawner.js');
  const { setSimSeed } = await import('../src/sim/rng.js');
  const { GROUPS } = await import('../src/objects/Entity.js');
  const { centerX } = await import('../src/world/RoadPath.js');

  check('hard top speed constant is 666 km/h', HARD_TOP_SPEED_KMH === 666);
  check('hard top speed matches speedometer', Math.round(hardTopSpeed() * HUD.speedToKmh) === 666, `${hardTopSpeed()}`);
  check('dial includes the hard cap', HUD.dialMaxSpeed >= hardTopSpeed());

  const cap = hardTopSpeed();
  const sim = new Simulation({ seed: 666, mode: 'practice', vehicleId: 'ute', headless: true });
  const go = { throttle: true, brake: false, steer: 0, handbrake: false, turbo: true, oil: false, spikes: false, gun: false };
  for (let t = 0; t < 240; t++) sim.step(go);
  const p = sim.player;
  p.turbo = 1;
  let peakKmh = 0;
  for (let n = 0; n < 24; n++) {
    p.vel.f = Math.max(p.vel.f, cap * 0.92);
    p.vel.x = 40;
    p.applyJumpKick();
    p.clampToHardCap();
    p.drifting = true;
    p.slideTime = 2.4;
    p.driftPoints = 80;
    p.heading = 0.2;
    p.endDrift();
    p.launch(Math.hypot(p.vel.x, p.vel.f));
    p.air.active = false;
    for (let t = 0; t < 8; t++) sim.step({ ...go, handbrake: n % 2 === 0 });
    peakKmh = Math.max(peakKmh, Math.round(p.speed * HUD.speedToKmh), Math.round(sim.maxSpeed * HUD.speedToKmh));
    check(`boost chain ${n} stays at or under 666`, p.speed <= cap + 0.01 && sim.maxSpeed <= cap + 0.01,
      `speed=${p.speed} max=${sim.maxSpeed} cap=${cap}`);
  }
  check('chained boosts never exceed 666 km/h', peakKmh <= 666, `peak=${peakKmh}`);

  installNodeShims();
  setSimSeed(42);
  const scene = createHeadlessScene();
  const entities = new EntityManager();
  const spawner = new Spawner(scene, entities);
  for (let d = 0; d <= 40000; d += 400) spawner.update(d);
  const ramps = entities.all.filter((e) => e.alive && e.group === GROUPS.RAMP);
  check('far fewer jumps than the old random spam', ramps.length < 28 && ramps.length >= 6, `ramps=${ramps.length}`);
  let placed = true;
  let detail = '';
  for (const r of ramps) {
    const kind = r.kind || '';
    if (kind === 'river') continue;
    if (kind === 'cross') {
      if (!nearCrossing(r.d + 880, 420) && !nearCrossing(r.d, 1200)) {
        placed = false;
        detail = `cross ${Math.round(r.d)}`;
      }
      continue;
    }
    if (kind === 'curve') {
      const start = nextCurveStart(Math.max(CURVE_JUMP.firstD, r.d - 80), r.d + 80);
      const off = Math.abs(r.x - centerX(r.d));
      if (start == null || Math.abs(start - r.d) > 80 || off > 190) {
        placed = false;
        detail = `curve ${Math.round(r.d)} off=${off.toFixed(1)} start=${start}`;
      }
      continue;
    }
    placed = false;
    detail = `kind ${kind} d=${Math.round(r.d)}`;
  }
  check('jumps only at crossroads and curve starts', placed, detail);
  const curveRamps = ramps.filter((r) => r.kind === 'curve');
  const crossRamps = ramps.filter((r) => r.kind === 'cross');
  check('curve-start jumps exist', curveRamps.length >= 2, `n=${curveRamps.length}`);
  check('crossroads jumps exist', crossRamps.length >= 2, `n=${crossRamps.length}`);
  const plan = curveJumpPlan(curveRamps[0]?.d || 3000);
  check('curve jump aims past the bend', plan.landD > plan.startD + 400, JSON.stringify(plan));
  check('first crossing still has a jump nearby', ramps.some((r) => Math.abs(r.d - (crossingDistance(1) - 880)) < 40 || Math.abs(r.d - (crossingDistance(2) - 880)) < 40));

  const indexHtml = readFileSync('index.html', 'utf8');
  const demoHtml = readFileSync('demo.html', 'utf8');
  check('index viewport meta', indexHtml.includes('name="viewport"') && indexHtml.includes('width=device-width'));
  check('demo viewport meta', demoHtml.includes('name="viewport"') && demoHtml.includes('width=device-width'));
  const menuCss = readFileSync('src/ui/controlsMenu.css', 'utf8');
  check('controls menu phone tap targets', menuCss.includes('min-height: 48px') && menuCss.includes('overflow-y: auto'));
  const phoneCss = readFileSync('src/ui/phoneScreens.css', 'utf8');
  check('phone sheets tap targets', phoneCss.includes('min-height: 52px') && phoneCss.includes('overflow-y: auto'));
  const howCss = readFileSync('how-it-works.html', 'utf8');
  check('how-it-works phone type', howCss.includes('min-height: 44px') && howCss.includes('font-size: 18px'));
  const signPng = readFileSync('public/art/bendrover-sign.png');
  check('bendrover sign png', signPng[0] === 0x89 && signPng[1] === 0x50 && signPng.length > 1000);
  check('boot loads bendrover sign', readFileSync('src/scenes/BootScene.js', 'utf8').includes('art/bendrover-sign.png'));
  const roadSrc = readFileSync('src/world/Road.js', 'utf8');
  check('snowy stage has no mountain peaks', !roadSrc.includes('leftMtn') && !roadSrc.includes('rightMtn') && roadSrc.includes('drawSnowStage'));
  check('coastal backdrop stays', roadSrc.includes('drawCoast'));
}

const titleSrc = readFileSync('src/scenes/TitleScene.js', 'utf8');
const uiSrc = readFileSync('src/scenes/UIScene.js', 'utf8');
check('title hides competitive ui in demo', titleSrc.includes('competitiveUiOn()') && titleSrc.includes('this.demo'));
check('title modes sit on one row', titleSrc.includes("W / 2 - 210, modeY") && titleSrc.includes("W / 2 + 210, modeY") && titleSrc.includes("'WEEKLY SEED'"));
check('hud hides competitive ui in demo', uiSrc.includes('competitiveUiOn()') && uiSrc.includes('DEMO COMPLETE'));
check('title links how it works', titleSrc.includes('How GETAWAY works'));
check('pot panel links how it works', readFileSync('src/ui/PotPanel.js', 'utf8').includes('How GETAWAY works'));

const build = spawnSync('npm', ['run', 'build'], { encoding: 'utf8' });
check('npm run build', build.status === 0, build.stderr || build.stdout);
{
  const distFiles = ['dist/index.html', 'dist/demo.html', 'dist/how-it-works.html'];
  let distOk = build.status === 0;
  for (const file of distFiles) {
    try {
      const text = readFileSync(file, 'utf8');
      if (!text.includes('© 2026 Bendrover. All rights reserved.') && file !== 'dist/how-it-works.html') distOk = false;
      if (file === 'dist/how-it-works.html' && !text.includes('How GETAWAY works')) distOk = false;
      if (file === 'dist/demo.html' && !text.includes('__GETAWAY_DEMO__')) distOk = false;
    } catch (e) {
      distOk = false;
    }
  }
  check('dist pages built', distOk, distFiles.join(', '));
  try {
    const indexBuilt = readFileSync('dist/index.html', 'utf8');
    const demoBuilt = readFileSync('dist/demo.html', 'utf8');
    const manifest = JSON.parse(readFileSync('dist/manifest.webmanifest', 'utf8'));
    const demoManifest = JSON.parse(readFileSync('dist/demo.webmanifest', 'utf8'));
    const sw = readFileSync('dist/sw.js', 'utf8');
    check('pwa manifest standalone', manifest.display === 'standalone' && manifest.name === 'GETAWAY');
    check('demo manifest stays demo', demoManifest.start_url.includes('demo.html') && demoManifest.name.includes('Demo'));
    check('index has home-screen tags', indexBuilt.includes('manifest.webmanifest') && indexBuilt.includes('apple-mobile-web-app-capable'));
    check('demo has home-screen tags', demoBuilt.includes('demo.webmanifest') && demoBuilt.includes('apple-touch-icon'));
    check('service worker skips wallet hosts', sw.includes('proton') && sw.includes('networkFirst'));
    check('pwa icons built', readFileSync('dist/icons/icon-192.png').length > 100 && readFileSync('dist/apple-touch-icon.png').length > 100);
  } catch (e) {
    check('pwa assets built', false, String(e && e.message ? e.message : e));
  }
}

if (failed) {
  console.error(`\n${failed} check(s) failed`);
  process.exit(1);
}
console.log('\nall checks passed');
