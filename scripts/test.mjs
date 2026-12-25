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
const files = [...walk('src'), 'index.html', 'README.md', 'CREDITS.md'];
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

const audioFiles = [
  'engine.ogg',
  'engine-high.ogg',
  'engine-muscle.ogg',
  'engine-rally.ogg',
  'engine-race.ogg',
  'tire.ogg',
  'turbo.ogg',
  'siren.ogg',
  'crash.ogg',
  'impact.ogg',
];
let audioOk = true;
for (const name of audioFiles) {
  const p = join('public', 'audio', name);
  if (!statSync(p, { throwIfNoEntry: false })?.size) {
    audioOk = false;
    console.error(`missing audio ${p}`);
  }
}
check('bundled engine and sfx loops', audioOk);
check('hissy spare loop removed', !statSync(join('public', 'audio', 'engine-alt.ogg'), { throwIfNoEntry: false }));

const audioSrc = readFileSync('src/systems/Audio.js', 'utf8');
check('driving hiss layers muted', audioSrc.includes('Road / dirt / gravel noise beds stay muted') && audioSrc.includes('engNoiseG.gain, 0.0001'));
check('dev engine tester profiles', audioSrc.includes('Classic V8') && audioSrc.includes('Deep Muscle') && audioSrc.includes('Rally Coupe') && audioSrc.includes('Raw Race'));

const build = spawnSync('npm', ['run', 'build'], { encoding: 'utf8' });
check('npm run build', build.status === 0, build.stderr || build.stdout);

if (failed) {
  console.error(`\n${failed} check(s) failed`);
  process.exit(1);
}
console.log('\nall checks passed');
