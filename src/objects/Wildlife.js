// Zone wildlife road hazards. A clip never slows the van: the animal spins
// up toward the camera with a shocked cartoon face, then tumbles off-side.
import Entity, { GROUPS } from './Entity.js';
import { WILDLIFE, ROAD_HALF } from '../config.js';
import { centerX, roadAngle } from '../world/RoadPath.js';
import { simChance } from '../sim/rng.js';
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
  hog:      { tex: 'wl-hog',      face: 'face-hog',      hitW: 30, hitH: 18, label: 'FERAL HOG!' },
  bull:     { tex: 'wl-hog',      face: 'face-hog',      hitW: 30, hitH: 18, label: 'FERAL HOG!' },
};

export default class Wildlife extends Entity {
  constructor(scene, o) {
    const def = WILDLIFE_KINDS[o.kind] || WILDLIFE_KINDS.dingo;
    const side = o.side || (simChance(0.5) ? -1 : 1);
    super(scene, {
      group: GROUPS.SOLID, x: centerX(o.d) + side * (ROAD_HALF + 40), d: o.d,
      tex: def.tex, hitW: def.hitW, hitH: def.hitH, depth: 14,
    });
    this.kind = o.kind === 'bull' ? 'hog' : o.kind;
    this.def = def;
    this.solid = true;
    this.side = side;
    this.dir = -side;
    this.off = side * (ROAD_HALF + 36);
    this.speed = gaitSpeed(this.kind);
    this.hit = false;
    this.state = 'cross';
    this.animT = 0;
    this.shadow = scene.add.image(this.x, this.y, 'puff').setTint(0x000000).setAlpha(0.28).setDepth(4).setScale(1.1, 0.7);
    this.dust = scene.add.image(this.x, this.y, 'puff').setTint(0xc4a070).setAlpha(0).setDepth(5).setScale(0.6, 0.35);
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
    this.animT += dt;
    this.off += this.dir * this.speed * dt;
    this.d += (this.kind === 'magpie' ? 40 : 12) * dt;
    this.x = centerX(this.d) + this.off;
    this.place(game);
    if (Math.abs(this.off) > ROAD_HALF + 220) {
      this.state = 'done';
      this.solid = false;
      this.alive = false;
    }
  }

  place() {
    const face = (this.dir > 0 ? 90 : -90) + roadAngle(this.d) * DEG;
    const t = this.animT;
    const gait = gaitPose(this.kind, t);
    this.sprite
      .setPosition(this.x, this.y - gait.lift)
      .setAngle(face + gait.twist)
      .setScale(gait.sx, gait.sy);
    this.shadow
      .setPosition(this.x, this.y)
      .setScale(1.1 * gait.shadow, 0.7 * gait.shadow)
      .setAlpha(0.28);
    if (this.dust) {
      const puff = gait.dust;
      this.dust
        .setPosition(this.x - this.dir * 16, this.y + 6)
        .setAlpha(puff)
        .setScale(0.5 + puff, 0.28 + puff * 0.4);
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
    this.dust?.destroy();
    this.dust = null;
    destroyFlingBits(this);
  }
}

function gaitSpeed(kind) {
  if (kind === 'emu' || kind === 'magpie' || kind === 'dingo') return 210;
  if (kind === 'wombat') return 78;
  if (kind === 'buffalo') return 96;
  if (kind === 'camel') return 108;
  if (kind === 'hog') return 150;
  if (kind === 'dropbear') return 130;
  return 120;
}

function gaitPose(kind, t) {
  const pose = { lift: 0, twist: 0, sx: 1, sy: 1, shadow: 1, dust: 0 };
  if (kind === 'buffalo') {
    const s = Math.sin(t * 7);
    pose.lift = Math.abs(s) * 3;
    pose.twist = s * 4;
    pose.sy = 1 + s * 0.04;
    pose.dust = 0.18 + Math.abs(s) * 0.22;
  } else if (kind === 'dingo') {
    const s = Math.sin(t * 16);
    pose.lift = Math.abs(s) * 5;
    pose.sx = 1 + s * 0.08;
    pose.sy = 1 - s * 0.06;
    pose.dust = 0.22 + Math.abs(s) * 0.28;
  } else if (kind === 'emu') {
    const s = Math.sin(t * 14);
    pose.lift = 4 + Math.abs(s) * 8;
    pose.twist = s * 7;
    pose.sy = 1 + Math.sin(t * 14 + 0.6) * 0.08;
    pose.dust = 0.12;
  } else if (kind === 'camel') {
    const s = Math.sin(t * 5.2);
    pose.lift = Math.abs(s) * 4;
    pose.twist = s * 9;
    pose.sx = 1 + s * 0.05;
    pose.dust = 0.1;
  } else if (kind === 'magpie') {
    const flap = Math.sin(t * 18);
    pose.lift = 12 + flap * 7;
    pose.sx = 1 + flap * 0.22;
    pose.sy = 1 - flap * 0.08;
    pose.shadow = 0.85;
  } else if (kind === 'wombat') {
    const s = Math.sin(t * 8);
    pose.twist = s * 12;
    pose.lift = Math.abs(s) * 2;
    pose.sx = 1 + Math.abs(s) * 0.06;
    pose.dust = 0.08;
  } else if (kind === 'dropbear') {
    pose.twist = t * 220;
    pose.lift = 8 + Math.abs(Math.sin(t * 11)) * 10;
    pose.sx = 1 + Math.sin(t * 13) * 0.12;
    pose.sy = 1 - Math.sin(t * 13) * 0.1;
  } else if (kind === 'hog') {
    const s = Math.sin(t * 13);
    pose.lift = Math.abs(s) * 5;
    pose.twist = s * 6;
    pose.sx = 1 + s * 0.07;
    pose.dust = 0.2 + Math.abs(s) * 0.26;
  }
  return pose;
}

export function wildlifeForZone(zoneId) {
  if (zoneId === 'red') return null; // kangaroos stay on their own hopper
  if (zoneId === 'topend') return 'buffalo';
  if (zoneId === 'kimberley') return 'dingo';
  if (zoneId === 'pilbara') return 'emu';
  if (zoneId === 'nullarbor') return 'camel';
  if (zoneId === 'coastal') return 'magpie';
  if (zoneId === 'snowy') return simChance(0.5) ? 'wombat' : 'dropbear';
  if (zoneId === 'queensland') return 'hog';
  return null;
}
