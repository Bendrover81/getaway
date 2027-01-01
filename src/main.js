// ---------------------------------------------------------------------------
// main.js  -  Entry point. Creates the Phaser game and registers the scenes.
//
//   Boot  builds the placeholder textures
//   Title  "GETAWAY" title screen (press any key / tap)
//   Game  the world: road, car, obstacles, camera
//   UI    the HUD, speed lines, touch buttons, game-over screen (runs on top)
// ---------------------------------------------------------------------------
import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from './config.js';
import BootScene from './scenes/BootScene.js';
import TitleScene from './scenes/TitleScene.js';
import GameScene from './scenes/GameScene.js';
import UIScene from './scenes/UIScene.js';
import { audio } from './systems/Audio.js';
import { injectGoatCounter } from './launch.js';
import { demoOn } from './demo.js';
import { startInputRuntime } from './input/runtime.js';
import { bootTouchOverlay } from './ui/TouchOverlay.js';
import { bootTiltSteer } from './input/tiltSteer.js';
import { radio } from './systems/Radio.js';
import { bossVoice } from './systems/BossVoice.js';
import { registerHomeScreenApp } from './pwa.js';
import './ui/touchOverlay.css';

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

  // Extra pointers so a two-thumb layout can hold steer, drift, and gun together.
  input: { activePointers: 6 },

  scene: [BootScene, TitleScene, GameScene, UIScene],
};

const game = new Phaser.Game(config);
audio.install(game);
radio.load();
bossVoice.load();
startInputRuntime();
bootTouchOverlay();
bootTiltSteer();

const refit = () => {
  try { game.scale.refresh(); } catch (e) { /* ignore */ }
};
window.addEventListener('resize', refit);
window.addEventListener('orientationchange', () => setTimeout(refit, 80));

if (demoOn()) {
  try { document.title = 'Getaway Demo'; } catch (e) { /* ignore */ }
}

// GoatCounter. The script is added only when GOATCOUNTER_CODE is set in config.js.
injectGoatCounter(document);
registerHomeScreenApp();

// Handy for debugging in the browser console: `game.scene.keys.Game.player`
window.game = game;
