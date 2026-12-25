// A tiny global event bus so the game scene can tell the HUD scene things
// ("popup", "hit", "gameover") without the two scenes knowing each other.
import EventEmitter from '../sim/events.js';
export const bus = new EventEmitter();
