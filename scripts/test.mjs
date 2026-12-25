#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import Simulation from '../src/sim/Simulation.js';
import { InputRecorder } from '../src/sim/inputs.js';
import { attachProofHash, proofHash } from '../src/sim/proof.js';
import { verifyRun } from '../src/sim/replay.js';
import { verifySeed } from '../src/sim/verifySeed.js';
import { currentWeekly, weeklySeed, weekId } from '../src/sim/weekly.js';
import { sha256Hex } from '../src/sim/hash.js';
import { PAUSE } from '../src/config.js';
import { installNodeShims } from '../src/sim/headless.js';
import { ZONE_LIST } from '../src/world/Zones.js';
import Enemy from '../src/objects/Enemy.js';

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

// Weekly seed
const weekly = currentWeekly();
check('weekly seed stable', weekly.seed === weeklySeed({ weekId: weekly.weekId }));
check('week id format', /^\d{4}-\d{2}-\d{2}$/.test(weekId()));
const layout = verifySeed(weekly.seed);
check('weekly seed layout', layout.pass, layout.issues.join(', '));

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
const files = [...walk('src'), 'index.html', 'README.md'];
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
      } else {
        let guard = 0;
        while (sim.fight.active && guard++ < 80) sim.fight.hurt(sim, 4, 'gun');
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

const build = spawnSync('npm', ['run', 'build'], { encoding: 'utf8' });
check('npm run build', build.status === 0, build.stderr || build.stdout);

if (failed) {
  console.error(`\n${failed} check(s) failed`);
  process.exit(1);
}
console.log('\nall checks passed');
