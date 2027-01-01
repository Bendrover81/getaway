// ---------------------------------------------------------------------------
// Pickup.js  -  Floating, spinning pickups you collect by driving through them
// (also while airborne, as long as you're not too high).
//
//   snack   zone-themed heal (meat pie is a rare big heal)
//   turbo   fills the turbo meter
//   oil / ammo                    inventory items (deploy / shoot)
//
// Collecting NEVER slows you down: pickups are not solid, they just vanish
// with a little pop. Uses GROUPS.PICKUP.
// ---------------------------------------------------------------------------
import Entity, { GROUPS } from './Entity.js';
import { PICKUP } from '../config.js';
import { isColourblind } from '../systems/settings.js';
import { snackByKey } from '../world/snacks.js';
import { hash } from '../utils/math.js';

export function pickupTex(type, snackKey) {
  if (type === 'snack') {
    const snack = snackByKey(snackKey || 'pie');
    return isColourblind() ? `${snack.tex}-cb` : snack.tex;
  }
  const base = (PICKUP_TYPES[type] || PICKUP_TYPES.turbo).tex;
  return isColourblind() ? `${base}-cb` : base;
}

export const PICKUP_TYPES = {
  snack:  { tex: 'pk-pie',    label: 'SNACK',   color: '#e8b060' },
  health: { tex: 'pk-pie',    label: 'SNACK',   color: '#e8b060' },
  turbo:  { tex: 'pk-turbo',  label: 'TURBO',   color: '#7fdcff' },
  oil:    { tex: 'pk-oil',    label: 'OIL',     color: '#c9b6ff' },
  ammo:   { tex: 'pk-ammo',   label: 'AMMO',    color: '#ffd84a' },
};

export default class Pickup extends Entity {
  constructor(scene, o) {
    const snack = o.type === 'snack' || o.type === 'health' ? snackByKey(o.snackKey || 'pie') : null;
    super(scene, {
      group: GROUPS.PICKUP, x: o.x, d: o.d, tex: pickupTex(snack ? 'snack' : o.type, snack?.key),
      hitW: PICKUP.radius * 2, hitH: PICKUP.radius * 2, depth: 7,
    });
    this.type = snack ? 'snack' : o.type;
    this.snack = snack;
    this.solid = false;
    this.t = hash(o.x * 0.13 + o.d * 0.07) * 6;
    this.shadow = scene.add.image(o.x, -o.d, 'puff').setTint(0x000000).setAlpha(0.25).setDepth(1).setScale(0.7, 0.35);
    const glowTint = this.type === 'oil' ? 0xc9b6ff
      : this.type === 'ammo' ? 0xffd84a
        : this.type === 'turbo' ? 0x7fdcff
          : 0xffe08a;
    this.glow = scene.add.image(o.x, -o.d, 'puff').setTint(glowTint).setAlpha(0.55).setDepth(6).setScale(1.55, 1.15);
  }

  update(dt) {
    this.t += dt;
    const tex = pickupTex(this.type, this.snack?.key);
    if (this.sprite.texture.key !== tex) this.sprite.setTexture(tex);
    const bob = Math.sin(this.t * 3) * 5;
    if (this.type === 'ammo') {
      this.sprite.setPosition(this.x, this.y - 10 - bob)
        .setScale(PICKUP.drawScale * 1.2)
        .setAngle(Math.sin(this.t * 1.5) * 7);
    } else {
      const spin = Math.abs(Math.cos(this.t * 2.4));
      this.sprite.setPosition(this.x, this.y - 10 - bob).setAngle(0).setScale((0.35 + 0.65 * spin) * PICKUP.drawScale, PICKUP.drawScale);
    }
    this.shadow.setPosition(this.x, this.y + 8);
    if (this.glow) {
      const pulse = 1.35 + 0.28 * Math.sin(this.t * 5.2);
      this.glow.setPosition(this.x, this.y - 10 - bob).setScale(pulse, pulse * 0.78).setAlpha(0.42 + 0.22 * Math.sin(this.t * 5.2));
    }
  }

  onPlayerHit(player, game) {
    if (!this.alive || player.dead) return;
    if (player.airborne && player.air.height > PICKUP.maxCollectHeight) return;
    this.alive = false;
    game.onPickup(this);
    this.sprite.destroy();
    this.shadow.destroy();
    if (this.glow) this.glow.destroy();
  }

  destroy() {
    this.alive = false;
    this.sprite.destroy();
    if (this.shadow) this.shadow.destroy();
    if (this.glow) this.glow.destroy();
  }
}
