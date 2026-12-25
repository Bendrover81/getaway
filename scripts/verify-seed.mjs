#!/usr/bin/env node
import { verifySeed } from '../src/sim/verifySeed.js';
import { currentWeekly, nextWeeklySeed, weeklySeed } from '../src/sim/weekly.js';

const arg = process.argv[2];
let seed;
let label;
if (!arg || arg === 'weekly') {
  const w = currentWeekly();
  seed = w.seed;
  label = `weekly ${w.weekId}`;
} else if (arg === 'next') {
  const w = nextWeeklySeed();
  seed = w.seed;
  label = `preview ${w.weekId}`;
} else if (arg.startsWith('week:')) {
  const id = arg.slice(5);
  seed = weeklySeed({ weekId: id });
  label = `week ${id}`;
} else {
  seed = Number(arg) >>> 0;
  label = `seed ${seed}`;
}

const result = verifySeed(seed);
console.log(`GETAWAY seed check: ${label}`);
console.log(`seed: ${result.seed}`);
console.log(`zones: ${result.summary.zones.join(' -> ')}`);
console.log(`solids ${result.summary.solids}  pickups ${result.summary.pickups}  ramps ${result.summary.ramps}  rivers ${result.summary.rivers}`);
if (result.pass) {
  console.log('PASS');
  process.exit(0);
}
console.log('FAIL');
for (const issue of result.issues) console.log(` - ${issue}`);
process.exit(1);
