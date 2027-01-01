// ---------------------------------------------------------------------------
// GameScene.js  -  The world. It wires everything together each frame:
//
//   input -> player physics -> entities (traffic, obstacles) -> collisions
//         -> effects (skids, smoke, dust) -> camera -> draw road + scenery
//
// The HUD lives in UIScene (it asks us for `hudState()` every frame).
// ---------------------------------------------------------------------------
import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, CAR, DRIFT, OFFROAD, HUD, COLORS, PURSUIT, RIVER, ROAD_HALF, LIGHT, COPS, TRAFFIC_WARN, PAUSE, GAME_VERSION } from '../config.js';
import { zoneOrdinal } from '../world/Zones.js';
import { zoneAt, lapIndex } from '../world/Zones.js';
import Lighting from '../world/Lighting.js';
import { devOn, devZoneParam, devBossParam } from '../dev.js';
import { centerX, centerX as cx2 } from '../world/RoadPath.js';
import Road from '../world/Road.js';
import Scenery from '../world/Scenery.js';
import Particles from '../systems/Particles.js';
import SkidMarks from '../systems/SkidMarks.js';
import CameraRig from '../systems/CameraRig.js';
import { bus } from '../systems/bus.js';
import { audio } from '../systems/Audio.js';
import { radio } from '../systems/Radio.js';
import { loadBoard, loadVehicleId, recordRun, toggleColourblind, logRun, nextRunNumber, feedbackDue } from '../systems/settings.js';
import Simulation from '../sim/Simulation.js';
import { InputRecorder } from '../sim/inputs.js';
import { attachProofHash, compactReplay } from '../sim/proof.js';
import { currentWeekly } from '../sim/weekly.js';
import { randomSeed } from '../sim/rng.js';
import { FIXED_DT, MAX_STEPS_PER_FRAME, TICK_HZ } from '../sim/clock.js';
import { clearDrivingTouch, touchState } from '../input/touchState.js';
import { keysFor, onBindingsChange, matchesAction, menuIsOpen, codeFromEvent, isPrimary } from '../input/bindings.js';
import { composeInput } from '../input/compose.js';
import { currentPad } from '../input/runtime.js';
import { gamepadActive } from '../input/gamepad.js';
import { loadMobileGas, loadMobileSteer } from '../input/mobileControls.js';
import { tiltSteerState, syncTiltForRun } from '../input/tiltSteer.js';
import { touchOverlayVisible, refreshTouchOverlay, setTouchPauseHandler, layoutEditOn } from '../ui/TouchOverlay.js';
import { clamp, rand } from '../utils/math.js';
import { submitCompletedRun, submitSnapshot } from '../chain/submit.js';
import { demoOn } from '../demo.js';

const NEAR_MISS_MARGIN = 26; // px: pass this close to something without touching = close call

const DEG = 180 / Math.PI;

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('Game');
  }

  init(data) {
    this.vehicleId = (data && data.vehicleId) || loadVehicleId();
    this.paid = !!(data && data.paid);
    this.demo = demoOn();
    if (this.demo) {
      this.paid = false;
      this.mode = 'practice';
    } else {
      this.mode = ((data && data.mode) === 'weekly' || this.paid) ? 'weekly' : 'practice';
    }
    this.runSeed = (data && data.seed) || (this.mode === 'weekly' ? currentWeekly().seed : randomSeed());
    this.weekId = this.mode === 'weekly' ? ((data && data.weekId) || currentWeekly().weekId) : null;
    this.submitStatus = '';
  }

  create() {
    this.ready = false;
    // A restart while paused reuses this scene. Clocks and tweens survive shutdown,
    // so a new run must start unpaused or the countdown never finishes.
    this.paused = false;
    this.time.paused = false;
    this.tweens.resumeAll();
    this.tweens.prevTime = Date.now();
    clearDrivingTouch();
    syncTiltForRun();
    this.cameras.main.setBackgroundColor(COLORS.ground);

    // --- world (render) ---
    this.road = new Road(this);
    this.scenery = new Scenery(this);
    this.particles = new Particles(this);
    this.skids = new SkidMarks(this);
    this.lighting = new Lighting(this);
    this.night = 0;
    this.pauseCount = 0;
    this.pauseMs = 0;
    this.pauseStarted = 0;
    this.pauseBudgetMs = PAUSE.budgetSec * 1000;
    this.pauseRemainMs = PAUSE.maxPerPauseSec * 1000;
    this.pauseGrace = 0;
    this.askFeedback = false;
    this.runLogged = false;
    this.simAcc = 0;
    this.recorder = new InputRecorder();
    this.pauseLog = [];
    this.warm = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH * 4, GAME_HEIGHT * 4, COLORS.warmLight, LIGHT.warmAlpha)
      .setScrollFactor(0).setDepth(60).setBlendMode(Phaser.BlendModes.MULTIPLY);

    this.newBest = false;
    this.board = loadBoard();
    this.best = this.board[0]?.score || 0;
    this.record = null;
    this.smokeAcc = 0;
    this.splashAcc = 0;
    this.splashSnd = 0;
    this.dustAcc = 0;
    this.flameAcc = 0;

    this.sim = new Simulation({
      scene: this,
      seed: this.runSeed,
      mode: this.mode,
      vehicleId: this.vehicleId,
      persist: true,
      dev: devOn(),
      demo: !!this.demo,
      startZone: devZoneParam(),
      startBoss: devBossParam(),
    });
    this.bindSim();
    this.camRig = new CameraRig(this, this.player);
    this.sim.camRig = this.camRig;
    this.lastSkid = { x: this.player.x, y: this.player.y };

    this.setupKeyboard();
    this.padWas = { pause: false, restart: false };
    setTouchPauseHandler(() => {
      if (!menuIsOpen() && !layoutEditOn()) this.togglePause();
    });
    refreshTouchOverlay({ active: true });
    audio.attach(this);

    if (!this.scene.isActive('UI')) this.scene.launch('UI');
    this.scene.bringToTop('UI');
    this.scene.get('UI').setPresentationFrozen(false);
    bus.emit('reset');
    this.time.delayedCall(0, () => { if (this.launchActive) bus.emit('launch', { stage: 0 }); });

    this.drawWorld(0);
    this.ready = true;
  }

  bindSim() {
    const s = this.sim;
    this.player = s.player;
    this.entities = s.entities;
    this.spawner = s.spawner;
    this.pursuit = s.pursuit;
    this.cops = s.cops;
    this.enemies = s.enemies;
    this.fight = s.fight;
    this.rivers = s.rivers;
    this.weather = s.weather;
    this.boss = s.boss;
    this.inventory = s.inventory;
  }

  syncFromSim() {
    const s = this.sim;
    this.player = s.player;
    this.entities = s.entities;
    this.rivers = s.rivers;
    this.inventory = s.inventory;
    this.zone = s.zone;
    this.zoneId = s.zoneId;
    this.wet = s.wet;
    this.endReason = s.endReason;
    this.finalScore = s.finalScore;
  }

  // =========================================================================
  update(time, delta) {
    this.pollPadMeta();
    const ui = this.scene.get('UI');
    if (ui?.controls?.isOpen) ui.controls.tick();
    refreshTouchOverlay({
      active: layoutEditOn() || (!this.paused && !this.gameOver),
    });
    if (this.paused) {
      this.tweens.prevTime = Date.now();
      if (!layoutEditOn()) this.tickPauseClock(delta);
      return;
    }
    const frameDt = Math.min(delta, 100) / 1000;
    this.simAcc += frameDt;
    let steps = 0;
    const input = this.readInput();
    const launchThrottle = input.throttle || input.turbo;
    while (this.simAcc >= FIXED_DT && steps < MAX_STEPS_PER_FRAME) {
      this.recorder.capture(this.sim.tick, input);
      this.sim.step(input);
      this.simAcc -= FIXED_DT;
      steps++;
    }
    if (steps === MAX_STEPS_PER_FRAME) this.simAcc = 0;
    this.syncFromSim();
    if (this.sim.gameOver && !this.runLogged) this.persistRun();

    const p = this.player;
    this.effects(frameDt, input);
    this.camRig.update(frameDt);
    this.lighting.update(this);
    this.drawWorld(frameDt);
    try { this.syncAudio(frameDt, launchThrottle); } catch (e) { /* driving continues if a sound node fails */ }
    void p;
  }

  drawWorld(dt) {
    const speed01 = clamp(this.player.vel.f / CAR.maxSpeed, 0, 1);
    const view = this.camRig.view;
    this.road.draw(view, speed01);
    this.lighting.draw(this, view);
    this.scenery.update(view);
    this.particles.update(dt);
    this.skids.update(dt);
  }

  // =========================================================================
  // INPUT
  setupKeyboard() {
    const kb = this.input.keyboard;
    this.kb = kb;
    this.bindDrivingKeys();
    this.onAnyKey = (event) => {
      if (event?.repeat) return;
      const ui = this.scene.get('UI');
      if (ui?.controls?.isOpen) {
        ui.controls.handleKey(event);
        return;
      }
      if (menuIsOpen()) return;
      const code = codeFromEvent(event);
      if (matchesAction('pause', event)) {
        event?.preventDefault?.();
        this.togglePause();
        return;
      }
      if (matchesAction('restart', event)) {
        this.restartRun();
        return;
      }
      if (matchesAction('radio', event)) {
        event?.preventDefault?.();
        radio.toggle();
        return;
      }
      if (this.paused && !this.gameOver && code === 'C' && !isPrimary('C')) toggleColourblind();
      // Dev only (?dev=1). Not a bindable control and not shown in the menu.
      if (devOn() && code === 'BracketRight') {
        event?.preventDefault?.();
        this.skipZoneWindow();
        return;
      }
      if (devOn() && code === 'B') {
        event?.preventDefault?.();
        this.triggerDevBoss();
        return;
      }
    };
    kb.on('keydown', this.onAnyKey);
    this.offBindings = onBindingsChange(() => this.bindDrivingKeys());
    this.events.once('shutdown', () => {
      kb.off('keydown', this.onAnyKey);
      if (this.offBindings) this.offBindings();
      setTouchPauseHandler(null);
      refreshTouchOverlay({ active: false });
      audio.onSceneEnd();
    });
  }

  bindDrivingKeys() {
    const kb = this.kb || this.input.keyboard;
    const add = (action) => keysFor(action).map((k) => kb.addKey(k));
    this.keys = {
      up: add('gas'),
      down: add('brake'),
      left: add('left'),
      right: add('right'),
      handbrake: add('drift'),
      useOil: add('oil'),
      shoot: add('gun'),
      turbo: add('turbo'),
    };
  }

  /** P / Esc. Ignored on the game-over screen (and before the world is ready). */
  togglePause() {
    if (!this.ready || this.gameOver) return;
    this.paused = !this.paused;
    this.applyPause(this.paused);
  }

  /**
   * Freeze scene timers and tweens, and the HUD's own timers, without pausing
   * the scene. The game loop keeps ticking, so the next update's `delta` is
   * one frame — resume cannot dump the paused time into the car.
   */
  applyPause(paused) {
    if (paused) {
      this.pauseCount += 1;
      this.pauseStarted = performance.now();
      this.pauseRemainMs = PAUSE.maxPerPauseSec * 1000;
      this.pauseGrace = 0;
      this.pauseLog.push({ startTick: this.sim?.tick || 0, endTick: null });
    } else if (this.pauseStarted) {
      this.pauseMs += performance.now() - this.pauseStarted;
      this.pauseStarted = 0;
      this.pauseGrace = 0;
      const last = this.pauseLog[this.pauseLog.length - 1];
      if (last && last.endTick == null) last.endTick = this.sim?.tick || 0;
    }
    this.time.paused = paused;
    this.tweens.prevTime = Date.now();
    if (paused) this.tweens.pauseAll();
    else this.tweens.resumeAll();
    const ui = this.scene.get('UI');
    if (ui?.setPresentationFrozen) ui.setPresentationFrozen(paused);
    if (paused) audio.onPause();
    else audio.onResume();
  }

  /** Y, or the pause-screen RESTART button. The new run begins unpaused. */
  restartRun() {
    clearDrivingTouch();
    syncTiltForRun();
    this.scene.restart({
      vehicleId: this.vehicleId,
      mode: this.mode,
      paid: !!this.paid,
      seed: this.runSeed,
      weekId: this.weekId,
    });
  }

  /** Flooded croc-bridge deck (not the lethal water off the asphalt). */
  onShallowBridge(x, d) {
    if (!this.road || !this.road.inWater(d)) return false;
    return Math.abs(x - centerX(d)) <= ROAD_HALF + 4;
  }

  /** 0..1 how present the siren should be. Fades with distance, gone when no cop is chasing. */
  sirenLevel() {
    if (this.launchActive || this.gameOver || !this.cops) return 0;
    const list = this.cops.cops;
    if (!list || !list.length) return 0;
    const p = this.player;
    let level = 0;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (!c.active) continue;
      const along = 1 - clamp(p.d - c.d, 0, 1300) / 1300;
      level = Math.max(level, along);
    }
    return level;
  }

  /** Siren pattern of the closest chasing cop. */
  sirenKind() {
    if (!this.cops) return 'wail';
    const p = this.player;
    let best = null;
    let bestAlong = -1;
    for (const c of this.cops.cops) {
      if (!c.active) continue;
      const along = 1 - clamp(p.d - c.d, 0, 1300) / 1300;
      if (along > bestAlong) { bestAlong = along; best = c; }
    }
    return best?.sirenKind || best?.variant?.siren || 'wail';
  }

  /** Nearby cops, each with its own siren kind, distance fade, and stereo pan. */
  sirenVoices() {
    if (this.launchActive || this.gameOver || !this.cops) return [];
    const p = this.player;
    const voices = [];
    for (const c of this.cops.cops) {
      if (!c.active) continue;
      const along = 1 - clamp(p.d - c.d, 0, 1300) / 1300;
      if (along <= 0.02) continue;
      voices.push({
        kind: c.sirenKind || c.variant?.siren || 'wail',
        level: along,
        pan: clamp((c.x - p.x) / 280, -1, 1),
      });
    }
    voices.sort((a, b) => b.level - a.level);
    return voices.slice(0, 3);
  }

  syncAudio(dt, launchThrottle) {
    const p = this.player;
    audio.sync({
      dt,
      engine: p.vehicle?.engine || 'v8',
      speed: clamp((p.vel.f || 0) / (CAR.maxSpeed * (p.stats?.maxSpeed || 1)), 0, 1.35),
      launch: !!this.launchActive,
      launchT: this.launchT || 0,
      throttle: !!launchThrottle,
      turbo: !!p.turboActive,
      drift: !!(p.drifting && !p.dead && !p.airborne),
      slip: Math.abs(p.slip || 0),
      dirt: p.offroad || 0,
      airborne: !!p.airborne,
      dead: !!p.dead,
      gameOver: !!this.gameOver,
      siren: this.sirenLevel(),
      sirenKind: this.sirenKind(),
      sirens: this.sirenVoices(),
      music: {
        zone: zoneAt(p.d).id,
        cue: this.boss?.phase || 'drive',
        boss: this.fight?.def?.music || null,
      },
    });
  }

  pollPadMeta() {
    if (menuIsOpen() || layoutEditOn()) return;
    const pad = currentPad();
    const pause = !!pad.pause;
    const restart = !!pad.restart;
    if (pause && !this.padWas?.pause) this.togglePause();
    if (restart && !this.padWas?.restart) this.restartRun();
    this.padWas = { pause, restart };
  }

  /** Combine keyboard + touch + controller into one simple input object for the car. */
  readInput() {
    if (this.sim?.gameOver) return { throttle: false, brake: false, steer: 0, handbrake: false, turbo: false, oil: false, gun: false };
    const down = (keys) => keys.some((k) => k.isDown);
    const tilt = tiltSteerState();
    return composeInput({
      keys: {
        throttle: down(this.keys.up),
        brake: down(this.keys.down),
        left: down(this.keys.left),
        right: down(this.keys.right),
        drift: down(this.keys.handbrake),
        turbo: down(this.keys.turbo),
        oil: down(this.keys.useOil),
        gun: down(this.keys.shoot),
      },
      touch: touchState,
      pad: currentPad(),
      mobile: {
        gasMode: loadMobileGas(),
        steerMode: loadMobileSteer(),
        touchActive: touchOverlayVisible(),
        gamepadOverride: gamepadActive(),
        autoGasAllowed: !this.launchActive,
        tiltLeft: !!tilt.left,
        tiltRight: !!tilt.right,
      },
    });
  }

  tickPauseClock(delta) {
    if (!this.paused || this.sim?.gameOver) return;
    const ms = Math.min(delta, 50);
    if (this.mode === 'weekly' && !devOn()) {
      if (this.pauseGrace > 0) {
        this.pauseGrace -= ms / 1000;
        if (this.pauseGrace <= 0) {
          this.paused = false;
          this.applyPause(false);
        }
        return;
      }
      this.pauseRemainMs -= ms;
      this.pauseBudgetMs -= ms;
      if (this.pauseRemainMs <= 0 || this.pauseBudgetMs <= 0) {
        this.pauseGrace = PAUSE.graceSec;
      }
    } else {
      this.pauseRemainMs = Math.max(0, this.pauseRemainMs - ms);
    }
  }

  persistRun() {
    if (this.runLogged || !this.sim) return;
    this.syncFromSim();
    const s = this.sim;
    const score = s.score;
    const p = s.player;
    const distM = Math.floor(p.d / HUD.pixelsPerMeter);
    const pauses = this.pauseStats();
    const runNumber = nextRunNumber();
    this.askFeedback = feedbackDue(runNumber);
    const lap = lapIndex(p.d) + 1;
    const stats = s.stats();
    const proof = attachProofHash({
      version: GAME_VERSION,
      mode: this.mode,
      seed: this.runSeed >>> 0,
      weekId: this.weekId,
      vehicleId: p.vehicle?.id || this.vehicleId,
      dev: devOn(),
      demo: !!this.demo,
      eligible: this.mode === 'weekly' && !devOn() && !this.demo,
      inputs: this.recorder.snapshot(),
      pauses: this.pauseLog.map((e) => ({ startTick: e.startTick, endTick: e.endTick ?? s.tick })),
      ticks: s.tick,
      score: stats.score,
      distanceM: stats.distanceM,
      zone: stats.zone,
      finalStats: stats,
      claimedStats: stats,
    });
    proof.replay = compactReplay(proof);
    this.runProof = proof;
    this.record = this.demo ? null : recordRun({
      score,
      distanceM: distM,
      vehicleId: p.vehicle?.id,
      vehicleName: p.vehicle?.name,
      pauseCount: pauses.pauseCount,
      pauseMs: pauses.pauseMs,
      lap,
    });
    logRun({
      score,
      distanceM: distM,
      vehicleId: p.vehicle?.id,
      vehicleName: p.vehicle?.name,
      pauseCount: pauses.pauseCount,
      pauseMs: pauses.pauseMs,
      lap,
      zone: s.zone,
      reason: s.endReason,
      runNumber,
      mode: this.mode,
      seed: this.runSeed >>> 0,
      weekId: this.weekId,
      dev: devOn(),
      eligible: proof.eligible,
      proof,
    });
    this.runLogged = true;
    if (this.record) {
      this.board = this.record.board;
      this.best = Math.max(this.best, this.record.best, score);
      this.newBest = !!this.record.isNew;
    }
    if (!this.demo && (proof.eligible || this.paid)) {
      submitCompletedRun({ proof: { ...proof, paid: this.paid }, paid: this.paid, score }).then((status) => {
        this.submitStatus = status?.message || '';
      }).catch(() => {
        this.submitStatus = 'Could not package this run. Free play is unchanged.';
      });
    }
  }


  /**
   * Inventory keys (and the touch inventory buttons):
   *   A oil (cops behind spin out; airborne drops can blind a boss)
   *   F side gun (shoots a cop alongside; hold to keep firing)
   * Turbo is D / Shift, handled with the driving input, not here.
   */
  updateGear() {
    const map = [['useOil', 'oil', 'OIL'], ['shoot', 'ammo', 'AMMO']];
    for (const [k, item, label] of map) {
      const pad = currentPad();
      const padDown = k === 'useOil' ? pad.oil : pad.gun;
      const down = this.keys[k].some((key) => key.isDown) || !!touchState[k] || !!padDown;
      const pressed = down && !this.gearWasDown?.[k];
      (this.gearWasDown ??= {})[k] = down;
      // the gun auto-repeats while held (cooldown limits it)
      const fire = k === 'shoot' ? down : pressed;
      if (!fire || this.gameOver || this.launchActive || this.player.dead) continue;
      if (this.inventory[item] <= 0) {
        if (pressed) bus.emit('popup', { text: `NO ${label}`, color: '#d8d8d8', size: 18 });
        continue;
      }
      this.useGear(item, pressed);
    }
  }

  useGear(item, pressed = true) {
    if (item === 'ammo') {
      if (this.cops.gunCooldown > 0) return;
      const fired = this.cops.fire(this, { quiet: true }) || this.enemies.fire(this) || this.fight.fire(this);
      if (fired) {
        this.inventory.ammo--;
        this.cops.gunCooldown = COPS.gunCooldown;
        audio.gun();
      } else if (pressed) {
        bus.emit('popup', { text: 'NO TARGET ALONGSIDE', color: '#d8d8d8', size: 18 });
      }
      return;
    }
    this.inventory[item]--;
    if (item === 'oil') { this.cops.dropOil(this); audio.oil(); bus.emit('popup', { text: this.player?.airborne ? 'AIR OIL!' : 'OIL SLICK!', color: '#c08cff', size: 20 }); }
  }

  // =========================================================================
  // DRAG-STYLE LAUNCH: christmas-tree countdown, burnout smoke, GO, perfect launch
  // =========================================================================
  updateLaunch(dt, input) {
    const p = this.player;
    p.vel.f = 0; p.vel.x = 0;
    this.launchT += dt;
    if (input.throttle && this.launchT < LAUNCH.countdown) this.launchHeldEarly = true;

    // burnout / rev smoke from the rear wheels while waiting
    this.burnoutAcc = (this.burnoutAcc ?? 0) + dt * LAUNCH.burnoutSmoke * (0.5 + 0.5 * Math.sin(this.launchT * 9));
    while (this.burnoutAcc >= 1) {
      this.burnoutAcc -= 1;
      for (const side of [-1, 1]) {
        this.particles.emit({
          x: p.x + side * 20 + rand(-6, 6), y: p.y + 40, vx: side * rand(10, 60), vy: rand(60, 180),
          life: rand(0.6, 1.2), s0: 0.5, s1: rand(1.8, 3), a0: 0.55, a1: 0, tint: 0xd9d4cc,
        });
      }
    }
    // rev rumble
    if (Math.random() < 0.3) this.camRig.kick(1.2);

    const stage = Math.floor(this.launchT / (LAUNCH.countdown / 3)); // 0,1,2 = amber lights
    if (this.launchT >= LAUNCH.countdown) {
      this.launchActive = false;
      this.launchGoAt = this.launchT;
      bus.emit('launch', { stage: 'go' });
      this.pursuit.gap = PURSUIT.maxGap; // the chase always starts with a full gap
      this.camRig.kick(4);
      // perfect launch: throttle pressed right on GO (and not held before)
      this.awaitPerfect = !this.launchHeldEarly;
      this.perfectT = 0;
    } else if (stage !== this.launchStage) {
      this.launchStage = stage;
      bus.emit('launch', { stage });
    }
  }

  updateRunTiming(dt, input) {
    if (this.launchActive) return;
    this.runTime += dt;
    // perfect launch window after GO
    if (this.awaitPerfect) {
      this.perfectT += dt;
      if (input.throttle && this.perfectT <= LAUNCH.perfectWindow) {
        this.awaitPerfect = false;
        this.player.addTurbo(LAUNCH.perfectTurbo);
        audio.perfect();
        bus.emit('popup', { text: 'PERFECT LAUNCH!', color: '#7cf29a', size: 32 });
      } else if (this.perfectT > LAUNCH.perfectWindow) {
        this.awaitPerfect = false;
      }
    }
    if (!this.quarterMileDone && this.player.d / HUD.pixelsPerMeter >= LAUNCH.quarterMileM) {
      this.quarterMileDone = true;
      bus.emit('popup', { text: `QUARTER MILE: ${this.runTime.toFixed(1)}s`, color: '#ffd84a', size: 30 });
    }
  }

  // =========================================================================
  // RIVERS (Top End croc crossings)
  // =========================================================================
  updateRivers(dt) {
    const p = this.player;
    // create River objects for new rivers from the spawner
    for (const r of this.spawner.rivers) {
      if (!this.rivers.some((x) => x.d === r.d)) this.rivers.push(new River(this, r.d));
    }
    this.rivers = this.rivers.filter((r) => {
      if (r.d < p.d - 1500) { r.destroy(); return false; }
      r.update(dt, p);
      return true;
    });

    if (p.dead || this.gameOver) return;

    // Is the player in the water (on the dirt side) and not airborne?
    for (const r of this.rivers) {
      if (r.contains(p.x, p.d) && !p.airborne) {
        this.onCrocDeath(r);
        return;
      }
    }
  }

  onCrocDeath(river) {
    const p = this.player;
    river.lunge(p.x, p.d);
    // splash
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, sp = rand(60, 220);
      this.particles.emit({
        x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.5, 1.0),
        s0: 0.5, s1: rand(1.2, 2.2), a0: 0.8, a1: 0, tint: 0xb9c9a0,
      });
    }
    p.bust();
    this.camRig.kick(16);
    this.endRun('crocs');
  }

  /** Called when a ramp launches the player. Remember which river (if any) it guards. */
  // =========================================================================
  // ZONES: the first time a run reaches a zone, one banner and a sting.
  // Later laps stay quiet. Nothing is shown about the zone that comes next.
  // =========================================================================
  updateZones() {
    if (this.launchActive || this.gameOver) return;
    const zone = zoneAt(this.player.d);
    if (this.fight?.active) {
      this.zoneId = zone.id;
      this.zone = zone.name;
      return;
    }
    if (this.pendingZoneBanner) {
      this.pendingZoneBanner = false;
      this.announceZone(zone);
    } else if (!this.introBanner) {
      this.introBanner = true;
      this.announceZone(zone);
    } else if (zone.id !== this.zoneId) {
      this.announceZone(zone);
    }
    this.zoneId = zone.id;
    this.zone = zone.name;
  }

  triggerDevBoss() {
    this.sim?.triggerDevBoss();
  }

  announceZone(zone) {
    if (!zone || this.zoneSeen.has(zone.id)) return;
    this.zoneSeen.add(zone.id);
    bus.emit('banner', { text: `NEW ZONE REACHED: ${zone.name}` });
    audio.zoneSting();
  }

  /** Dev skip: land a couple of seconds before the darker end-of-zone cue. */
  skipZoneWindow() {
    const d = this.player.d;
    const lead = LAP.typicalSpeed * (BOSS.approachSeconds + 2);
    let target = zoneEnd(d) - lead;
    if (target < d + 600) target = zoneEnd(d) + ZONE_LEN - lead;
    this.debugTeleport(Math.max(0, target));
  }

  // =========================================================================
  // COLLISIONS (grounded car vs entity groups)
  handleCollisions() {
    const p = this.player;
    p.onRough = false;
    p.onIce = false;
    // pickups can be collected on the ground AND while airborne if low
    if (!p.dead) {
      const pr = p.hitRect();
      const pad = PICKUP.radius;
      for (const k of this.entities.query(GROUPS.PICKUP, { l: pr.l - pad, r: pr.r + pad, t: pr.t - pad, b: pr.b + pad })) k.onPlayerHit(p, this);
    }
    if (p.dead || p.airborne) return; // airborne = flies over everything
    for (const z of this.entities.query(GROUPS.ZONE, p.hitRect())) z.onPlayerHit(p, this);
    for (const r of this.entities.query(GROUPS.RAMP, p.hitRect())) r.onPlayerHit(p, this);
    if (p.airborne) return; // a ramp just launched us
    for (const e of this.entities.query(GROUPS.SOLID, p.hitRect())) e.onPlayerHit(p, this);
    for (const h of this.entities.query(GROUPS.HAZARD, p.hitRect())) h.onPlayerHit(p, this); // potholes etc.
  }

  /** Collected a pickup. Never slows the player. */
  onPickup(pk) {
    const p = this.player;
    const info = pk.snack
      ? { label: pk.snack.label, color: pk.snack.color }
      : PICKUP_TYPES[pk.type];
    let text = info.label;
    if (pk.type === 'snack' || pk.type === 'health') {
      const before = p.hp;
      const heal = pk.snack?.heal || PICKUP.healthAmount;
      p.hp = Math.min(p.maxHp, p.hp + heal);
      text = `${info.label} +${Math.round(p.hp - before)}`;
    } else if (pk.type === 'turbo') {
      p.addTurbo(PICKUP.turboAmount);
      text = 'TURBO CANISTER';
    } else {
      if (pk.type === 'ammo') {
        this.inventory.ammo = Math.min(COPS.ammoMax, this.inventory.ammo + COPS.ammoPerPickup);
        text = `AMMO +${COPS.ammoPerPickup}`;
      } else {
        this.inventory[pk.type] = Math.min(PICKUP.inventoryMax, this.inventory[pk.type] + 1);
        text = `${info.label} +1`;
      }
    }
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2, sp = rand(60, 200);
      this.particles.emit({
        x: pk.x, y: pk.y - 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.3, 0.6),
        s0: 0.5, s1: 0.2, a0: 1, a1: 0, tint: parseInt(info.color.slice(1), 16),
      });
    }
    bus.emit('popup', { text, color: info.color, size: 24 });
    bus.emit('pickup', { type: pk.type === 'snack' ? 'health' : pk.type });
  }

  /** Drove over a pothole: jolt + shake + popup. */
  onPothole(hole) {
    audio.pothole();
    this.camRig.kick(POTHOLE.shake);
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2, sp = rand(40, 160);
      this.particles.emit({
        x: hole.x, y: hole.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: rand(0.3, 0.6),
        s0: 0.4, s1: 0.9, a0: 0.9, a1: 0, tint: 0x2a2433,
      });
    }
    bus.emit('popup', { text: 'POTHOLE!', color: '#ffd0a0', size: 20 });
  }

  /**
   * CLOSE CALLS: passing within a few px of a solid obstacle without touching it
   * pays a little score and refills the turbo meter.
   */
  checkNearMisses() {
    const p = this.player;
    if (p.dead || p.airborne) return;
    const m = NEAR_MISS_MARGIN;
    const pr = p.hitRect();
    for (const e of this.entities.all) {
      if (e.group !== GROUPS.SOLID || !e.solid || e.nearDone) continue;
      if (e.hittable === false) continue; // roo high in a hop: you pass under it
      if (Math.abs(e.d - p.d) > 160) continue;
      const er = e.rect();
      const overlapsWide = er.l < pr.r + m && er.r > pr.l - m && er.t < pr.b + m && er.b > pr.t - m;
      if (overlapsWide) e.nearFlag = true;
      // award once we have driven past it
      if (e.nearFlag && p.d > e.d + e.hitH / 2 + 20) {
        e.nearDone = true;
        const key = e.rbId ? 'rb' + e.rbId : e;
        if (this.awardedNear.has(key)) continue;
        this.awardedNear.add(key);
        const nearPts = this.award(50);
        this.bonusBank += nearPts;
        p.addTurbo(TURBO.fromNearMiss);
        audio.nearMiss();
        bus.emit('popup', { text: `CLOSE CALL  +${nearPts}`, color: '#9be7ff', size: 22 });
      }
    }
  }

  /** Hit a kangaroo (called by Kangaroo). Dust + fur puffs and a popup. */
  onRooHit(roo) {
    audio.roo();
    for (let i = 0; i < 12; i++) {
      this.particles.emit({
        x: roo.x + rand(-14, 14), y: roo.y + rand(-20, 20), vx: rand(-140, 140), vy: rand(-160, 40), life: rand(0.4, 0.8),
        s0: 0.5, s1: rand(1, 1.8), a0: 0.7, a1: 0, tint: i % 2 ? 0xb07a4a : 0xd9b48a,
      });
    }
    bus.emit('popup', { text: 'ROO STRIKE!', color: '#ffb86b', size: 24 });
  }

  /** An obstacle hurt the player (called by Obstacle). Spawns debris sparks. */
  onCollision(entity, scale) {
    const n = Math.round(6 + scale * 6);
    for (let i = 0; i < n; i++) this.spark(entity.x, entity.y);
    const kind = entity.def && entity.def.kind;
    audio.crash({ heavy: kind === 'heavy' || kind === 'traffic', scale });
  }

  /** The player touched a ramp: 'launch' | 'hop'. Any angle is a clean launch. */
  onRamp(ramp, result) {
    if (result === 'launch') this.camRig.kick(3);
    audio.jump({ big: result === 'launch' });
  }

  // =========================================================================
  // PLAYER EVENTS -> score, popups, effects
  setupPlayerEvents() {
    const ev = this.player.events;

    ev.on('turboStart', () => {
      this.camRig.turboKick();
      bus.emit('turboStart');
    });

    ev.on('hit', ({ damage, x, y, pothole, cop, roo, soft }) => {
      if (pothole) {
        // potholes barely touch the chase gap (speed should keep flowing)
        this.pursuit.penalize(POTHOLE.gapPenalty);
        return;
      }
      if (cop && !soft) audio.crash({ scrape: true, scale: 0.6 });
      if (roo) {
        // light bump: a small shake and a small gap nick, then keep rolling
        this.camRig.kick(3);
        this.pursuit.penalize(1.2);
        for (let i = 0; i < 4; i++) this.spark(x, y);
        bus.emit('hit', { damage });
        return;
      }
      this.camRig.kick(7 + Math.min(14, damage * 0.55));
      for (let i = 0; i < 6; i++) this.spark(x, y);
      // cop rams/shots don't shrink the gap (no snowballing) - they already have you
      if (!cop) this.pursuit.penalize(PURSUIT.hitPenaltyBase + damage * PURSUIT.hitPenaltyPerDamage);
      bus.emit('hit', { damage });
    });

    ev.on('wall', ({ side }) => {
      for (let i = 0; i < 10; i++) this.spark(this.player.x + side * 18, this.player.y + rand(-20, 20));
    });

    ev.on('driftEnd', ({ points, mult, boost }) => {
      const pts = this.award(points);
      this.driftBank += pts;
      bus.emit('popup', { text: `DRIFT x${mult}  +${pts}`, color: '#ffb02e', size: 30 });
      if (boost > 0) {
        bus.emit('popup', { text: 'DRIFT BOOST!', color: '#5ee7ff', size: 26 });
        this.camRig.kick(5);
        for (let i = 0; i < 14; i++) this.flame(true);
      }
    });

    ev.on('driftLost', ({ points }) => {
      bus.emit('popup', { text: `DRIFT LOST  -${points}`, color: '#ff6b5e', size: 24 });
    });

    ev.on('land', (info) => this.onLand(info));

    ev.on('dead', () => this.onDead());
  }

  onLand({ time, hop, startD, endD }) {
    const p = this.player;
    if (p.dead) return;
    if (hop) { audio.land({ hop: true }); this.landingDust(0.4); return; }

    // Did we come down ON something?
    const under = this.entities.query(GROUPS.SOLID, p.hitRect());
    if (under.length) {
      p.invuln = 0; // landing on an obstacle always hurts
      p.takeHit({ damage: AIR.landDamageOnObstacle, speedLoss: AIR.landSpeedLossOnObstacle, x: under[0].x, y: under[0].y });
      for (const e of under) {
        if (!e.def) { /* roos and other entities: just get knocked out of the way */ e.solid = false; }
        else if (e.def.kind === 'static' || e.def.kind === 'heavy') e.pushPlayerOut(p);
        else e.knockAway(p);
      }
      this.camRig.kick(18);
      audio.land({ heavy: true });
      bus.emit('popup', { text: 'BAD LANDING!', color: '#ff6b5e', size: 30 });
      this.landingDust(1);
      return;
    }

    // Clean landing: bump + shake + dust + points.
    const pts = this.award(Math.round((time * AIR.pointsPerSec) / 10) * 10);
    this.airBank += pts;
    p.addTurbo(time * TURBO.fromAirPerSec);
    bus.emit('popup', { text: `AIR ${time.toFixed(1)}s  +${pts}`, color: '#7cf29a', size: 30 });

    // Croc river jump: took off before the water and came down past it, on the dirt side?
    for (const r of this.rivers) {
      if (r.cleared) continue;
      const wNear = r.d - RIVER.waterWidth / 2, wFar = r.d + RIVER.waterWidth / 2;
      const offRoad = Math.abs(p.x - cx2(p.d)) > ROAD_HALF - 2;
      if (offRoad && startD < wNear && endD > wFar) {
        r.cleared = true;
        const crocPts = this.award(RIVER.clearBonus);
        this.airBank += crocPts;
        p.addTurbo(RIVER.clearTurbo);
        bus.emit('popup', { text: `CROC JUMP  +${crocPts}`, color: '#ffd84a', size: 34 });
      }
    }

    audio.land({ heavy: false, time });
    const power = clamp(time / 1.2, 0.4, 1.6);
    this.camRig.kick(AIR.bumpShake * power);
    // Landing keeps the takeoff speed. The ramp already applied its kick.
    this.landingDust(power);
  }

  onDead() {
    this.endRun('wrecked');
  }

  /** Chasers caught up: boxed in. */
  onBusted() {
    this.player.bust();
    this.endRun('busted');
  }

  endRun(reason) {
    if (this.gameOver) return;
    this.gameOver = true;
    this.endReason = reason;
    const score = this.score;
    this.finalScore = score; // freeze the score (the wreck keeps sliding a bit)
    const p = this.player;
    const distM = Math.floor(p.d / HUD.pixelsPerMeter);
    const pauses = this.pauseStats();
    const runNumber = nextRunNumber();
    this.askFeedback = feedbackDue(runNumber);
    const lap = lapIndex(p.d) + 1;
    this.record = recordRun({
      score,
      distanceM: distM,
      vehicleId: p.vehicle?.id,
      vehicleName: p.vehicle?.name,
      pauseCount: pauses.pauseCount,
      pauseMs: pauses.pauseMs,
      lap,
    });
    logRun({
      score,
      distanceM: distM,
      vehicleId: p.vehicle?.id,
      vehicleName: p.vehicle?.name,
      pauseCount: pauses.pauseCount,
      pauseMs: pauses.pauseMs,
      lap,
      zone: this.zone,
      reason,
      runNumber,
    });
    this.runLogged = true;
    this.board = this.record.board;
    this.best = Math.max(this.best, this.record.best, score);
    this.newBest = !!this.record.isNew;
    audio.onGameOver(reason);
    this.camRig.kick(reason === 'busted' ? 10 : 22);
    for (let i = 0; i < (reason === 'busted' ? 10 : 40); i++) this.spark(this.player.x, this.player.y);
    for (let i = 0; i < 14; i++) {
      this.particles.emit({
        x: this.player.x + rand(-20, 20), y: this.player.y + rand(-30, 30), vx: rand(-60, 60), vy: rand(-80, -10),
        life: 1.6, s0: 1, s1: 3, a0: 0.7, a1: 0, tint: 0x333333,
      });
    }
    bus.emit('gameover');
  }

  // =========================================================================
  // EFFECTS: skid marks, tyre smoke / dust, turbo flames, damage smoke
  effects(dt, input) {
    const p = this.player;
    if (p.dead && p.vel.f < 5) return;

    // Rear wheel positions in world space (nose vector n, right vector r).
    const nx = Math.sin(p.heading), ny = -Math.cos(p.heading);
    const rx = Math.cos(p.heading), ry = Math.sin(p.heading);
    const rear = { x: p.x - nx * 34, y: p.y - ny * 34 };
    const wheels = [
      { x: rear.x - rx * 16, y: rear.y - ry * 16 },
      { x: rear.x + rx * 16, y: rear.y + ry * 16 },
    ];
    const grounded = !p.airborne && !p.dead;
    const onDirt = p.dirtRoad > 0.45 || p.offroad > 0.55;

    // --- skid marks: a black snake on tarmac, a dust ribbon on dirt
    const braking = input.brake && p.vel.f > 250;
    const skidding = grounded && ((p.drifting && Math.abs(p.slip) > 0.08) || braking);
    if (skidding) {
      const dx = p.x - this.lastSkid.x, dy = p.y - this.lastSkid.y;
      if (dx * dx + dy * dy > DRIFT.skidSpacing * DRIFT.skidSpacing) {
        const ang = Math.atan2(p.vel.x, p.vel.f) * DEG;
        const a = p.drifting ? clamp(0.55 + Math.abs(p.slip) * 0.6, 0.55, 0.95) : 0.4;
        const sc = p.drifting ? 1.15 + Math.min(0.8, Math.abs(p.slip)) : 0.9;
        const kind = onDirt ? 'dirt' : 'asphalt';
        const wob = Math.sin(p.d * 0.09) * (p.drifting ? 2.2 : 0);
        const px = Math.cos(p.heading), py = Math.sin(p.heading);
        for (const w of wheels) this.skids.add(w.x + px * wob, w.y + py * wob, ang, a, sc, kind);
        this.lastSkid.x = p.x; this.lastSkid.y = p.y;
      }
    } else {
      this.lastSkid.x = p.x; this.lastSkid.y = p.y;
    }

    // --- tyre smoke (asphalt) or dust (dirt) while sliding
    if (grounded && p.drifting && Math.abs(p.slip) > 0.08) {
      this.smokeAcc += dt * (onDirt ? 170 : 130) * clamp(Math.abs(p.slip) / 0.35, 0.45, 1.8);
      while (this.smokeAcc >= 1) {
        this.smokeAcc -= 1;
        const w = wheels[Math.random() < 0.5 ? 0 : 1];
        if (p.offroad > 0.5) this.dust(w.x, w.y, 1.3);
        else this.smoke(w.x, w.y);
      }
    }

    // --- water spray on the flooded bridge deck
    if (grounded && p.shallow > 0.4 && p.vel.f > 160) {
      this.splashAcc += dt * 36 * p.shallow * clamp(p.vel.f / 700, 0.4, 1.4);
      while (this.splashAcc >= 1) {
        this.splashAcc -= 1;
        const w = wheels[Math.random() < 0.5 ? 0 : 1];
        this.splash(w.x, w.y);
      }
      this.splashSnd -= dt;
      if (this.splashSnd <= 0) {
        this.splashSnd = 0.2;
        audio.splash();
      }
    } else {
      this.splashSnd = 0;
    }

    // --- dust kicked up while driving on dirt
    if (grounded && p.offroad > 0.3 && p.vel.f > 120) {
      this.dustAcc += dt * OFFROAD.dustRate * clamp(p.vel.f / 500, 0.3, 1.3) * p.offroad;
      while (this.dustAcc >= 1) {
        this.dustAcc -= 1;
        const w = wheels[Math.random() < 0.5 ? 0 : 1];
        this.dust(w.x, w.y, 1);
      }
    }

    // --- turbo flames
    if (p.turboActive) {
      this.flameAcc += dt * 90;
      while (this.flameAcc >= 1) { this.flameAcc -= 1; this.flame(false); }
    }

    // --- damaged car smokes
    if (!p.dead && p.hp < 35 && Math.random() < dt * 14) {
      this.particles.emit({
        x: p.x + nx * 36 + rand(-6, 6), y: p.y + ny * 36 + rand(-6, 6), vx: rand(-12, 12), vy: rand(-50, -20),
        life: 0.9, s0: 0.4, s1: 1.3, a0: 0.55, a1: 0, tint: 0x222222,
      });
    }
  }

  smoke(x, y) {
    const p = this.player;
    this.particles.emit({
      x: x + rand(-4, 4), y: y + rand(-4, 4),
      vx: -p.vel.x * 0.15 + rand(-25, 25), vy: p.vel.f * 0.1 + rand(-25, 25),
      life: rand(0.65, 1.15), s0: 0.7, s1: rand(1.8, 3.1), a0: 0.62, a1: 0, tint: 0xf2f2f2, rot: rand(-60, 60),
    });
  }

  splash(x, y) {
    const p = this.player;
    const nx = Math.sin(p.heading), ny = -Math.cos(p.heading);
    this.particles.emit({
      x: x + rand(-6, 6), y: y + rand(-4, 4),
      vx: -nx * rand(40, 140) + rand(-50, 50),
      vy: -ny * rand(30, 120) + rand(-40, 40),
      life: rand(0.28, 0.55), s0: rand(0.35, 0.7), s1: rand(0.15, 0.4),
      a0: 0.75, a1: 0, tint: Math.random() < 0.5 ? 0xeaf6ff : 0x9fd4ea, rot: rand(-40, 40),
    });
  }

  dust(x, y, size) {
    const p = this.player;
    this.particles.emit({
      x: x + rand(-5, 5), y: y + rand(-5, 5),
      vx: -p.vel.x * 0.1 + rand(-35, 35), vy: p.vel.f * 0.12 + rand(-30, 30),
      life: rand(0.5, 1.0), s0: 0.4 * size, s1: rand(1.4, 2.2) * size, a0: 0.55, a1: 0, tint: COLORS.dust, rot: rand(-40, 40),
    });
  }

  spark(x, y) {
    this.particles.emit({
      x, y, vx: rand(-220, 220), vy: rand(-220, 220), life: rand(0.2, 0.5), drag: 3,
      s0: rand(0.5, 1), s1: 0.1, a0: 1, a1: 0, tex: 'spark', tint: 0xffc24a, add: true, depth: 31,
    });
  }

  flame(burst) {
    const p = this.player;
    const nx = Math.sin(p.heading), ny = -Math.cos(p.heading);
    const bx = p.x - nx * 54, by = p.y - ny * 54;
    this.particles.emit({
      x: bx + rand(-5, 5), y: by + rand(-3, 3),
      vx: -nx * (burst ? 260 : 160) + rand(-30, 30), vy: -ny * (burst ? 260 : 160) + rand(-30, 30),
      life: rand(0.15, 0.3), s0: 0.6, s1: 0.1, a0: 1, a1: 0, tex: 'puff',
      tint: Math.random() < 0.5 ? 0xff8a1f : 0x4fc3ff, add: true, depth: 18,
    });
  }

  landingDust(power) {
    const p = this.player;
    const n = Math.round(10 + 10 * power);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = rand(60, 180) * power;
      this.particles.emit({
        x: p.x + Math.cos(a) * 14, y: p.y + Math.sin(a) * 14, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: rand(0.5, 1.0), s0: 0.6, s1: rand(1.6, 2.6), a0: 0.6, a1: 0, tint: COLORS.dust, rot: rand(-50, 50),
      });
    }
  }

  // =========================================================================
  // SCORE  (distance earned on a lap is multiplied then; later laps do not
  // rewrite points you already banked)
  award(points) {
    return Math.max(0, Math.round((points || 0) * this.lapMult));
  }

  bankDistance() {
    const d = this.player.d;
    const prev = this.scoreAt || 0;
    const dd = d - prev;
    if (dd > 0 && dd < 6000) this.distScore += (dd / HUD.pixelsPerMeter) * this.lapMult;
    this.scoreAt = d;
  }

  pauseStats() {
    let ms = this.pauseMs || 0;
    if (this.paused && this.pauseStarted) ms += performance.now() - this.pauseStarted;
    return { pauseCount: this.pauseCount || 0, pauseMs: Math.round(ms) };
  }

  get score() {
    return this.sim ? this.sim.score : 0;
  }

  get lapMult() {
    return this.sim ? this.sim.lapMult : 1;
  }

  get launchActive() {
    return !!this.sim?.launchActive;
  }

  get gameOver() {
    return !!this.sim?.gameOver;
  }

  // =========================================================================
  // DEBUG helpers (used by the automated play-tests; handy in the console too:
  //   game.scene.keys.Game.debugTeleport(8000))
  debugTeleport(d) {
    this.sim?.debugTeleport(d);
    this.syncFromSim();
  }

  skipZoneWindow() {
    this.sim?.skipZoneWindow();
    this.syncFromSim();
  }

  triggerDevBoss() {
    this.sim?.triggerDevBoss();
  }

  debugCenter(d) { return this.sim?.debugCenter(d); }

  // =========================================================================
  // HUD DATA (read by UIScene every frame)
  hudState() {
    this.syncFromSim();
    const p = this.player;
    // No roadblocks, so the roadblock warning banner stays off.
    const warn = null;
    // croc river warning
    let riverWarn = null;
    const rv = this.spawner.nextRiverAhead(p.d);
    if (rv) {
      const ahead = rv.d - RIVER.waterWidth / 2 - p.d;
      if (ahead < RIVER.warnDistance && ahead > -RIVER.waterWidth) {
        const offRoad = Math.abs(p.x - cx2(p.d)) > ROAD_HALF - 2;
        riverWarn = { distM: Math.max(0, Math.round(ahead / HUD.pixelsPerMeter)), offRoad };
      }
    }
    return {
      riverWarn,
      zone: this.zone,
      lap: this.demo ? 1 : lapIndex(p.d) + 1,
      lapMult: this.lapMult,
      askFeedback: !!this.askFeedback,
      speedKmh: Math.round(p.speed * HUD.speedToKmh),
      distM: Math.floor(p.d / HUD.pixelsPerMeter),
      score: this.score,
      best: Math.max(this.best, this.score),
      newBest: !!this.newBest,
      hp: p.hp, maxHp: p.maxHp,
      record: this.record,
      vehicleName: p.vehicle?.name || 'Getaway Van',
      gap: this.pursuit.gap, maxGap: PURSUIT.maxGap, danger: this.pursuit.danger,
      launchActive: this.launchActive,
      vanScreenY: (p.y - this.cameras.main.midPoint.y) * this.cameras.main.zoom + GAME_HEIGHT / 2,
      boxT: this.cops.boxT, bustTime: COPS.bustTime, boxed: this.cops.boxed,
      copKills: this.cops.kills, copCount: this.cops.activeCount,
      paceKmh: Math.round(this.pursuit.paceAt(p.d) * HUD.speedToKmh), paceSpeed: this.pursuit.paceAt(p.d),
      belowPace: p.vel.f < this.pursuit.paceAt(p.d),
      endReason: this.endReason,
      demo: !!this.demo,
      demoComplete: this.endReason === 'demo',
      runTime: this.sim?.runTime || 0,
      turbo: p.turbo, turboActive: p.turboActive,
      inventory: this.inventory,
      boosting: p.boostTimer > 0,
      drifting: p.drifting, sliding: p.sliding,
      driftMult: p.driftMult, driftPoints: Math.round(p.driftPoints * this.lapMult),
      speed01: clamp(p.speed / CAR.maxSpeed, 0, 1.5),
      airborne: p.airborne,
      gameOver: this.gameOver,
      paused: !!this.paused,
      warn,
      trafficWarn: this.trafficWarnings(),
      boss: this.fight?.snapshot() || null,
      dev: devOn() ? { zone: this.demo ? 1 : zoneOrdinal(p.d) + 1, zoneId: this.demo ? 'red' : zoneAt(p.d).id } : null,
      mode: this.mode,
      paid: !!this.paid,
      seed: this.runSeed,
      weekId: this.weekId,
      submitStatus: this.submitStatus || submitSnapshot().message || '',
      eligible: this.mode === 'weekly' && !devOn() && !this.demo,
      pauseRemainMs: Math.max(0, this.pauseRemainMs || 0),
      pauseBudgetMs: Math.max(0, this.pauseBudgetMs || 0),
      pauseGrace: this.pauseGrace || 0,
      competitivePause: this.mode === 'weekly' && !devOn(),
    };
  }

  /**
   * Things still above the viewport. Each marker is the lane it will cross,
   * in screen pixels, plus how close it is (0 far .. 1 now).
   *   car / solid  red chevron (a solid obstacle near the road)
   *   train        wider double chevron, one per road train
   *   pickup       green diamond
   */
  trafficWarnings() {
    const cam = this.cameras.main;
    const zoom = cam.zoom || 1;
    const width = cam.width;
    const height = cam.height;
    // Phaser's scroll is the unzoomed top-left. The visible world is zoomed about the centre.
    const worldTop = cam.scrollY + height / 2 - height / (2 * zoom);
    const worldBot = cam.scrollY + height / 2 + height / (2 * zoom);
    const midX = cam.scrollX + width / 2;
    const pending = [];
    const pushAhead = (kind, x, d, hitH = 40) => {
      const gap = worldTop - (-d + hitH / 2);
      if (gap <= 0 || gap > TRAFFIC_WARN.range) return;
      pending.push({
        kind,
        edge: 'top',
        x: (x - midX) * zoom + width / 2,
        closeness: 1 - gap / TRAFFIC_WARN.range,
      });
    };
    for (const e of this.entities.all) {
      if (!e.alive || e.knocked) continue;
      const kind = this.laneWarnKind(e);
      if (!kind) continue;
      let nearD = e.d;
      let nearH = e.hitH || 40;
      if (kind === 'train') {
        for (const t of this.entities.all) {
          if (!t.alive || t.knocked || t.defKey !== 'rttrailer') continue;
          if (Math.abs((t.offset ?? 0) - (e.offset ?? 0)) > 24) continue;
          if (t.d < e.d && e.d - t.d < 560 && t.d < nearD) {
            nearD = t.d;
            nearH = t.hitH;
          }
        }
      }
      const off = e.offset != null ? e.offset : (e.off != null ? e.off : (e.x - cx2(e.d)));
      if ((kind === 'solid' || kind === 'hazard') && Math.abs(off) > ROAD_HALF + TRAFFIC_WARN.nearRoad) continue;
      const laneX = cx2(-worldTop) + off;
      pushAhead(kind, laneX, nearD, nearH);
    }
    if (this.fight?.active) {
      for (const part of this.fight.parts || []) {
        pushAhead('boss', part.x, part.d, part.h || 80);
      }
    }
    const p = this.player;
    for (const c of this.cops?.cops || []) {
      if (!c.active) continue;
      const behind = (-c.d) - worldBot;
      if (behind > 0 && behind < 900) {
        pending.push({
          kind: 'cop',
          edge: 'bottom',
          x: (c.x - midX) * zoom + width / 2,
          closeness: 1 - behind / 900,
        });
      } else if (c.d > p.d - 40) {
        pushAhead('cop', c.x, c.d, 70);
      }
    }
    pending.sort((a, b) => b.closeness - a.closeness);
    const kept = [];
    for (const w of pending) {
      if (kept.some((k) => k.kind === w.kind && k.edge === w.edge && Math.abs(k.x - w.x) < 18)) continue;
      kept.push(w);
    }
    return kept;
  }

  /** 'car' | 'train' | 'solid' | 'pickup' | 'hazard' | 'enemy' | 'boss' | 'cop' | null */
  laneWarnKind(e) {
    if (e.group === 'pickup' && e.type) return 'pickup';
    if (e.tex === 'kangaroo' || e.kind === 'buffalo' || e.kind === 'dingo' || e.kind === 'emu'
      || e.kind === 'camel' || e.kind === 'magpie' || e.kind === 'wombat' || e.kind === 'dropbear'
      || e.kind === 'hog' || e.kind === 'bull') return 'hazard';
    if (e.kind && e.hp != null && e.speedF != null) return 'enemy';
    if (!e.def || e.solid === false) return null;
    if (e.def.kind === 'zone' || e.defKey === 'rttrailer' || e.defKey === 'roosign') return null;
    if (e.def.kind === 'traffic') return 'car';
    if (e.defKey === 'rtcab') return 'train';
    if (e.def.kind === 'static' || e.def.kind === 'knock' || e.def.kind === 'heavy') return 'solid';
    return null;
  }
}
