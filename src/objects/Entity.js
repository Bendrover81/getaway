// ---------------------------------------------------------------------------
// Entity.js  -  Base class for everything that sits in the world and can be
// hit: obstacles, ramps, rough patches... and LATER cop cars and the oil /
// spikes / smoke you drop.
//
// An entity has a world position (x, d) - note world y = -d - a sprite, and a
// hit box. It belongs to a GROUP; the EntityManager can ask "who in group X
// overlaps this rectangle?". That's how collisions are organised:
//
//   GROUPS.SOLID    things that hurt the player when touched
//   GROUPS.RAMP     jump ramps
//   GROUPS.ZONE     areas that change handling (rough ground, later: oil)
//   GROUPS.PURSUER  reserved (cop cars live in systems/CopManager.js, which also owns your drops)
//   GROUPS.HAZARD   potholes. (Oil / spikes / smoke you drop are handled by CopManager and
//                   never touch the van.)
// ---------------------------------------------------------------------------
export const GROUPS = {
  SOLID: 'solid',
  RAMP: 'ramp',
  ZONE: 'zone',
  PURSUER: 'pursuer',
  HAZARD: 'hazard',
  PICKUP: 'pickup',
};

export default class Entity {
  /**
   * @param {Phaser.Scene} scene
   * @param {object} o  { group, x, d, tex, hitW, hitH, depth, tint, angle, scale }
   */
  constructor(scene, o) {
    this.scene = scene;
    this.group = o.group;
    this.x = o.x;
    this.d = o.d;
    this.hitW = o.hitW;
    this.hitH = o.hitH;
    this.alive = true;
    this.solid = false;
    this.sprite = scene.add.image(o.x, -o.d, o.tex).setDepth(o.depth ?? 10);
    if (o.tint !== undefined) this.sprite.setTint(o.tint);
    if (o.angle !== undefined) this.sprite.setAngle(o.angle);
    if (o.scale !== undefined) this.sprite.setScale(o.scale);
  }

  get y() { return -this.d; }

  /** Hit box in world coordinates. */
  rect() {
    return { l: this.x - this.hitW / 2, r: this.x + this.hitW / 2, t: this.y - this.hitH / 2, b: this.y + this.hitH / 2 };
  }

  /** Called every frame. `game` is the GameScene (gives access to player, particles...). */
  update(dt, game) {}

  /** Called by GameScene when this entity overlaps the (grounded) player. */
  onPlayerHit(player, game) {}

  syncSprite() {
    this.sprite.setPosition(this.x, this.y);
  }

  destroy() {
    this.alive = false;
    this.sprite.destroy();
  }
}

export function rectsOverlap(a, b) {
  return a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
}
