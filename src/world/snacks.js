// ---------------------------------------------------------------------------
// snacks.js  -  Zone-themed health pickups. Unbranded drawings only.
// Meat pie is a rare big heal in every zone.
// ---------------------------------------------------------------------------
import { zoneAt } from './Zones.js';
import { PICKUP } from '../config.js';
import { simChance, simRandom } from '../sim/rng.js';

export const SNACKS = {
  red:        { key: 'lamington',  tex: 'pk-lamington',  label: 'LAMINGTON',           heal: PICKUP.healthAmount, color: '#f4c2d0' },
  topend:     { key: 'schnitzel',  tex: 'pk-schnitzel',  label: 'SCHNITZEL BURGER',    heal: PICKUP.healthAmount, color: '#e8b86a' },
  kimberley:  { key: 'sausage',    tex: 'pk-sausage',    label: 'SAUSAGE ROLL',        heal: PICKUP.healthAmount, color: '#e09050' },
  pilbara:    { key: 'sizzle',     tex: 'pk-sizzle',     label: 'SAUSAGE SIZZLE',      heal: PICKUP.healthAmount, color: '#f0c070' },
  nullarbor:  { key: 'dimsim',     tex: 'pk-dimsim',     label: 'SERVO DIM SIMS',      heal: PICKUP.healthAmount, color: '#f0d8a0' },
  coastal:    { key: 'fishchips',  tex: 'pk-fishchips',  label: 'FISH AND CHIPS',      heal: PICKUP.healthAmount, color: '#f0e0a0' },
  snowy:      { key: 'pavlova',    tex: 'pk-pavlova',    label: 'PAVLOVA',             heal: PICKUP.healthAmount, color: '#f8f0e8' },
  queensland: { key: 'yeasttoast', tex: 'pk-yeasttoast', label: 'BLACK YEAST TOAST',   heal: PICKUP.healthAmount, color: '#c4a070' },
  pie:        { key: 'pie',        tex: 'pk-pie',        label: 'MEAT PIE',            heal: PICKUP.pieAmount,    color: '#e8b060' },
};

export function snackForDistance(d, pieRoll = simRandom()) {
  if (pieRoll < PICKUP.pieChance) return SNACKS.pie;
  const id = zoneAt(d).id;
  return SNACKS[id] || SNACKS.red;
}

export function snackByKey(key) {
  if (key === 'pie') return SNACKS.pie;
  return Object.values(SNACKS).find((s) => s.key === key) || SNACKS.red;
}

export function rollSnack(d) {
  return snackForDistance(d, simChance(PICKUP.pieChance) ? 0 : 1);
}
