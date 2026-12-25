// ---------------------------------------------------------------------------
// settings.js  -  Choices that survive a refresh: the ride, colourblind mode,
// and the high-score board. The old single "best" number is folded into the
// board the first time it is read, so a previous record is not thrown away.
// ---------------------------------------------------------------------------
import { SCORE, FEEDBACK_EVERY } from '../config.js';
import { vehicleById } from '../vehicles.js';

const VEHICLE_KEY = 'getaway.vehicle';
const CB_KEY = 'getaway.colourblind';
const QUALITY_KEY = 'getaway.quality';
const RUNS_KEY = 'getaway.runs';
const RUN_LOG_KEY = 'getaway.runLog';

export const BOARD_SIZE = SCORE.boardSize;

// Okabe-Ito-inspired ink. Bars, chevrons and pickup rings use these so a
// red-vs-green read is never the only difference.
export const CB = {
  sky: 0x56b4e9,
  vermilion: 0xd55e00,
  orange: 0xe69f00,
  yellow: 0xf0e442,
  white: 0xffffff,
  magenta: 0xcc79a7,
  blue: 0x0072b2,
};

function read(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}
function write(key, value) {
  try { localStorage.setItem(key, value); } catch (e) { /* private mode */ }
}

export function loadVehicleId() {
  const id = read(VEHICLE_KEY);
  if (id && vehicleById(id).id === id) return id;
  return 'van';
}

export function saveVehicleId(id) {
  const v = vehicleById(id);
  write(VEHICLE_KEY, v.id);
  return v.id;
}

let colourblind = read(CB_KEY) === '1';

export function isColourblind() { return colourblind; }

export function setColourblind(on) {
  colourblind = !!on;
  write(CB_KEY, colourblind ? '1' : '0');
  return colourblind;
}

export function toggleColourblind() {
  return setColourblind(!colourblind);
}

/** 'high' or 'low'. Low skips heat haze and most weather particles. */
export function quality() {
  return read(QUALITY_KEY) === 'low' ? 'low' : 'high';
}

export function lowQuality() {
  return quality() === 'low';
}

export function toggleQuality() {
  const next = lowQuality() ? 'high' : 'low';
  write(QUALITY_KEY, next);
  return next;
}

/** Finished runs, counting from 1. Used to show feedback every 3rd run. */
export function nextRunNumber() {
  const n = (parseInt(read(RUNS_KEY) || '0', 10) || 0) + 1;
  write(RUNS_KEY, String(n));
  return n;
}

export function feedbackDue(n) {
  return FEEDBACK_EVERY > 0 && n > 0 && n % FEEDBACK_EVERY === 0;
}

/**
 * Every finished run, not only the ones that make the high-score board.
 * pauseCount and pauseMs are kept for later prize-run checks. No cap.
 */
export function logRun(entry) {
  let list = [];
  try { list = JSON.parse(read(RUN_LOG_KEY) || '[]'); } catch (e) { list = []; }
  if (!Array.isArray(list)) list = [];
  list.push({
    score: Math.max(0, Math.floor(entry.score) || 0),
    distanceM: Math.max(0, Math.floor(entry.distanceM) || 0),
    vehicleId: entry.vehicleId || 'van',
    vehicleName: entry.vehicleName || '',
    pauseCount: Math.max(0, Math.floor(entry.pauseCount) || 0),
    pauseMs: Math.max(0, Math.floor(entry.pauseMs) || 0),
    lap: Math.max(1, Math.floor(entry.lap) || 1),
    zone: entry.zone || '',
    reason: entry.reason || '',
    runNumber: entry.runNumber || null,
    mode: entry.mode || 'practice',
    seed: entry.seed == null ? null : (entry.seed >>> 0),
    weekId: entry.weekId || null,
    dev: !!entry.dev,
    eligible: !!entry.eligible,
    proof: entry.proof || null,
    date: Date.now(),
  });
  if (list.length > 40) list = list.slice(-40);
  write(RUN_LOG_KEY, JSON.stringify(list));
}

function byScore(a, b) {
  return (b.score - a.score)
    || ((b.distanceM || 0) - (a.distanceM || 0))
    || ((b.date || 0) - (a.date || 0));
}

function sanitise(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((e) => e && typeof e.score === 'number' && e.score > 0).map((e) => ({
    id: String(e.id || ''),
    score: Math.floor(e.score),
    distanceM: e.distanceM == null ? null : Math.max(0, Math.floor(e.distanceM) || 0),
    vehicleId: e.vehicleId || 'van',
    vehicleName: e.vehicleName || vehicleById(e.vehicleId || 'van').name,
    date: e.date || null,
    legacy: !!e.legacy,
    pauseCount: Math.max(0, Math.floor(e.pauseCount) || 0),
    pauseMs: Math.max(0, Math.floor(e.pauseMs) || 0),
    lap: e.lap ? Math.max(1, Math.floor(e.lap) || 1) : null,
  }));
}

function saveBoard(board) {
  write(SCORE.boardKey, JSON.stringify(board));
  write(SCORE.storageKey, String(board[0]?.score || 0));
}

/** Top scores, with a one-time migration of the old single best. */
export function loadBoard() {
  let board = [];
  try { board = sanitise(JSON.parse(read(SCORE.boardKey) || '[]')); } catch (e) { board = []; }
  board.sort(byScore);
  const legacy = parseInt(read(SCORE.storageKey) || '0', 10) || 0;
  const top = board.reduce((m, e) => Math.max(m, e.score), 0);
  if (legacy > top) {
    board.push({
      id: `legacy-${legacy}`,
      score: legacy,
      distanceM: null,
      vehicleId: 'van',
      vehicleName: 'Getaway Van',
      date: null,
      legacy: true,
    });
    board.sort(byScore);
    board = board.slice(0, BOARD_SIZE);
    saveBoard(board);
  } else {
    board = board.slice(0, BOARD_SIZE);
  }
  return board;
}

function uid() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Insert a finished run. Returns the board plus whether this run made the
 * list, took #1, or pushed someone off a full board ("cracked" it).
 */
export function recordRun({ score, distanceM, vehicleId, vehicleName, pauseCount, pauseMs, lap }) {
  const prev = loadBoard();
  const safe = Math.max(0, Math.floor(score) || 0);
  const bestBefore = prev[0]?.score || 0;
  if (safe <= 0) {
    return {
      board: prev, rank: null, isNew: false, isFirst: false, entryId: null, best: bestBefore,
    };
  }
  const row = {
    id: uid(),
    score: safe,
    distanceM: Math.max(0, Math.floor(distanceM) || 0),
    vehicleId: vehicleId || 'van',
    vehicleName: vehicleName || vehicleById(vehicleId || 'van').name,
    date: Date.now(),
    legacy: false,
    pauseCount: Math.max(0, Math.floor(pauseCount) || 0),
    pauseMs: Math.max(0, Math.floor(pauseMs) || 0),
    lap: Math.max(1, Math.floor(lap) || 1),
  };
  const merged = [...prev, row].sort(byScore);
  const rank = merged.findIndex((e) => e.id === row.id) + 1;
  const onBoard = rank <= BOARD_SIZE;
  const wasFull = prev.length >= BOARD_SIZE;
  const cutoff = prev[prev.length - 1]?.score || 0;
  const cracked = onBoard && wasFull && safe > cutoff;
  const tookFirst = onBoard && rank === 1 && (prev.length === 0 || safe > bestBefore || (safe === bestBefore && rank === 1));
  const kept = merged.slice(0, BOARD_SIZE);
  if (onBoard) saveBoard(kept);
  const board = onBoard ? kept : prev;
  return {
    board,
    rank: onBoard ? rank : null,
    isNew: !!(tookFirst || cracked),
    isFirst: !!(tookFirst && rank === 1),
    entryId: onBoard ? row.id : null,
    best: board[0]?.score || 0,
  };
}

export function formatScore(n) {
  return Math.max(0, Math.round(n || 0)).toLocaleString('en-US');
}

export function formatDist(m) {
  if (m == null || Number.isNaN(m)) return '—';
  return `${Math.max(0, Math.round(m)).toLocaleString('en-US')} m`;
}

export function formatWhen(ts) {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch (e) {
    return '';
  }
}

/** One line of the high-score board. */
export function formatRow(entry, rank) {
  const when = formatWhen(entry.date);
  const name = entry.vehicleName || 'Getaway Van';
  return `${rank}   ${formatScore(entry.score)}    ${formatDist(entry.distanceM)}    ${name}${when ? `    ${when}` : ''}`;
}
