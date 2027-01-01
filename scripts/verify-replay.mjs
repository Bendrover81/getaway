#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { verifyReplay, verifyReplayFolder } from '../src/sim/replay.js';

const target = process.argv[2];
if (!target) {
  console.error('Usage: npm run verify-replay -- path/to/replay.json');
  console.error('       npm run verify-replay -- path/to/folder');
  process.exit(2);
}

const path = resolve(target);
let stat;
try {
  stat = statSync(path);
} catch (err) {
  console.error(`Cannot read ${target}: ${err.message}`);
  process.exit(2);
}

function loadReplay(file) {
  const raw = JSON.parse(readFileSync(file, 'utf8'));
  return raw.proof || raw.replay || raw;
}

if (stat.isDirectory()) {
  const files = readdirSync(path)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => ({ name, replay: loadReplay(join(path, name)) }));
  const summary = verifyReplayFolder(files);
  console.log(JSON.stringify(summary, null, 2));
  process.exit(summary.valid ? 0 : 1);
}

const verdict = verifyReplay(loadReplay(path));
console.log(JSON.stringify(verdict, null, 2));
process.exit(verdict.valid ? 0 : 1);
