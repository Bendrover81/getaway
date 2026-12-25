// Zone wildlife road hazards. A clip never slows the van: the animal spins
// up toward the camera with a shocked cartoon face, then tumbles off-side.
import Entity, { GROUPS } from './Entity.js';
import { WILDLIFE, ROAD_HALF } from '../config.js';
import { centerX, roadAngle } from '../world/RoadPath.js';
import { simRand, simChance } from '../sim/rng.js';
import { beginCameraFling, stepCameraFling, destroyFlingBits } from './cameraFling.js';
import { bus } from '../systems/bus.js';

const DEG = 180 / Math.PI;

export const WILDLIFE_KINDS = {
  buffalo:  { tex: 'wl-buffalo',  face: 'face-buffalo',  hitW: 36, hitH: 22, label: 'BUFFALO!' },
  dingo:    { tex: 'wl-dingo',    face: 'face-dingo',    hitW: 26, hitH: 16, label: 'DINGO!' },
  emu:      { tex: 'en-emu',      face: 'face-emu',      hitW: 22, hitH: 28, label: 'EMU!' },
  camel:    { tex: 'wl-camel',    face: 'face-camel',    hitW: 34, hitH: 24, label: 'CAMEL!' },
  magpie:   { tex: 'wl-magpie',   face: 'face-magpie',   hitW: 22, hitH: 16, label: 'MAGPIE!' },
  wombat:   { tex: 'wl-wombat',   face: 'face-wombat',   hitW: 24, hitH: 16, label: 'WOMBAT!' },
  dropbear: { tex: 'en-dropbear', face: 'face-dropbear', hitW: 24, hitH: 22, label: 'DROP BEAR!' },
  bull:     { tex: 'wl-bull',     face: 'face-bull',     hitW: 34, hitH: 20, label: 'BULL!' },
};

export default class Wildlife extends Entity {
  constructor(scene, o) {
    const def = WILDLIFE_KINDS[o.kind] || WILDLIFE_KINDS.dingo;
    const side = o.side || (simChance(0.5) ? -1 : 1);
    super(scene, {
      group: GROUPS.SOLID, x: centerX(o.d) + side * (ROAD_HALF + 40), d: o.d,
      tex: def.tex, hitW: def.hitW, hitH: def.hitH, depth: 14,
    });
    this.kind = o.kind;
    this.def = def;
    this.solid = true;
    this.side = side;
    this.dir = -side;
    this.off = side * (ROAD_HALF + 36);
    this.speed = o.kind === 'emu' || o.kind === 'magpie' ? 210 : o.kind === 'wombat' ? 70 : 120;
    this.hit = false;
    this.state = 'cross';
    this.shadow = scene.add.image(this.x, this.y, 'puff').setTint(0x000000).setAlpha(0.28).setDepth(4).setScale(1.1, 0.7);
    this.sprite.setAngle((this.dir > 0 ? 90 : -90) + roadAngle(this.d) * DEG);
  }

  get hittable() {
    return this.solid && this.state === 'cross';
  }

  update(dt, game) {
    if (this.state === 'fling') {
      if (this.alive) stepCameraFling(this, dt, game, { duration: WILDLIFE.flingTime, baseScale: 1 });
      return;
    }
    if (this.state !== 'cross') return;
    this.off += this.dir * this.speed * dt;
    this.d += (this.kind === 'magpie' ? 40 : 12) * dt;
    this.x = centerX(this.d) + this.off;
    const face = (this.dir > 0 ? 90 : -90) + roadAngle(this.d) * DEG;
    const bob = this.kind === 'magpie' ? 10 + Math.sin((game.player?.time || 0) * 10) * 6 : 0;
    this.sprite.setPosition(this.x, this.y - bob).setAngle(face);
    this.shadow.setPosition(this.x, this.y).setAlpha(0.28);
    if (Math.abs(this.off) > ROAD_HALF + 220) {
      this.state = 'done';
      this.solid = false;
      this.alive = false;
    }
  }

  onPlayerHit(player, game) {
    if (!this.hittable || this.hit) return;
    player.takeHit({
      damage: WILDLIFE.damage, speedLoss: 0, x: this.x, y: this.y, roo: true, soft: true,
    });
    this.hit = true;
    this.solid = false;
    bus.emit('popup', { text: this.def.label, color: '#ffb86b', size: 22 });
    beginCameraFling(this, player, this.def.face);
  }

  destroy() {
    destroyFlingBits(this);
  }
}

export function wildlifeForZone(zoneId) {
  if (zoneId === 'red') return null; // kangaroos stay on their own hopper
  if (zoneId === 'topend') return 'buffalo';
  if (zoneId === 'kimberley') return 'dingo';
  if (zoneId === 'pilbara') return 'emu';
  if (zoneId === 'nullarbor') return 'camel';
  if (zoneId === 'coastal') return 'magpie';
  if (zoneId === 'snowy') return simChance(0.5) ? 'wombat' : 'dropbear';
  if (zoneId === 'queensland') return 'bull';
  return null;
}
