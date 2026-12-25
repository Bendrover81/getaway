// Weekly pot round boundaries. Weeks are UTC Mondays, matching the weekly seed.

import { weekId, weekStart } from '../sim/weekly.js';

const DAY_MS = 86400000;
const WEEK_MS = 7 * DAY_MS;

export function roundId(date = new Date()) {
  return weekId(date);
}

export function roundStart(date = new Date()) {
  return weekStart(date);
}

export function roundEnd(date = new Date()) {
  const start = weekStart(date);
  return new Date(start.getTime() + WEEK_MS);
}

export function nextRoundId(date = new Date()) {
  const end = roundEnd(date);
  return weekId(end);
}

export function previousRoundId(date = new Date()) {
  const start = weekStart(date);
  return weekId(new Date(start.getTime() - DAY_MS));
}

/** Compact YYYYMMDD integer used by the pot contract tables. */
export function weekIdToUint(id) {
  const text = String(id || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return 0;
  return Number(text.replace(/-/g, ''));
}

export function uintToWeekId(n) {
  const text = String(Math.floor(Number(n) || 0)).padStart(8, '0');
  if (text.length !== 8) return '';
  return `${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6, 8)}`;
}

export function isRoundOpen(date = new Date(), now = new Date()) {
  const start = roundStart(date).getTime();
  const end = roundEnd(date).getTime();
  const t = now.getTime();
  return t >= start && t < end;
}

export function isRoundClosed(week, now = new Date()) {
  const id = typeof week === 'string' ? week : weekId(week);
  const start = weekStart(new Date(`${id}T00:00:00.000Z`));
  return now.getTime() >= start.getTime() + WEEK_MS;
}

export function roundWindow(date = new Date()) {
  const id = roundId(date);
  const start = roundStart(date);
  const end = roundEnd(date);
  return {
    weekId: id,
    weekUint: weekIdToUint(id),
    startMs: start.getTime(),
    endMs: end.getTime(),
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    nextWeekId: nextRoundId(date),
  };
}
