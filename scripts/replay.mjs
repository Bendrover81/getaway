#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { verifyReplay } from '../src/sim/replay.js';

const path = process.argv[2];
if (!path) {
  console.error('Usage: node scripts/replay.mjs <proof.json>');
  process.exit(2);
}
const proof = JSON.parse(readFileSync(path, 'utf8'));
const verdict = verifyReplay(proof.proof || proof.replay || proof);
console.log(JSON.stringify(verdict, null, 2));
process.exit(verdict.valid ? 0 : 1);
