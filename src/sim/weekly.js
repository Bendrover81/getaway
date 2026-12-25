// Weekly competitive seed. Week ids are UTC Mondays so a seed can be previewed
// a day early with weeklySeed({ previewDays: 1 }).

import { WEEKLY } from '../config.js';
import { hashString, mixSeed } from './rng.js';

const DAY_MS = 86400000;

export function utcDate(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/** Monday 00:00 UTC of the week that contains `date`. */
export function weekStart(date = new Date()) {
  const d = utcDate(date);
  const day = d.getUTCDay(); // 0 Sun .. 6 Sat
  const back = (day + 6) % 7;
  d.setUTCDate(d.getUTCDate() - back);
  return d;
}

export function weekId(date = new Date()) {
  const start = weekStart(date);
  const y = start.getUTCFullYear();
  const m = String(start.getUTCMonth() + 1).padStart(2, '0');
  const day = String(start.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function weeklySeed(opts = {}) {
  const previewDays = opts.previewDays || 0;
  const date = opts.date ? new Date(opts.date) : new Date();
  if (previewDays) date.setTime(date.getTime() + previewDays * DAY_MS);
  const id = opts.weekId || weekId(date);
  const salt = WEEKLY.salt || 'GETAWAY';
  return mixSeed(hashString(`${salt}:${id}`));
}

export function nextWeeklySeed(date = new Date()) {
  const start = weekStart(date);
  start.setUTCDate(start.getUTCDate() + 7);
  return { weekId: weekId(start), seed: weeklySeed({ weekId: weekId(start) }) };
}

export function currentWeekly(date = new Date()) {
  const id = weekId(date);
  return { weekId: id, seed: weeklySeed({ weekId: id }) };
}
