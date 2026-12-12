// A tiny global event bus so the game scene can tell the HUD scene things
// ("popup", "hit", "gameover") without the two scenes knowing each other.
import Phaser from 'phaser';
export const bus = new Phaser.Events.EventEmitter();
