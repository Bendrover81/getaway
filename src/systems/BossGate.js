// ---------------------------------------------------------------------------
// BossGate.js  -  Zone-end hook. No boss is spawned.
//
// Each zone has its own music. The gate only changes a phase flag and a
// timer. GameScene reads the phase for the soundtrack.
//
//   drive      the current zone's music
//   approach   the last ~20 seconds of the zone. Music turns darker.
//              This is the "something is coming" cue. Nothing is shown.
//   boss       placeholder boss theme. `active` is true only in this phase.
//              A later build should start the encounter when `active` flips
//              on, call hold() so the timer waits, then finish() when the
//              fight is over. Until then, finish() runs itself after
//              BOSS.placeholderSeconds and the next zone's music begins.
//
// The world (palette, weather, traffic) changes on the zone boundary as
// usual. The boss theme holds across that line, then hands off.
//
// There is no map, name, or silhouette of the next zone, and no boss body.
// ---------------------------------------------------------------------------
import { BOSS, LAP } from '../config.js';
import { zoneAt, zoneEnd, zoneOrdinal } from '../world/Zones.js';

export default class BossGate {
  constructor() {
    this.phase = 'drive';   // 'drive' | 'approach' | 'boss'
    this.ordinal = 0;
    this.timer = 0;
    this.held = false;      // a real fight sets this so the placeholder does not expire
    this.zoneId = 'red';
  }

  /** Jump the cursor without firing a boss (dev teleport). */
  sync(d) {
    this.ordinal = zoneOrdinal(d);
    this.zoneId = zoneAt(d).id;
    this.phase = 'drive';
    this.timer = 0;
    this.held = false;
  }

  /**
   * A later boss fight calls this on the frame it takes over, so the
   * placeholder theme keeps playing until finish().
   */
  hold() {
    if (this.phase !== 'boss') this.beginBoss();
    this.held = true;
  }

  /** End the boss window and let the current zone's music take over. */
  finish() {
    this.held = false;
    this.phase = 'drive';
    this.timer = 0;
  }

  beginBoss() {
    this.phase = 'boss';
    this.timer = BOSS.placeholderSeconds;
    this.held = false;
  }

  update(dt, d) {
    const zone = zoneAt(d);
    const ordinal = zoneOrdinal(d);
    this.zoneId = zone.id;

    if (this.phase === 'boss') {
      if (!this.held) {
        this.timer -= dt;
        if (this.timer <= 0) this.finish();
      }
      this.ordinal = ordinal;
      return;
    }

    if (ordinal !== this.ordinal) {
      this.ordinal = ordinal;
      this.beginBoss();
      return;
    }

    const remainPx = zoneEnd(d) - d;
    const approachPx = BOSS.approachSeconds * LAP.typicalSpeed;
    if (this.phase === 'drive' && remainPx <= approachPx && remainPx > 0) {
      this.phase = 'approach';
    }
  }

  /** Snapshot for the HUD / audio. `active` is the plug-in point. */
  snapshot() {
    return {
      phase: this.phase,
      active: this.phase === 'boss',
      held: this.held,
      zoneId: this.zoneId,
      // Seconds left in the placeholder. A real fight ignores this and
      // calls finish() itself. Not shown to the player.
      timer: this.timer,
    };
  }
}
