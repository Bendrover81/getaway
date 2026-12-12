// ---------------------------------------------------------------------------
// EntityManager.js  -  Owns every Entity, updates them, culls the ones we've
// driven past, and answers collision queries by group.
// ---------------------------------------------------------------------------
import { rectsOverlap } from './Entity.js';

export default class EntityManager {
  constructor() {
    this.all = [];
  }

  add(entity) {
    this.all.push(entity);
    return entity;
  }

  update(dt, game) {
    for (const e of this.all) e.update(dt, game);
  }

  /** All living entities of `group` whose hit box overlaps `rect`. */
  query(group, rect) {
    const out = [];
    for (const e of this.all) {
      if (e.alive && e.group === group && (e.solid || group !== 'solid') && rectsOverlap(rect, e.rect())) out.push(e);
    }
    return out;
  }

  /** Every entity of a group (e.g. all pursuers). */
  ofGroup(group) {
    return this.all.filter((e) => e.alive && e.group === group);
  }

  /** Remove dead entities and ones far behind the player. */
  cull(minD) {
    this.all = this.all.filter((e) => {
      if (!e.alive) return false;
      if (e.d < minD) {
        e.destroy();
        return false;
      }
      return true;
    });
  }
}
