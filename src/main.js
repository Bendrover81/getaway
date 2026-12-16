// ---------------------------------------------------------------------------
// main.js  -  Entry point. Creates the Phaser game and registers the scenes.
//
//   Boot  builds the placeholder textures
//   Title  "GETAWAY" title screen (press any key / tap)
//   Game  the world: road, car, obstacles, camera
//   UI    the HUD, speed lines, touch buttons, game-over screen (runs on top)
// ---------------------------------------------------------------------------
import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, GOATCOUNTER_CODE } from './config.js';
import BootScene from './scenes/BootScene.js';
import TitleScene from './scenes/TitleScene.js';
import GameScene from './scenes/GameScene.js';
import UIScene from './scenes/UIScene.js';
import { audio } from './systems/Audio.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#1d1f22',

  // Scale the 480x800 game to fit the window, centred, keeping aspect ratio.
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },

  // 1 mouse + 3 touch pointers (steer with one finger, hold DRIFT with another).
  input: { activePointers: 3 },

  scene: [BootScene, TitleScene, GameScene, UIScene],
};

const game = new Phaser.Game(config);
audio.install(game);

// GoatCounter. The script is added only when GOATCOUNTER_CODE is set in config.js.
const goatCode = String(GOATCOUNTER_CODE || '').trim();
if (goatCode) {
  const tag = document.createElement('script');
  tag.async = true;
  tag.src = 'https://gc.zgo.at/count.js';
  tag.dataset.goatcounter = `https://${goatCode}.goatcounter.com/count`;
  document.head.appendChild(tag);
}

// Handy for debugging in the browser console: `game.scene.keys.Game.player`
window.game = game;
