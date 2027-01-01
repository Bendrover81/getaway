// ---------------------------------------------------------------------------
// BootScene.js  -  Builds all placeholder textures in code, then shows the title screen.
// (See art/textures.js. To use real art, load images here instead.)
// ---------------------------------------------------------------------------
import Phaser from 'phaser';
import { createTextures } from '../art/textures.js';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    const base = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || './';
    this.load.image('bend-sign', `${base}art/bendrover-sign.png`);
    this.load.image('jump-sign', `${base}art/bendrover-sign.png`);
  }

  create() {
    createTextures(this);
    this.scene.start('Title');
  }
}
