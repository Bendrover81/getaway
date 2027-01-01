// ---------------------------------------------------------------------------
// Audio.js  -  All sound for GETAWAY, synthesized with the Web Audio API.
// No audio files. A single AudioContext is created on the first key or
// pointer gesture (browser autoplay rules), then shared across restarts.
//
//   master chain:  loops + one-shots -> highpass -> soft clip -> lowpass
//                  -> gentle compressor -> master gain
//   continuous:    V8 rumble, tyre screech / dirt hiss, turbo roar, siren
//   one-shots:     launch tree, weapons, pickups, jumps, crashes, stings
//
// Loops sit on their own gain. Pause suspends the context. Game over and
// scene shutdown fade those loops out and stop every oscillator so a
// restart cannot leave a voice running.
// ---------------------------------------------------------------------------
import { bus } from './bus.js';
import { clamp, damp } from '../utils/math.js';
import { matchesAction, menuIsOpen } from '../input/bindings.js';
import { getSfxVolume, onVolumeChange } from './volumes.js';
import { radio } from './Radio.js';
import { onPadFrame } from '../input/runtime.js';

const MUTE_KEY = 'getaway.muted';
const MASTER = 0.74;

/** Start a loop node once. Safe if the node was already started. */
export function startLoopNode(node) {
  if (!node || typeof node.start !== 'function') return false;
  try {
    node.start();
    return true;
  } catch (e) {
    return false;
  }
}

// Original loops. Frequencies are Hertz. 0 is a rest. Not a recording of anything.
const ZONE_MUSIC = {
  red: {
    drone: 73, eighth: 0.34, filter: 1400,
    phrase: [110, 0, 146.83, 0, 164.81, 196, 0, 164.81, 220, 0, 196, 164.81, 146.83, 0, 130.81, 110],
  },
  topend: {
    drone: 82, eighth: 0.3, filter: 1700,
    phrase: [164.81, 196, 0, 246.94, 220, 0, 196, 164.81, 146.83, 0, 174.61, 196, 0, 220, 164.81, 0],
  },
  kimberley: {
    drone: 65, eighth: 0.38, filter: 900,
    phrase: [130.81, 0, 146.83, 0, 164.81, 0, 146.83, 130.81, 110, 0, 98, 110, 130.81, 0, 146.83, 0],
  },
  pilbara: {
    drone: 55, eighth: 0.28, filter: 720,
    phrase: [110, 110, 0, 82.41, 98, 0, 110, 130.81, 98, 82.41, 0, 73.42, 82.41, 98, 0, 110],
  },
  nullarbor: {
    drone: 49, eighth: 0.46, filter: 480,
    phrase: [98, 0, 0, 110, 0, 0, 87.31, 0, 98, 0, 0, 73.42, 0, 82.41, 0, 0],
  },
  coastal: {
    drone: 98, eighth: 0.3, filter: 1900,
    phrase: [196, 220, 246.94, 0, 220, 196, 174.61, 0, 164.81, 196, 220, 0, 246.94, 220, 196, 0],
  },
  snowy: {
    drone: 87, eighth: 0.4, filter: 1200,
    phrase: [174.61, 0, 164.81, 146.83, 0, 130.81, 146.83, 0, 164.81, 174.61, 0, 196, 174.61, 0, 146.83, 0],
  },
  queensland: {
    drone: 78, eighth: 0.26, filter: 1500,
    phrase: [156, 196, 0, 233, 196, 156, 0, 175, 196, 233, 0, 196, 175, 156, 0, 131],
  },
};

// Fallback boss theme, plus one distinct loop per zone boss.
const BOSS_THEME = {
  drone: 46, eighth: 0.2, filter: 540,
  phrase: [55, 0, 82.41, 0, 73.42, 65.41, 0, 55, 49, 0, 73.42, 0, 82.41, 98, 0, 73.42],
};
const BOSS_THEMES = {
  kev:     { drone: 41, eighth: 0.18, filter: 620, phrase: [82.41, 82.41, 0, 98, 110, 0, 98, 82.41, 73.42, 0, 82.41, 98, 0, 110, 98, 0] },
  swoop:   { drone: 55, eighth: 0.16, filter: 900, phrase: [110, 0, 130.81, 146.83, 0, 164.81, 146.83, 0, 130.81, 110, 0, 98, 110, 130.81, 0, 146.83] },
  ronnie:  { drone: 49, eighth: 0.17, filter: 700, phrase: [98, 110, 123.47, 0, 110, 98, 87.31, 0, 98, 123.47, 146.83, 0, 123.47, 110, 98, 0] },
  duke:    { drone: 46, eighth: 0.15, filter: 780, phrase: [92.5, 92.5, 110, 0, 123.47, 110, 92.5, 0, 82.41, 92.5, 110, 123.47, 0, 110, 92.5, 0] },
  warlord: { drone: 36, eighth: 0.19, filter: 480, phrase: [73.42, 0, 69.3, 73.42, 82.41, 0, 73.42, 65.41, 0, 61.74, 65.41, 73.42, 0, 82.41, 73.42, 0] },
  barry:   { drone: 58, eighth: 0.21, filter: 1100, phrase: [116.54, 130.81, 146.83, 0, 130.81, 116.54, 110, 0, 116.54, 146.83, 164.81, 0, 146.83, 130.81, 116.54, 0] },
  reg:     { drone: 52, eighth: 0.16, filter: 640, phrase: [103.83, 0, 98, 103.83, 116.54, 0, 98, 87.31, 103.83, 0, 116.54, 130.81, 0, 116.54, 103.83, 0] },
  clive:   { drone: 44, eighth: 0.18, filter: 560, phrase: [87.31, 98, 0, 110, 98, 87.31, 0, 82.41, 87.31, 98, 110, 0, 123.47, 110, 98, 0] },
};

// Per-ride engine. Gains are fractions of the engine bus (engG), kept warm and
// a bit soft so a long chase does not fatigue the ear.
const ENGINES = {
  v8: {
    base: 28, range: 62, cut: 180, cutRange: 480, lp: 420,
    saw: 0.38, tri: 0.62, harm: 0.28, harmMul: 2.01, sub: 0.82,
    noise: 0.028, whine: 0, whineBase: 400, whineRange: 200,
    throb: 0.2, throbHz: 27, gears: 4, shiftDip: 0.24, shiftTime: 0.14, bark: 0.11,
    flutter: 0, clatter: 0, clatterHz: 18,
  },
  blower: {
    base: 40, range: 98, cut: 300, cutRange: 920, lp: 760,
    saw: 0.5, tri: 0.26, harm: 0.32, harmMul: 2, sub: 0.4,
    noise: 0.02, whine: 0.09, whineBase: 640, whineRange: 1900,
    throb: 0.1, throbHz: 34, gears: 4, shiftDip: 0.18, shiftTime: 0.11, bark: 0.16,
    flutter: 0, clatter: 0, clatterHz: 20,
  },
  turbo: {
    base: 46, range: 122, cut: 340, cutRange: 1180, lp: 880,
    saw: 0.38, tri: 0.3, harm: 0.28, harmMul: 2.02, sub: 0.34,
    noise: 0.022, whine: 0.028, whineBase: 880, whineRange: 1500,
    throb: 0.08, throbHz: 44, gears: 5, shiftDip: 0.28, shiftTime: 0.1, bark: 0.18,
    flutter: 0.08, clatter: 0, clatterHz: 24,
  },
  diesel: {
    base: 24, range: 46, cut: 150, cutRange: 340, lp: 320,
    saw: 0.2, tri: 0.58, harm: 0.1, harmMul: 2, sub: 0.78,
    noise: 0.04, whine: 0.012, whineBase: 360, whineRange: 420,
    throb: 0.24, throbHz: 16, gears: 3, shiftDip: 0.16, shiftTime: 0.16, bark: 0.07,
    flutter: 0, clatter: 0.075, clatterHz: 22,
  },
};

function loadMuted() {
  try { return localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { return false; }
}

function saveMuted(muted) {
  try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) { /* private mode */ }
}

class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = loadMuted();
    this.unlocked = false;
    this.failed = false;
    this.paused = false;
    this.installed = false;
    this.overPlayed = false;
    this.lastLaunch = null;
    this.runId = 0;
    this.loopStopTimer = 0;
    this.builtLoops = false;
    this.loopsSilenced = false;
    this.live = new Set();
    this.shots = new Set();
    this.sources = [];
    this.loopNodes = [];
    this.rev = 0;
    this.gear = 1;
    this.shiftT = 0;
    this.barkT = 0;
    this.sirenClock = 0;
    this.sirenAmp = 0;
    this.tyreA = 0;
    this.tyreD = 0;
    this.turboAmp = 0;
    this.game = null;
    this.samples = {};
    this.samplesReady = false;
    this.sampleLoadStarted = false;
    this.sampleNodes = null;
  }

  // -------------------------------------------------------------------------
  // Lifecycle
  install(game) {
    if (this.installed) return;
    this.installed = true;
    this.game = game;
    window.audio = this;
    window.addEventListener('keydown', (e) => this.onKey(e), true);
    window.addEventListener('pointerdown', () => this.onPointer(), true);
    this.padMuteWas = false;
    onPadFrame((pad) => {
      const down = !!pad?.mute;
      if (down && !this.padMuteWas && !menuIsOpen()) this.toggleMute();
      this.padMuteWas = down;
    });
    bus.on('launch', (o) => this.onLaunch(o && o.stage));
    bus.on('pickup', (o) => this.pickup(o && o.type));
    bus.on('copKill', (o) => this.copDown(o && o.kind));
    bus.on('turboStart', () => this.turboPunch());
    onVolumeChange(() => this.applySfxVolume());
  }

  /** Unlock when this scene receives a real gesture. Safe to call twice. */
  attach(scene) {
    const unlock = () => this.unlock();
    scene.input.on('pointerdown', unlock);
    if (scene.input.keyboard) scene.input.keyboard.on('keydown', unlock);
    scene.events.once('shutdown', () => {
      scene.input.off('pointerdown', unlock);
      if (scene.input.keyboard) scene.input.keyboard.off('keydown', unlock);
    });
  }

  sceneUp(key) {
    const sm = this.game && this.game.scene;
    if (!sm) return false;
    return sm.isActive(key) || sm.isPaused(key);
  }

  onPointer() {
    if (this.sceneUp('Title') || this.sceneUp('Game')) this.unlock();
  }

  onKey(e) {
    if (!e || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const title = this.sceneUp('Title');
    const playing = this.sceneUp('Game');
    if (!title && !playing) return;
    this.unlock();
    // Pause and restart belong to the game. Mute is the only key this owns.
    // The controls menu eats keys while it is open.
    if (menuIsOpen()) return;
    if (matchesAction('mute', e)) this.toggleMute();
  }

  unlock() {
    if (this.failed) return;
    if (!this.ctx) this.build();
    if (!this.ctx) return;
    if (!this.paused && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.unlocked = true;
    this.loadSamples();
  }

  toggleMute() {
    this.muted = !this.muted;
    saveMuted(this.muted);
    this.applyMute();
    radio.applyVolume();
    return this.muted;
  }

  applySfxVolume() {
    const v = getSfxVolume();
    if (this.sfx) this.sfx.gain.value = 0.9 * v;
    if (this.loopsGain && this.ctx && !this.loopsSilenced) {
      const t = this.ctx.currentTime;
      this.loopsGain.gain.cancelScheduledValues(t);
      this.loopsGain.gain.setValueAtTime(Math.max(0.0001, v), t);
    }
  }

  applyMute() {
    if (!this.master || !this.ctx) return;
    const t = this.ctx.currentTime;
    const v = this.muted ? 0.0001 : MASTER;
    const g = this.master.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(0.0001, g.value || 0.0001), t);
    g.exponentialRampToValueAtTime(v, t + 0.035);
  }

  onPause() {
    if (this.paused) return;
    this.paused = true;
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }

  onResume() {
    this.paused = false;
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  /** Stop every voice. Called on shutdown and before a restart. */
  onSceneEnd() {
    this.runId += 1;
    if (this.loopStopTimer) {
      clearTimeout(this.loopStopTimer);
      this.loopStopTimer = 0;
    }
    this.paused = false;
    this.overPlayed = false;
    this.lastLaunch = null;
    this.loopsSilenced = false;
    this.rev = 0;
    this.gear = 1;
    this.shiftT = 0;
    this.barkT = 0;
    this.sirenClock = 0;
    this.sirenAmp = 0;
    this.tyreA = 0;
    this.tyreD = 0;
    this.turboAmp = 0;
    this.musicT = 0;
    this.musicStep = -1;
    this.stopLoops();
    this.stopShots();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  onGameOver(reason) {
    if (this.overPlayed) return;
    this.overPlayed = true;
    this.silenceLoops();
    if (reason === 'crocs') this.croc();
    else if (reason === 'busted') this.bustedSting();
    else if (reason === 'demo') { /* demo complete: silence the chase, no wreck sting */ }
    else this.wreckedSting();
    const run = this.runId;
    this.loopStopTimer = setTimeout(() => {
      this.loopStopTimer = 0;
      if (this.runId !== run) return;
      this.stopLoops();
    }, 420);
  }

  // -------------------------------------------------------------------------
  // Graph
  build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { this.failed = true; return; }
    try {
      this.ctx = new AC({ latencyHint: 'interactive' });
    } catch (e) {
      this.failed = true;
      return;
    }
    const ctx = this.ctx;
    this.noiseBuf = this.makeNoise();

    this.loopsGain = ctx.createGain();
    this.loopsGain.gain.value = 1;
    this.sfx = ctx.createGain();
    this.sfx.gain.value = 0.9 * getSfxVolume();

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 30;
    hp.Q.value = 0.7;

    const clip = ctx.createWaveShaper();
    clip.curve = this.makeClip();
    clip.oversample = '2x';

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 7000;
    lp.Q.value = 0.5;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 20;
    comp.ratio.value = 2.6;
    comp.attack.value = 0.008;
    comp.release.value = 0.22;

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0.0001 : MASTER;

    this.loopsGain.connect(hp);
    this.sfx.connect(hp);
    hp.connect(clip);
    clip.connect(lp);
    lp.connect(comp);
    comp.connect(this.master);
    this.master.connect(ctx.destination);
  }

  makeNoise() {
    const seconds = 2;
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.996 * b0 + white * 0.028;
      b1 = 0.97 * b1 + white * 0.06;
      data[i] = b0 * 0.65 + b1 * 0.45 + white * 0.12;
    }
    let peak = 0.001;
    for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(data[i]));
    const inv = 0.85 / peak;
    for (let i = 0; i < len; i++) data[i] *= inv;
    return buf;
  }

  makeClip() {
    const n = 2048;
    const curve = new Float32Array(n);
    const a = 1.55;
    const norm = Math.tanh(a);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * a) / norm;
    }
    return curve;
  }

  glide(param, value, tau) {
    if (!this.ctx || !param) return;
    const t = this.ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
    param.setTargetAtTime(value, t, tau);
  }

  // -------------------------------------------------------------------------
  // Continuous voices, retargeted every frame from GameScene
  sync(state) {
    try {
      if (!this.unlocked || !this.ctx || this.failed || this.paused) return;
      if (!state || state.gameOver || state.dead) {
        this.silenceLoops();
        return;
      }
      this.ensureLoops();
      const dt = state.dt || 0.016;
      this.renderEngine(state, dt);
      this.renderTyres(state, dt);
      this.renderTurbo(state, dt);
      this.renderSiren(state, dt);
      this.renderMusic(dt, state.music);
    } catch (e) {
      // A sound error must never freeze driving or the pause / resume path.
    }
  }

  /** Title screen (and anywhere the game loop is not calling sync). */
  tick(dt) {
    try {
      if (!this.unlocked || !this.ctx || this.failed || this.paused) return;
      if (this.sceneUp('Game')) return;
      this.ensureLoops();
      this.renderMusic(dt || 0.016, null);
    } catch (e) {
      // Title taps unlock audio. A loop error here used to kill PLAY.
    }
  }

  ensureLoops() {
    if (this.builtLoops || !this.ctx) return;
    const ctx = this.ctx;
    this.loopsSilenced = false;
    const t = ctx.currentTime;
    this.loopsGain.gain.cancelScheduledValues(t);
    this.loopsGain.gain.setValueAtTime(1, t);

    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.value = 46;
    const tri = ctx.createOscillator();
    tri.type = 'triangle';
    tri.frequency.value = 46;
    tri.detune.value = 7;
    const grit = ctx.createOscillator();
    grit.type = 'sawtooth';
    grit.frequency.value = 55;
    grit.detune.value = 14;

    const engineMix = ctx.createGain();
    const sawG = ctx.createGain();
    sawG.gain.value = 0.62;
    const triG = ctx.createGain();
    triG.gain.value = 0.48;
    const gritG = ctx.createGain();
    gritG.gain.value = 0.0001;
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.value = 28;
    const harm = ctx.createOscillator();
    harm.type = 'sawtooth';
    harm.frequency.value = 90;
    const whine = ctx.createOscillator();
    whine.type = 'sine';
    whine.frequency.value = 900;
    const subG = ctx.createGain();
    subG.gain.value = 0.0001;
    const harmG = ctx.createGain();
    harmG.gain.value = 0.0001;
    const whineG = ctx.createGain();
    whineG.gain.value = 0;

    saw.connect(sawG); sawG.connect(engineMix);
    tri.connect(triG); triG.connect(engineMix);
    grit.connect(gritG); gritG.connect(engineMix);
    sub.connect(subG); subG.connect(engineMix);
    harm.connect(harmG); harmG.connect(engineMix);
    whine.connect(whineG); whineG.connect(this.loopsGain);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuf;
    noise.loop = true;
    const engNoiseF = ctx.createBiquadFilter();
    engNoiseF.type = 'lowpass';
    engNoiseF.frequency.value = 240;
    engNoiseF.Q.value = 0.5;
    const engNoiseG = ctx.createGain();
    engNoiseG.gain.value = 0.0001;
    noise.connect(engNoiseF); engNoiseF.connect(engNoiseG); engNoiseG.connect(engineMix);

    const clatterF = ctx.createBiquadFilter();
    clatterF.type = 'bandpass';
    clatterF.frequency.value = 180;
    clatterF.Q.value = 1.4;
    const clatterG = ctx.createGain();
    clatterG.gain.value = 0;
    noise.connect(clatterF); clatterF.connect(clatterG); clatterG.connect(engineMix);

    const flutterF = ctx.createBiquadFilter();
    flutterF.type = 'bandpass';
    flutterF.frequency.value = 1400;
    flutterF.Q.value = 2.2;
    const flutterG = ctx.createGain();
    flutterG.gain.value = 0;
    noise.connect(flutterF); flutterF.connect(flutterG); flutterG.connect(this.loopsGain);

    const shaper = ctx.createWaveShaper();
    shaper.curve = this.makeClip();
    shaper.oversample = '2x';
    const engF = ctx.createBiquadFilter();
    engF.type = 'lowpass';
    engF.frequency.value = 280;
    engF.Q.value = 0.65;
    const engG = ctx.createGain();
    engG.gain.value = 0.0001;
    engineMix.connect(shaper); shaper.connect(engF); engF.connect(engG); engG.connect(this.loopsGain);

    const asphalt = ctx.createBiquadFilter();
    asphalt.type = 'bandpass';
    asphalt.frequency.value = 1600;
    asphalt.Q.value = 2.1;
    const asphaltG = ctx.createGain();
    asphaltG.gain.value = 0;
    noise.connect(asphalt); asphalt.connect(asphaltG); asphaltG.connect(this.loopsGain);

    const dirt = ctx.createBiquadFilter();
    dirt.type = 'bandpass';
    dirt.frequency.value = 520;
    dirt.Q.value = 0.65;
    const dirtG = ctx.createGain();
    dirtG.gain.value = 0;
    noise.connect(dirt); dirt.connect(dirtG); dirtG.connect(this.loopsGain);

    const turboF = ctx.createBiquadFilter();
    turboF.type = 'bandpass';
    turboF.frequency.value = 700;
    turboF.Q.value = 0.75;
    const turboG = ctx.createGain();
    turboG.gain.value = 0;
    noise.connect(turboF); turboF.connect(turboG); turboG.connect(this.loopsGain);

    const turboSaw = ctx.createOscillator();
    turboSaw.type = 'sawtooth';
    turboSaw.frequency.value = 62;
    const turboSawG = ctx.createGain();
    turboSawG.gain.value = 0;
    turboSaw.connect(turboSawG); turboSawG.connect(this.loopsGain);

    const sirenF = ctx.createBiquadFilter();
    sirenF.type = 'lowpass';
    sirenF.frequency.value = 1900;
    sirenF.Q.value = 0.6;
    const siren = ctx.createOscillator();
    siren.type = 'triangle';
    siren.frequency.value = 680;
    const siren2 = ctx.createOscillator();
    siren2.type = 'sine';
    siren2.frequency.value = 1360;
    const sirenG = ctx.createGain();
    sirenG.gain.value = 0;
    const siren2G = ctx.createGain();
    siren2G.gain.value = 0;
    siren.connect(sirenG); sirenG.connect(sirenF);
    siren2.connect(siren2G); siren2G.connect(sirenF);
    sirenF.connect(this.loopsGain);

    this.sirenBank = [];
    for (let i = 0; i < 3; i++) {
      const osc = ctx.createOscillator();
      osc.type = i === 2 ? 'sawtooth' : 'triangle';
      osc.frequency.value = 640;
      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.value = 980;
      const g = ctx.createGain();
      g.gain.value = 0;
      const g2 = ctx.createGain();
      g2.gain.value = 0;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 2100;
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      osc.connect(g); g.connect(f);
      osc2.connect(g2); g2.connect(f);
      if (pan) { f.connect(pan); pan.connect(this.loopsGain); }
      else f.connect(this.loopsGain);
      // Started once with the other loop sources below. A second start()
      // throws InvalidStateError and used to freeze the whole game loop.
      this.sirenBank.push({ osc, osc2, g, g2, f, pan });
    }

    const gravel = ctx.createBiquadFilter();
    gravel.type = 'bandpass';
    gravel.frequency.value = 980;
    gravel.Q.value = 1.35;
    const gravelG = ctx.createGain();
    gravelG.gain.value = 0;
    noise.connect(gravel); gravel.connect(gravelG); gravelG.connect(this.loopsGain);

    const squeal = ctx.createOscillator();
    squeal.type = 'sawtooth';
    squeal.frequency.value = 1400;
    const squealF = ctx.createBiquadFilter();
    squealF.type = 'bandpass';
    squealF.frequency.value = 1800;
    squealF.Q.value = 4;
    const squealG = ctx.createGain();
    squealG.gain.value = 0;
    squeal.connect(squealF); squealF.connect(squealG); squealG.connect(this.loopsGain);

    const drone = ctx.createOscillator();
    drone.type = 'sawtooth';
    drone.frequency.value = 73;
    const droneF = ctx.createBiquadFilter();
    droneF.type = 'lowpass';
    droneF.frequency.value = 280;
    droneF.Q.value = 3.2;
    const droneG = ctx.createGain();
    droneG.gain.value = 0.0001;
    drone.connect(droneF); droneF.connect(droneG); droneG.connect(this.loopsGain);

    this.vox = {
      saw, tri, grit, gritG, sawG, triG, sub, harm, whine, subG, harmG, whineG,
      noise, engNoiseF, engNoiseG, engF, engG, clatterG, flutterG,
      asphalt, asphaltG, dirt, dirtG, turboF, turboG, turboSaw, turboSawG,
      siren, siren2, sirenG, siren2G,
      gravel, gravelG, squeal, squealG, drone, droneF, droneG,
    };
    this.sources = [saw, tri, grit, sub, harm, whine, noise, turboSaw, siren, siren2, squeal, drone];
    this.loopNodes = [
      saw, tri, grit, sub, harm, whine, sawG, triG, gritG, subG, harmG, whineG,
      noise, engNoiseF, engNoiseG, engineMix, shaper, engF, engG, clatterF, clatterG, flutterF, flutterG,
      asphalt, asphaltG, dirt, dirtG, turboF, turboG, turboSaw, turboSawG, siren, siren2, sirenG, siren2G, sirenF,
      gravel, gravelG, squeal, squealF, squealG, drone, droneF, droneG,
    ];
    for (const slot of this.sirenBank || []) {
      this.sources.push(slot.osc, slot.osc2);
      this.loopNodes.push(slot.osc, slot.osc2, slot.g, slot.g2, slot.f, slot.pan);
    }
    for (const s of this.sources) {
      this.live.add(s);
      s.onended = () => this.live.delete(s);
      startLoopNode(s);
    }
    this.builtLoops = true;
    this.ensureSampleLoops();
  }

  /** Load bundled CC0 recordings. Synth stays as the fallback if a file fails. */
  loadSamples() {
    if (this.sampleLoadStarted || !this.ctx) return;
    this.sampleLoadStarted = true;
    const base = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || '/';
    const files = {
      engine: 'audio/engine.ogg',
      engineHigh: 'audio/engine-high.ogg',
      tire: 'audio/tire.ogg',
      turbo: 'audio/turbo.ogg',
      siren: 'audio/siren.ogg',
      crash: 'audio/crash.ogg',
      impact: 'audio/impact.ogg',
    };
    const jobs = Object.entries(files).map(async ([key, rel]) => {
      try {
        const res = await fetch(`${base}${rel}`);
        if (!res.ok) return;
        const raw = await res.arrayBuffer();
        this.samples[key] = await this.ctx.decodeAudioData(raw.slice(0));
      } catch (e) { /* keep the synth fallback for this voice */ }
    });
    Promise.all(jobs).then(() => {
      this.samplesReady = !!(this.samples.engine && this.samples.tire);
      if (this.builtLoops) this.ensureSampleLoops();
    });
  }

  ensureSampleLoops() {
    if (!this.ctx || this.sampleNodes || !this.samples.engine) return;
    const ctx = this.ctx;
    const mk = (buf, loop) => {
      if (!buf) return null;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = !!loop;
      const g = ctx.createGain();
      g.gain.value = 0.0001;
      src.connect(g);
      g.connect(this.loopsGain);
      src.start();
      this.live.add(src);
      this.sources.push(src);
      this.loopNodes.push(src, g);
      return { src, g };
    };
    this.sampleNodes = {
      engine: mk(this.samples.engine, true),
      engineHigh: mk(this.samples.engineHigh, true),
      tire: mk(this.samples.tire, true),
      turbo: mk(this.samples.turbo, true),
      siren: mk(this.samples.siren, true),
    };
  }

  playSample(key, gain = 0.2) {
    if (!this.ctx || !this.samples[key] || this.paused) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = this.samples[key];
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    g.connect(this.sfx);
    src.start();
    this.shots.add(src);
    src.onended = () => { this.shots.delete(src); try { src.disconnect(); g.disconnect(); } catch (e) {} };
    return true;
  }

  renderEngine(state, dt) {
    const v = this.vox;
    const profile = ENGINES[state.engine] || ENGINES.v8;
    let target;
    if (state.launch) {
      const pulse = 0.5 + 0.5 * Math.sin((state.launchT || 0) * (profile.throbHz * 0.45));
      const hold = state.throttle ? 1 : 0.78;
      target = (0.34 + pulse * 0.5) * hold;
    } else {
      target = clamp(state.speed || 0, 0, 1.25);
      if (state.turbo) target = Math.min(1.45, target + 0.18);
      if (state.throttle) target = Math.min(1.45, target + 0.06);
    }
    const tau = state.throttle || state.launch ? 9.5 : 5.2;
    this.rev = damp(this.rev, target, state.launch ? 14 : tau, dt);
    const drive = Math.max(state.launch ? 0.4 : 0.18, this.rev);

    const steps = profile.gears;
    const pos = clamp(drive, 0, 0.999) * steps;
    const gearNow = 1 + Math.floor(pos);
    const within = pos - Math.floor(pos);
    if (!state.launch && gearNow > this.gear) {
      this.shiftT = profile.shiftTime;
      this.barkT = 0.09;
    }
    this.gear = state.launch ? 1 : gearNow;
    const dip = this.shiftT > 0 ? profile.shiftDip * (this.shiftT / profile.shiftTime) : 0;
    this.shiftT = Math.max(0, this.shiftT - dt);
    this.barkT = Math.max(0, this.barkT - dt);

    const rpm = state.launch ? drive : (0.4 + within * 0.6) * (1 - dip);
    const freq = profile.base + profile.range * rpm;
    const t = this.ctx.currentTime;
    const pulse = 0.5 + 0.5 * Math.sin(t * profile.throbHz * (0.55 + drive));
    const throb = 1 - profile.throb + profile.throb * pulse;
    const cut = (profile.cut + drive * profile.cutRange + (state.turbo ? 180 : 0) + (state.throttle ? 80 : 0))
      * (state.airborne ? 0.82 : 1);
    const gain = (0.05 + drive * 0.12 + (state.turbo ? 0.03 : 0)) * (state.airborne ? 0.78 : 1) * throb;

    this.glide(v.saw.frequency, freq, 0.04);
    this.glide(v.tri.frequency, freq * 0.995, 0.04);
    this.glide(v.sub.frequency, freq * 0.5, 0.05);
    this.glide(v.harm.frequency, freq * profile.harmMul, 0.05);
    this.glide(v.grit.frequency, freq * 1.5, 0.05);
    this.glide(v.whine.frequency, profile.whineBase + drive * drive * profile.whineRange, 0.06);
    this.glide(v.engF.frequency, Math.min(profile.lp + cut * 0.35, cut), 0.07);
    this.glide(v.engNoiseF.frequency, 120 + drive * 200, 0.1);
    this.glide(v.engG.gain, gain, state.throttle ? 0.04 : 0.07);
    this.glide(v.sawG.gain, profile.saw, 0.1);
    this.glide(v.triG.gain, profile.tri, 0.1);
    this.glide(v.subG.gain, profile.sub, 0.1);
    this.glide(v.harmG.gain, profile.harm * drive, 0.1);
    this.glide(v.engNoiseG.gain, profile.noise * (0.4 + drive), 0.1);
    this.glide(v.whineG.gain, profile.whine * drive * drive, 0.08);
    const bark = this.barkT > 0 ? profile.bark * (this.barkT / 0.09) : (state.turbo ? profile.bark * 0.35 : 0);
    this.glide(v.gritG.gain, bark, 0.03);

    let clack = 0;
    if (profile.clatter) {
      const ph = (t * profile.clatterHz * (0.7 + drive)) % 1;
      clack = ph < 0.05 ? profile.clatter : 0;
    }
    this.glide(v.clatterG.gain, clack, 0.012);
    let flut = 0;
    if (profile.flutter && (this.shiftT > 0 || (state.turbo && Math.sin(t * 70) > 0.2))) {
      flut = Math.sin(t * 95) > 0 ? profile.flutter : profile.flutter * 0.15;
    }
    this.glide(v.flutterG.gain, flut, 0.02);

    // Real recorded V8 loop, pitch-shifted with RPM. Synth stays muted while this runs.
    const sn = this.sampleNodes;
    if (sn?.engine) {
      const rate = clamp(0.72 + rpm * 0.85 + (this.shiftT > 0 ? -0.08 : 0), 0.62, 1.85);
      this.glide(sn.engine.src.playbackRate, rate, 0.05);
      this.glide(sn.engine.g.gain, 0.22 + drive * 0.28, 0.06);
      if (sn.engineHigh) {
        const hi = clamp((drive - 0.55) / 0.5, 0, 1);
        this.glide(sn.engineHigh.src.playbackRate, rate * 1.04, 0.05);
        this.glide(sn.engineHigh.g.gain, hi * 0.16, 0.08);
      }
      this.glide(v.engG.gain, 0.0001, 0.05);
    }
  }

  renderTyres(state, dt) {
    const v = this.vox;
    const moving = (state.speed || 0) > 0.12 && !state.airborne && !state.launch;
    const slip = clamp(state.slip || 0, 0, 1.2);
    const dirt = clamp((state.dirt - 0.22) / 0.5, 0, 1);
    let asphalt = 0;
    let gravel = 0;
    if (moving && state.drift && slip > 0.08) {
      const inten = clamp(slip / 0.42, 0, 1) * (0.42 + Math.min(1, state.speed) * 0.58);
      asphalt = inten * (1 - dirt);
      gravel = inten * dirt;
    } else if (moving && slip > 0.12 && state.dirt > 0.45) {
      gravel = clamp(slip / 0.5, 0, 1) * (0.32 + Math.min(1, state.speed) * 0.4) * clamp(state.dirt, 0, 1);
    }
    const aRate = asphalt > this.tyreA ? 22 : 8;
    const dRate = gravel > this.tyreD ? 16 : 7;
    this.tyreA = damp(this.tyreA, asphalt, aRate, dt);
    this.tyreD = damp(this.tyreD, gravel, dRate, dt);
    const t = this.ctx.currentTime;
    const crackle = 0.78 + 0.22 * Math.sin(t * 53);
    const speed = Math.min(1.2, state.speed || 0);
    const roll = moving ? clamp(state.dirt || 0, 0, 1) * (0.28 + speed * 0.5) : 0;
    this.glide(v.asphalt.frequency, 1300 + speed * 800 + slip * 240, 0.05);
    this.glide(v.asphaltG.gain, this.tyreA * (1 - dirt) * 0.07, 0.04);
    this.glide(v.dirt.frequency, 380 + speed * 160, 0.08);
    this.glide(v.dirtG.gain, Math.max(this.tyreD, roll * 0.45) * 0.045 * crackle, 0.05);
    this.glide(v.gravel.frequency, 720 + speed * 420 + slip * 180, 0.06);
    this.glide(v.gravelG.gain, Math.max(this.tyreD * 0.8, roll) * 0.055 * crackle, 0.04);
    this.glide(v.squeal.frequency, 980 + slip * 1600 + speed * 360, 0.05);
    this.glide(v.squealG.gain, this.tyreA * (1 - dirt * 0.85) * 0.028, 0.04);
    const tire = this.sampleNodes?.tire;
    if (tire) {
      const amt = Math.max(this.tyreA, this.tyreD * 0.7);
      this.glide(tire.g.gain, amt * 0.34, amt > 0.05 ? 0.04 : 0.1);
      this.glide(tire.src.playbackRate, 0.92 + slip * 0.28 + speed * 0.08, 0.06);
      this.glide(v.squealG.gain, 0.0001, 0.05);
      this.glide(v.asphaltG.gain, this.tyreA * 0.02, 0.05);
    }
  }

  /**
   * Original music, one loop per zone, all synthesized here.
   * `music.cue` is 'drive' | 'approach' | 'boss' (see BossGate.js).
   * Approach darkens the zone loop. Boss plays the placeholder theme.
   * The title screen has no cue and uses the Red Centre loop.
   */
  renderMusic(dt, music) {
    const v = this.vox;
    if (!v?.drone) return;
    const cue = music?.cue || 'drive';
    const zone = music?.zone || 'red';
    const boss = cue === 'boss';
    const approach = cue === 'approach';
    const theme = boss ? (BOSS_THEMES[music?.boss] || BOSS_THEME) : (ZONE_MUSIC[zone] || ZONE_MUSIC.red);
    this.musicT = (this.musicT || 0) + (dt || 0.016);
    const eighth = theme.eighth * (approach ? 1.16 : 1);
    const step = Math.floor(this.musicT / eighth);
    if (step !== this.musicStep) {
      this.musicStep = step;
      const phrase = theme.phrase;
      let f = phrase[step % phrase.length];
      if (f && approach) f *= 0.84;
      const gain = (boss ? 0.04 : 0.028) * (approach ? 0.72 : 1);
      const filter = theme.filter * (approach ? 0.55 : 1);
      if (f) {
        this.tone({
          type: boss ? 'square' : 'triangle', freq: f, dur: eighth * 0.86,
          gain, attack: 0.012, filter, q: boss ? 0.4 : 0.6,
        });
        this.tone({
          type: 'sine', freq: f / 2, dur: eighth * 0.7,
          gain: gain * 0.55, attack: 0.01, filter: Math.min(700, filter),
        });
      }
      if (boss && step % 8 === 0) {
        this.tone({
          type: 'sawtooth', freq: 415, dur: 0.12, gain: 0.012, attack: 0.004,
          filter: 900, q: 0.5,
        });
      }
      if (!boss && step % 2 === 0) {
        this.noise({
          dur: 0.045, gain: step % 4 === 0 ? 0.012 : 0.005, attack: 0.002,
          filter: approach ? 900 : 2200, filterType: 'highpass', q: 0.5,
        });
      }
      if (boss && step % 2 === 0) {
        this.tone({
          type: 'sine', freq: 49, dur: 0.08, gain: 0.03, attack: 0.004, filter: 180,
        });
      }
    }
    const t = this.ctx.currentTime;
    const base = theme.drone * (approach ? 0.9 : 1);
    const wob = base + (approach ? 1.2 : 3) * Math.sin(t * (approach ? 0.28 : 0.45));
    this.glide(v.drone.frequency, wob, 0.12);
    this.glide(v.droneF.frequency, (approach || boss ? 140 : 220) + 70 * (0.5 + 0.5 * Math.sin(t * 0.27)), 0.2);
    const droneGain = (boss ? 0.03 : 0.018) + (approach ? 0.008 : 0.004) * Math.sin(t * 4.2);
    this.glide(v.droneG.gain, droneGain, 0.15);
  }

  /** Short original sting when a run reaches a zone for the first time. */
  zoneSting() {
    const notes = [392, 523.25, 659.25, 784];
    for (let i = 0; i < notes.length; i++) {
      this.tone({
        type: 'triangle', freq: notes[i], dur: 0.2, gain: 0.06, attack: 0.008,
        when: i * 0.07, filter: 2400, q: 0.4,
      });
    }
  }

  thunder() {
    this.noise({
      dur: 0.55, gain: 0.16, attack: 0.01,
      filter: 280, filterTo: 80, filterType: 'lowpass', q: 0.4,
    });
    this.tone({ type: 'sine', freq: 70, freqTo: 32, dur: 0.6, gain: 0.1, attack: 0.01 });
  }

  gust() {
    this.noise({
      dur: 0.35, gain: 0.05, attack: 0.04,
      filter: 900, filterTo: 400, filterType: 'bandpass', q: 0.5,
    });
  }

  renderTurbo(state, dt) {
    const v = this.vox;
    const on = !!state.turbo && !state.airborne;
    this.turboAmp = damp(this.turboAmp, on ? 1 : 0, on ? 16 : 5.5, dt);
    const t = this.ctx.currentTime;
    const whoosh = 560 + (0.5 + 0.5 * Math.sin(t * 5.5)) * 780;
    this.glide(v.turboF.frequency, whoosh, 0.06);
    this.glide(v.turboG.gain, this.turboAmp * 0.07, 0.05);
    this.glide(v.turboSaw.frequency, 58 + this.turboAmp * 28, 0.08);
    this.glide(v.turboSawG.gain, this.turboAmp * 0.035, 0.06);
    const turbo = this.sampleNodes?.turbo;
    if (turbo) {
      this.glide(turbo.g.gain, this.turboAmp * 0.28, 0.05);
      this.glide(turbo.src.playbackRate, 0.95 + this.turboAmp * 0.2, 0.06);
      this.glide(v.turboG.gain, 0.0001, 0.05);
      this.glide(v.turboSawG.gain, 0.0001, 0.05);
    }
  }

  sirenTone(kind, t) {
    if (kind === 'yelp') {
      const s = Math.sin(t * Math.PI * 2 * 3.35);
      const shaped = Math.sign(s) * Math.pow(Math.abs(s), 0.16);
      const freq = 690 + (shaped * 0.5 + 0.5) * 580;
      return { freq, freq2: freq * 1.5, g2: 0.01, tau: 0.016 };
    }
    if (kind === 'hilo') {
      const high = Math.sin(t * Math.PI * 2 * 1.55) >= 0;
      return { freq: high ? 790 : 515, freq2: high ? 1185 : 515, g2: high ? 0.016 : 0.003, tau: 0.01 };
    }
    if (kind === 'patrol') {
      const s = Math.sin(t * Math.PI * 2 * 0.42);
      const shaped = Math.sign(s) * Math.pow(Math.abs(s), 0.45);
      const freq = 280 + (shaped * 0.5 + 0.5) * 160;
      return { freq, freq2: freq * 1.5, g2: 0.018, tau: 0.07 };
    }
    const s = Math.sin(t * Math.PI * 2 * 0.7);
    const shaped = Math.sign(s) * Math.pow(Math.abs(s), 0.32);
    const freq = 550 + (shaped * 0.5 + 0.5) * 310;
    return { freq, freq2: freq * 2, g2: 0.012, tau: 0.05 };
  }

  renderSiren(state, dt) {
    const v = this.vox;
    const voices = Array.isArray(state.sirens) && state.sirens.length
      ? state.sirens
      : [{ kind: state.sirenKind || 'wail', level: state.siren || 0, pan: 0 }];
    const target = state.launch ? 0 : clamp(voices[0]?.level || state.siren || 0, 0, 1);
    const rise = target > this.sirenAmp;
    this.sirenAmp = damp(this.sirenAmp, target, rise ? 2.3 : 1.55, dt);
    this.sirenClock += dt;
    const t = this.ctx.currentTime;
    // Synth voices stay distinct per cop. The single recorded loop is muted so
    // every car does not collapse onto the same sample. Engine voices are untouched.
    this.glide(v.sirenG.gain, 0.0001, 0.08);
    this.glide(v.siren2G.gain, 0.0001, 0.08);
    const sample = this.sampleNodes?.siren;
    if (sample) this.glide(sample.g.gain, 0.0001, 0.08);

    const bank = this.sirenBank || [];
    for (let i = 0; i < bank.length; i++) {
      const slot = bank[i];
      const voice = state.launch ? null : voices[i];
      const level = voice ? clamp(voice.level, 0, 1) : 0;
      const tone = this.sirenTone(voice?.kind || 'wail', t + i * 0.17);
      this.glide(slot.osc.frequency, tone.freq, tone.tau);
      this.glide(slot.osc2.frequency, tone.freq2, tone.tau);
      this.glide(slot.g.gain, level * 0.055, rise ? 0.12 : 0.18);
      this.glide(slot.g2.gain, level * tone.g2, 0.1);
      if (slot.pan) this.glide(slot.pan.pan, clamp(voice?.pan || 0, -1, 1), 0.08);
    }
  }

  silenceLoops() {
    if (this.loopsSilenced || !this.loopsGain || !this.ctx) return;
    this.loopsSilenced = true;
    const t = this.ctx.currentTime;
    const g = this.loopsGain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(0.0001, g.value || 0.0001), t);
    g.linearRampToValueAtTime(0.0001, t + 0.14);
  }

  stopLoops() {
    const t = this.ctx ? this.ctx.currentTime : 0;
    for (const s of this.sources) {
      try { s.stop(t); } catch (e) { /* already stopped */ }
    }
    for (const n of this.loopNodes) {
      try { n.disconnect(); } catch (e) { /* already disconnected */ }
    }
    this.sources = [];
    this.loopNodes = [];
    this.vox = null;
    this.sampleNodes = null;
    this.builtLoops = false;
    this.loopsSilenced = false;
  }

  stopShots() {
    const t = this.ctx ? this.ctx.currentTime : 0;
    for (const s of this.shots) {
      try { s.stop(t); } catch (e) { /* already stopped */ }
    }
    this.shots.clear();
  }

  // -------------------------------------------------------------------------
  // One-shots
  tone(o) {
    if (!this.ctx || !this.sfx || this.shots.size > 32) return;
    const ctx = this.ctx;
    const dur = Math.max(o.dur ?? 0.18, (o.attack ?? 0.008) + 0.03);
    const t = ctx.currentTime + (o.when || 0);
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    const f0 = Math.max(24, o.freq || 440);
    osc.frequency.setValueAtTime(f0, t);
    if (o.freqTo) osc.frequency.exponentialRampToValueAtTime(Math.max(24, o.freqTo), t + dur);
    const nodes = [osc];
    let tail = osc;
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = o.filterType || 'lowpass';
      f.Q.value = o.q ?? 0.7;
      f.frequency.setValueAtTime(Math.max(40, o.filter), t);
      if (o.filterTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.filterTo), t + dur);
      tail.connect(f);
      tail = f;
      nodes.push(f);
    }
    const g = ctx.createGain();
    const peak = Math.max(0.0001, o.gain ?? 0.1);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + (o.attack ?? 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    tail.connect(g);
    g.connect(this.sfx);
    nodes.push(g);
    this.startShot(osc, nodes, t, t + dur + 0.03);
  }

  noise(o) {
    if (!this.ctx || !this.sfx || !this.noiseBuf || this.shots.size > 32) return;
    const ctx = this.ctx;
    const dur = Math.max(o.dur ?? 0.2, (o.attack ?? 0.006) + 0.03);
    const t = ctx.currentTime + (o.when || 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const nodes = [src];
    let tail = src;
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = o.filterType || 'lowpass';
      f.Q.value = o.q ?? 0.7;
      f.frequency.setValueAtTime(Math.max(40, o.filter), t);
      if (o.filterTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.filterTo), t + dur);
      tail.connect(f);
      tail = f;
      nodes.push(f);
    }
    const g = ctx.createGain();
    const peak = Math.max(0.0001, o.gain ?? 0.1);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + (o.attack ?? 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    tail.connect(g);
    g.connect(this.sfx);
    nodes.push(g);
    this.startShot(src, nodes, t, t + dur + 0.02);
  }

  startShot(src, nodes, when, stopAt) {
    this.shots.add(src);
    this.live.add(src);
    src.onended = () => {
      this.shots.delete(src);
      this.live.delete(src);
      for (const n of nodes) {
        try { n.disconnect(); } catch (e) { /* already gone */ }
      }
    };
    try {
      src.start(when);
      src.stop(stopAt);
    } catch (e) {
      this.shots.delete(src);
      this.live.delete(src);
    }
  }

  onLaunch(stage) {
    if (stage === 'hide') { this.lastLaunch = null; return; }
    if (stage === this.lastLaunch) return;
    this.lastLaunch = stage;
    if (!this.ctx) return;
    if (stage === 'go') this.goBeep();
    else if (stage === 0 || stage === 1 || stage === 2) this.amberBeep(stage);
  }

  amberBeep(stage) {
    const freq = [700, 770, 845][stage] || 740;
    this.tone({
      type: 'square', freq, dur: 0.09, gain: 0.11, attack: 0.004,
      filter: 1700, filterType: 'lowpass', q: 0.6,
    });
  }

  goBeep() {
    this.tone({
      type: 'square', freq: 620, freqTo: 1240, dur: 0.18, gain: 0.07, attack: 0.004,
      filter: 2400, q: 0.5,
    });
    this.tone({
      type: 'triangle', freq: 1240, dur: 0.2, gain: 0.13, attack: 0.005,
      filter: 3200, q: 0.4,
    });
  }

  perfect() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i++) {
      this.tone({
        type: 'triangle', freq: notes[i], dur: 0.22, gain: 0.075, attack: 0.006,
        when: i * 0.065, filter: 2800, q: 0.4,
      });
    }
  }

  oil() {
    this.noise({ dur: 0.2, gain: 0.16, attack: 0.004, filter: 520, filterTo: 180, filterType: 'lowpass', q: 0.6 });
    this.tone({ type: 'sine', freq: 150, freqTo: 48, dur: 0.18, gain: 0.1, attack: 0.004 });
  }

  spikes() {
    const freqs = [1680, 2320, 1420, 2860, 1980, 2480];
    for (let i = 0; i < freqs.length; i++) {
      this.tone({
        type: 'square', freq: freqs[i], dur: 0.045, gain: 0.045, attack: 0.002,
        when: i * 0.028, filter: 3400, q: 0.8,
      });
    }
    this.noise({ dur: 0.16, gain: 0.07, attack: 0.002, filter: 2200, filterType: 'bandpass', q: 1.4 });
  }

  gun() {
    this.noise({ dur: 0.07, gain: 0.2, attack: 0.002, filter: 1800, filterTo: 600, filterType: 'highpass', q: 0.5 });
    this.tone({ type: 'sine', freq: 160, freqTo: 48, dur: 0.09, gain: 0.13, attack: 0.002 });
  }

  copDown(kind) {
    const heavy = kind === 'crash' || kind === 'jump' || kind === 'crocs' || kind === 'gun';
    this.noise({
      dur: heavy ? 0.28 : 0.2, gain: heavy ? 0.18 : 0.13, attack: 0.003,
      filter: heavy ? 900 : 1400, filterTo: 240, filterType: 'lowpass', q: 0.6,
    });
    this.tone({
      type: 'sine', freq: heavy ? 130 : 180, freqTo: 36, dur: heavy ? 0.34 : 0.22,
      gain: heavy ? 0.14 : 0.1, attack: 0.003,
    });
    if (kind === 'spikes') {
      this.tone({ type: 'square', freq: 2100, dur: 0.05, gain: 0.04, attack: 0.002, filter: 3200 });
    }
  }

  pickup(type) {
    if (!this.ctx) return;
    if (type === 'health') {
      this.tone({ type: 'sine', freq: 392, dur: 0.16, gain: 0.07, attack: 0.008, filter: 1800 });
      this.tone({ type: 'sine', freq: 494, dur: 0.18, gain: 0.06, attack: 0.008, when: 0.07, filter: 1800 });
      this.tone({ type: 'sine', freq: 587, dur: 0.22, gain: 0.055, attack: 0.008, when: 0.14, filter: 2000 });
      return;
    }
    if (type === 'turbo') {
      this.tone({ type: 'triangle', freq: 740, freqTo: 1760, dur: 0.16, gain: 0.08, attack: 0.004, filter: 3200 });
      this.tone({ type: 'sine', freq: 1480, dur: 0.12, gain: 0.04, attack: 0.004, when: 0.08, filter: 3400 });
      return;
    }
    const gear = {
      oil: [698, 880],
      spikes: [988, 1318],
      ammo: [1046, 1568],
    };
    const pair = gear[type] || [880, 1174];
    this.tone({ type: 'triangle', freq: pair[0], dur: 0.09, gain: 0.07, attack: 0.004, filter: 2600 });
    this.tone({ type: 'triangle', freq: pair[1], dur: 0.12, gain: 0.06, attack: 0.004, when: 0.07, filter: 2800 });
  }

  nearMiss() {
    this.noise({
      dur: 0.18, gain: 0.09, attack: 0.01,
      filter: 480, filterTo: 2200, filterType: 'bandpass', q: 0.9,
    });
  }

  turboPunch() {
    if (!this.ctx || this.paused) return;
    if (this.playSample('turbo', 0.22)) return;
    this.noise({
      dur: 0.16, gain: 0.07, attack: 0.008,
      filter: 400, filterTo: 1600, filterType: 'bandpass', q: 0.6,
    });
  }

  splash() {
    this.noise({
      dur: 0.11, gain: 0.055, attack: 0.004,
      filter: 700, filterTo: 1900, filterType: 'bandpass', q: 0.7,
    });
    this.tone({ type: 'sine', freq: 480, freqTo: 160, dur: 0.09, gain: 0.03, attack: 0.003 });
  }

  jump({ big = true } = {}) {
    const gain = big ? 0.11 : 0.06;
    const dur = big ? 0.26 : 0.14;
    this.noise({
      dur, gain, attack: 0.01,
      filter: 280, filterTo: big ? 1900 : 1100, filterType: 'bandpass', q: 0.7,
    });
    this.tone({
      type: 'sine', freq: big ? 180 : 140, freqTo: big ? 640 : 320,
      dur: dur * 0.85, gain: gain * 0.45, attack: 0.008,
    });
  }

  land({ heavy = false, hop = false, time = 0.4 } = {}) {
    if (hop) {
      this.tone({ type: 'sine', freq: 120, freqTo: 60, dur: 0.08, gain: 0.06, attack: 0.002 });
      return;
    }
    const g = heavy ? 0.22 : 0.12 + Math.min(0.06, (time || 0) * 0.04);
    this.tone({ type: 'sine', freq: heavy ? 78 : 108, freqTo: heavy ? 32 : 46, dur: heavy ? 0.22 : 0.14, gain: g, attack: 0.003 });
    this.noise({
      dur: heavy ? 0.16 : 0.09, gain: heavy ? 0.12 : 0.06, attack: 0.002,
      filter: heavy ? 360 : 280, filterType: 'lowpass',
    });
  }

  pothole() {
    this.tone({ type: 'sine', freq: 74, freqTo: 34, dur: 0.11, gain: 0.07, attack: 0.002 });
    this.noise({ dur: 0.08, gain: 0.045, attack: 0.002, filter: 200, filterType: 'lowpass' });
  }

  roo() {
    this.tone({ type: 'sine', freq: 90, freqTo: 48, dur: 0.07, gain: 0.08, attack: 0.002 });
    this.tone({ type: 'sine', freq: 170, freqTo: 460, dur: 0.09, gain: 0.07, attack: 0.004, when: 0.02 });
    this.tone({ type: 'triangle', freq: 460, freqTo: 210, dur: 0.12, gain: 0.05, attack: 0.004, when: 0.1 });
  }

  crash({ heavy = false, scrape = false, scale = 1 } = {}) {
    const g = clamp(scale || 1, 0.45, 1.35);
    if (this.playSample(heavy ? 'crash' : 'impact', (heavy ? 0.28 : 0.16) * g)) {
      if (scrape && !heavy) return;
    }
    if (scrape && !heavy) {
      this.noise({
        dur: 0.12, gain: 0.08 * g, attack: 0.003,
        filter: 1600, filterTo: 500, filterType: 'bandpass', q: 0.8,
      });
      this.tone({ type: 'sine', freq: 140, freqTo: 50, dur: 0.1, gain: 0.06 * g, attack: 0.002 });
      return;
    }
    this.noise({
      dur: heavy ? 0.22 : 0.12, gain: (heavy ? 0.16 : 0.1) * g, attack: 0.003,
      filter: heavy ? 700 : 1100, filterTo: 220, filterType: 'lowpass',
    });
    this.tone({
      type: 'sine', freq: heavy ? 110 : 150, freqTo: 36,
      dur: heavy ? 0.2 : 0.11, gain: (heavy ? 0.13 : 0.08) * g, attack: 0.002,
    });
  }

  croc() {
    this.noise({ dur: 0.32, gain: 0.16, attack: 0.01, filter: 900, filterTo: 220, filterType: 'lowpass', q: 0.5 });
    this.tone({ type: 'sine', freq: 280, freqTo: 140, dur: 0.12, gain: 0.04, attack: 0.01, when: 0.02 });
    this.noise({ dur: 0.09, gain: 0.12, attack: 0.003, when: 0.14, filter: 420, filterType: 'lowpass' });
    this.tone({ type: 'sine', freq: 96, freqTo: 40, dur: 0.12, gain: 0.1, attack: 0.003, when: 0.14 });
    this.noise({ dur: 0.1, gain: 0.1, attack: 0.003, when: 0.28, filter: 300, filterType: 'lowpass' });
    this.tone({ type: 'sine', freq: 70, freqTo: 32, dur: 0.14, gain: 0.09, attack: 0.003, when: 0.28 });
  }

  bustedSting() {
    this.tone({ type: 'triangle', freq: 860, freqTo: 640, dur: 0.12, gain: 0.07, attack: 0.004, filter: 2000 });
    this.tone({ type: 'triangle', freq: 700, freqTo: 420, dur: 0.16, gain: 0.07, attack: 0.004, when: 0.12, filter: 1800 });
    this.tone({ type: 'sine', freq: 392, freqTo: 196, dur: 0.28, gain: 0.08, attack: 0.006, when: 0.22, filter: 1400 });
  }

  bossSting() {
    this.tone({ type: 'sawtooth', freq: 110, freqTo: 55, dur: 0.28, gain: 0.06, attack: 0.01, filter: 700 });
    this.tone({ type: 'triangle', freq: 220, dur: 0.18, gain: 0.05, attack: 0.008, when: 0.08, filter: 1400 });
  }

  bossDown() {
    this.tone({ type: 'triangle', freq: 196, dur: 0.16, gain: 0.07, attack: 0.006, filter: 1800 });
    this.tone({ type: 'triangle', freq: 247, dur: 0.16, gain: 0.07, attack: 0.006, when: 0.1, filter: 2000 });
    this.tone({ type: 'triangle', freq: 330, dur: 0.28, gain: 0.08, attack: 0.008, when: 0.2, filter: 2200 });
  }

  enemy(kind) {
    const map = {
      bikie: [180, 90], raider: [140, 70], nomad: [220, 140], rager: [160, 60],
      emu: [420, 280], dropbear: [260, 120], cattle: [110, 70], dog: [640, 480],
    };
    const pair = map[kind] || [200, 100];
    this.tone({ type: 'square', freq: pair[0], freqTo: pair[1], dur: 0.12, gain: 0.045, attack: 0.004, filter: 1600 });
    this.noise({ dur: 0.08, gain: 0.05, attack: 0.003, filter: 900, filterType: 'bandpass', q: 0.8 });
  }

  wreckedSting() {
    this.noise({ dur: 0.26, gain: 0.16, attack: 0.004, filter: 640, filterTo: 160, filterType: 'lowpass' });
    this.tone({ type: 'sine', freq: 150, freqTo: 38, dur: 0.4, gain: 0.16, attack: 0.004 });
    this.tone({ type: 'triangle', freq: 311, freqTo: 185, dur: 0.36, gain: 0.06, attack: 0.01, when: 0.06, filter: 1600 });
  }

  /** Handy in the console and in play-tests. */
  stats() {
    return {
      unlocked: this.unlocked,
      muted: this.muted,
      paused: this.paused,
      ctx: this.ctx ? this.ctx.state : 'none',
      loops: this.builtLoops,
      sources: this.sources.length,
      shots: this.shots.size,
      live: this.live.size,
    };
  }
}

export const audio = new SoundManager();
