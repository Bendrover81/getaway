// ---------------------------------------------------------------------------
// TitleScene.js  -  The title screen: "GETAWAY", the van with its number plate,
// and "press any key / tap to start". The road scrolls behind it for atmosphere.
// ---------------------------------------------------------------------------
import Phaser from 'phaser';
import { GAME_WIDTH as W, GAME_HEIGHT as H, CAR } from '../config.js';
import Road from '../world/Road.js';
import Scenery from '../world/Scenery.js';
import { createPlate } from '../art/plate.js';
import { audio } from '../systems/Audio.js';

export default class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    this.d = 0;                 // how far the backdrop has scrolled
    this.started = false;
    this.cameras.main.setBackgroundColor(0x3d7a37);

    this.road = new Road(this);
    this.scenery = new Scenery(this);
    audio.attach(this);
    this.van = this.add.image(0, 0, 'getaway-vehicle').setDepth(20).setScale(CAR.textureScale * 2.2);

    // Screen-fixed UI (scrollFactor 0 = ignores the scrolling camera)
    const fixed = (o) => o.setScrollFactor(0);
    fixed(this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.38)).setDepth(40);

    const title = fixed(this.add.text(W / 2, 150, 'GETAWAY', {
      fontFamily: 'Arial Black, Arial, Helvetica, sans-serif', fontSize: '150px', fontStyle: 'bold',
      color: '#ffd23f', stroke: '#7a1d00', strokeThickness: 14,
    })).setOrigin(0.5).setDepth(41);
    title.setShadow(0, 10, '#000000', 14, true, true);

    fixed(createPlate(this, W / 2, 285, 1.1)).setDepth(41);

    fixed(this.add.text(W / 2, H - 118, 'ARROWS drive   SPACE drift   A oil   S spikes   D turbo   F gun   P pause   M mute', {
      fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '22px', fontStyle: 'bold', color: '#ffe08a',
      stroke: '#000000', strokeThickness: 5,
    })).setOrigin(0.5).setDepth(41);

    this.prompt = fixed(this.add.text(W / 2, H - 70, 'PRESS ANY KEY  /  TAP TO START', {
      fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '34px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#000000', strokeThickness: 6,
    })).setOrigin(0.5).setDepth(41);
    this.tweens.add({ targets: this.prompt, alpha: { from: 1, to: 0.25 }, duration: 650, yoyo: true, repeat: -1 });

    // any key or tap starts the game (small delay so the key that loaded the page doesn't count)
    this.time.delayedCall(250, () => {
      // M toggles mute and must not also start the run.
      this.input.keyboard.on('keydown', (e) => {
        if (String(e.key || '').toLowerCase() === 'm') return;
        this.start();
      });
      this.input.once('pointerdown', () => this.start());
    });
  }

  start() {
    if (this.started) return;
    this.started = true;
    this.scene.start('Game');
  }

  update(time, delta) {
    const dt = Math.min(delta, 50) / 1000;
    this.d += 520 * dt;
    const cy = -this.d;
    this.cameras.main.setScroll(-W / 2, cy - H / 2);
    const view = { cx: 0, cy, halfW: W / 2 + 40, halfH: H / 2 + 40 };
    this.road.draw(view, 0.8);
    this.scenery.update(view);

    // the van cruises along, gently weaving
    const t = time / 1000;
    this.van.setPosition(Math.sin(t * 0.9) * 40, cy + 90);
    this.van.setAngle(Math.cos(t * 0.9) * 5);
  }
}
