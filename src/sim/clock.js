// Fixed simulation clock. Rendering may run at any refresh rate; the world
// always steps at TICK_HZ so a seed + input log replays exactly.

export const TICK_HZ = 60;
export const FIXED_DT = 1 / TICK_HZ;
export const MAX_STEPS_PER_FRAME = 8;

export function ticksToMs(ticks) {
  return Math.round((ticks / TICK_HZ) * 1000);
}

export function msToTicks(ms) {
  return Math.max(0, Math.round((ms / 1000) * TICK_HZ));
}
