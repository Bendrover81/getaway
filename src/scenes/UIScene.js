// ---------------------------------------------------------------------------
// UIScene.js  -  Everything drawn ON TOP of the game, in screen space:
//   * speed lines, turbo streaks, damage flash, red "they're catching you" glow
//   * speedometer dial, health / turbo / pursuit-gap bars, score
//   * popups (DRIFT x3 +420, AIR 1.2s +500 ...), roadblock warning,
//     and lane chevrons for traffic still off the top of the screen
//   * touch buttons (DRIFT, TURBO), the PAUSE and mute buttons, the pause overlay,
//     and the game-over screen
// It runs in parallel with GameScene and asks it for `hudState()` each frame.
// ---------------------------------------------------------------------------
import Phaser from 'phaser';
import { GAME_WIDTH as W, GAME_HEIGHT as H, FX, HUD, CAR, TURBO, PURSUIT, RIVER, FEEDBACK_FORM_URL } from '../config.js';
import { bus } from '../systems/bus.js';
import { audio } from '../systems/Audio.js';
import { isColourblind, toggleColourblind, quality, toggleQuality, CB, formatScore, formatRow } from '../systems/settings.js';
import { pickupTex } from '../objects/Pickup.js';
import { createPlate } from '../art/plate.js';
import { clearDrivingTouch, touchState } from '../input/touchState.js';
import ControlsMenu from '../ui/ControlsMenu.js';
import PauseMenu from '../ui/PauseMenu.js';
import GameOverPhone from '../ui/GameOverPhone.js';
import { bindingLabel, controlsHint, hudBindingLabel, onBindingsChange } from '../input/bindings.js';
import { touchOverlayVisible, layoutEditOn, refreshTouchOverlay } from '../ui/TouchOverlay.js';
import { clamp, lerp, rand } from '../utils/math.js';
import WalletBar from '../ui/WalletBar.js';
import PotPanel from '../ui/PotPanel.js';
import AgeGate from '../ui/AgeGate.js';
import { resetAgeGate } from '../chain/gate.js';
import { connectedAccount } from '../chain/webauth.js';
import { PRACTICE_BADGE, PAID_RUNS_ENABLED } from '../chain/config.js';
import { devOn } from '../dev.js';
import { demoOn, competitiveUiOn, openHowItWorks, openExternal } from '../demo.js';
import { liveFeedbackUrl } from '../launch.js';
import { bannerPayload, BANNER_MS, BANNER_BAND } from '../systems/BossBanner.js';
import { playBossVoice, syncBossVoiceMute } from '../systems/BossVoice.js';
import { radio } from '../systems/Radio.js';
import {
  getMusicVolume, getSfxVolume, setMusicVolume, setSfxVolume,
} from '../systems/volumes.js';

const FONT = 'Arial, Helvetica, sans-serif';

// Touch buttons (screen coords)
const BTN_DRIFT = { x: W - 380, y: H - 100, r: 66 };
const BTN_TURBO = { x: 120, y: H - 110, r: 72 };
// Top-right, under the score stack: clear of the bars, the dial, and the touch pedals.
const PAUSE_BTN = { x: W - 128, y: 132, w: 104, h: 36 };
// Immediately left of PAUSE. Same row, so the pair reads as one control.
const MUTE_BTN = { x: W - 176, y: 132, w: 40, h: 36 };
const RADIO_BTN = { x: W - 224, y: 132, w: 40, h: 36 };

// Speedometer dial
const DIAL = { x: W - 150, y: H - 130, r: 100 };

export default class UIScene extends Phaser.Scene {
  constructor() {
    super('UI');
  }

  create() {
    this.game_ = this.scene.get('Game');
    this.lines = [];
    for (let i = 0; i < 70; i++) this.lines.push(this.newLine(true));
    this.edgeLines = [];
    for (let i = 0; i < FX.edgeStreakCount; i++) {
      this.edgeLines.push({ x: Math.random() < 0.5 ? rand(0, W * 0.16) : rand(W * 0.84, W), y: rand(-400, H), len: rand(160, 420), v: rand(1.8, 3.2), w: rand(3, 7) });
    }
    this.turboBurst = 0;
    bus.on('turboStart', () => { this.turboBurst = 1; });

    // ---- graphics layers
    this.fxG = this.add.graphics().setDepth(0);      // speed lines / glows
    this.barG = this.add.graphics().setDepth(5);     // bars and dial
    this.btnG = this.add.graphics().setDepth(6);     // touch buttons
    this.trafficG = this.add.graphics().setDepth(16); // lane warnings along the top edge
    this.flash = this.add.rectangle(W / 2, H / 2, W, H, 0xff2020, 0).setDepth(2);

    // ---- text
    const T = (x, y, size, color, ox = 0, oy = 0, bold = true) =>
      this.add.text(x, y, '', {
        fontFamily: FONT, fontSize: size + 'px', fontStyle: bold ? 'bold' : 'normal', color,
        stroke: '#000000', strokeThickness: Math.max(3, Math.round(size / 7)),
      }).setOrigin(ox, oy).setDepth(10);

    this.speedText = T(DIAL.x, DIAL.y + 4, 56, '#ffffff', 0.5, 0.5);
    this.unitText = T(DIAL.x, DIAL.y + 42, 16, '#9fd3e8', 0.5, 0.5);
    this.paceLabel = T(DIAL.x, DIAL.y - 78, 15, '#ff8a80', 0.5, 0.5);

    this.hpLabel = T(24, 14, 14, '#ffffff', 0, 0).setText('DAMAGE');
    this.turboLabel = T(24, 56, 14, '#9be7ff', 0, 0).setText('TURBO  [D]');

    this.gapLabel = T(W / 2, 12, 15, '#ffffff', 0.5, 0).setText('PURSUIT GAP');
    this.gapNote = T(W / 2, 54, 15, '#ffffff', 0.5, 0);

    this.scoreText = T(W - 24, 12, 34, '#ffffff', 1, 0);
    this.distText = T(W - 24, 54, 20, '#d0e8ff', 1, 0);
    this.bestText = T(W - 24, 80, 16, '#ffd84a', 1, 0);
    this.killText = T(W - 24, 102, 16, '#7fb6ff', 1, 0);
    this.lapText = T(24, 96, 18, '#ffe08a', 0, 0).setText('LAP 1   x1');
    // Sit to the right of the start-lights panel so PRACTICE / FREE DEMO stay readable.
    this.modeText = T(96, 118, 13, '#d0e8ff', 0, 0).setText('PRACTICE');
    // BOXED IN meter (fills while cops sit on both sides of you)
    this.boxG = this.add.graphics().setDepth(8);
    this.boxText = T(W / 2, 96, 28, '#ff5a5a', 0.5, 0.5).setDepth(9).setVisible(false);

    this.driftText = T(W / 2, 128, 46, '#ffb02e', 0.5, 0.5);
    this.driftSub = T(W / 2, 168, 24, '#ffe3a8', 0.5, 0.5);
    this.warnText = T(W / 2, 214, 30, '#ff4040', 0.5, 0.5);
    this.warnArrow = this.add.image(W / 2, 270, 'warn').setDepth(10).setVisible(false);
    this.gapMark = T(W / 2, 306, 18, '#ffd21a', 0.5, 0.5);
    this.behindText = T(W / 2, 96, 26, '#ff3030', 0.5, 0.5);

    this.hint = T(W / 2, H - 168, 14, '#ffffff', 0.5, 0.5, false).setText(controlsHint());
    this.add.text(W / 2, H - 8, '© 2026 Bendrover. All rights reserved.', {
      fontFamily: FONT, fontSize: '12px', color: '#d9cbb6',
    }).setOrigin(0.5, 1).setDepth(72);
    this.offHint = onBindingsChange(() => { if (this.hint) this.hint.setText(controlsHint()); });
    this.tweens.add({ targets: this.hint, alpha: 0, delay: 9000, duration: 1500 });

    // zone banner ("ENTERING THE TOP END")
    // Bottom strip: OIL / TURBO / GUN. Counts for gear; turbo shows its meter. Boxes are touch buttons.
    this.invG = this.add.graphics().setDepth(5);
    this.invItems = [];
    const invDefs = [
      { key: 'oil', label: 'OIL', hotkey: 'A', tex: 'pk-oil', kind: 'count', action: 'useOil' },
      { key: 'turbo', label: 'TURBO', hotkey: 'D', tex: 'pk-turbo', kind: 'turbo', action: 'turbo' },
      { key: 'ammo', label: 'GUN', hotkey: 'F', tex: 'pk-ammo', kind: 'count', action: 'shoot' },
    ];
    invDefs.forEach((def, i) => {
      const x = W / 2 - 100 + i * 100, y = H - 80;
      const icon = this.add.image(x, y - 8, def.tex).setDepth(6).setScale(0.8);
      // Turbo shows 0-100, so that number sits further inside the box than a single digit.
      const count = T(def.kind === 'turbo' ? x + 14 : x + 26, y - 20, def.kind === 'turbo' ? 16 : 22, '#ffffff', 0.5, 0.5).setDepth(7);
      const lab = T(x, y + 26, 13, '#e8e0d0', 0.5, 0.5).setDepth(7).setText(`[${def.hotkey}] ${def.label}`);
      this.invItems.push({ ...def, icon, count, lab });
    });

    // drag-launch christmas tree
    this.treeG = this.add.graphics().setDepth(25);
    this.treeText = T(W / 2, 128, 64, '#ffffff', 0.5, 0.5).setDepth(26).setVisible(false);
    this.treeStage = null;
    bus.on('launch', (o) => this.onLaunch(o));

    this.banner = T(W / 2, 196, 32, '#ffe08a', 0.5, 0.5).setDepth(30).setVisible(false);
    this.banner.setWordWrapWidth(1180);
    this.banner.setAlign('center');
    this.bannerSub = T(W / 2, 570, 22, '#ffffff', 0.5, 0.5, false).setDepth(30).setVisible(false);

    // croc river warning
    this.crocText = T(W / 2, 214, 30, '#ffffff', 0.5, 0.5);
    this.crocSub = T(W / 2, 250, 20, '#ffffff', 0.5, 0.5);

    // ---- game-over overlay
    this.overlay = this.add.container(0, 0).setDepth(50).setVisible(false);
    const dim = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.62);
    this.goTitle = T(W / 2, 52, 64, '#ff4b3e', 0.5, 0.5);
    this.goSub = T(W / 2, 108, 18, '#ffd0cc', 0.5, 0.5, false);
    this.goSub.setWordWrapWidth(920).setAlign('center');
    this.goStats = T(W / 2, 162, 24, '#ffffff', 0.5, 0.5);
    this.goBest = T(W / 2, 198, 26, '#ffd84a', 0.5, 0.5);
    this.goBoardTitle = T(W / 2, 232, 15, '#ffe08a', 0.5, 0).setText('HIGH SCORES');
    this.goRows = [];
    for (let i = 0; i < 10; i++) this.goRows.push(T(W / 2, 256 + i * 22, 16, '#ffffff', 0.5, 0));
    this.goRestart = T(W / 2, 500, 24, '#ffffff', 0.5, 0.5);
    this.goPlate = createPlate(this, W / 2, 608, 0.72);
    this.overlay.add([
      dim, this.goTitle, this.goSub, this.goStats, this.goBest, this.goBoardTitle,
      ...this.goRows, this.goRestart, this.goPlate,
    ]);
    this.overShownAt = 0;

    // ---- popups
    this.popups = [];
    this.popupSlot = 0;

    // ---- events from the game
    this.onPopup = (o) => this.addPopup(o);
    this.onHit = ({ damage }) => { this.flash.setFillStyle(0xff2020, 1).setAlpha(clamp(0.18 + damage * 0.012, 0.2, 0.55)); };
    this.onOver = () => { this.pendingOver = this.time.now + 900; };
    this.onReset = () => this.resetUi();
    this.onBanner = (o) => this.showBanner(o.text);
    bus.on('popup', this.onPopup);
    bus.on('hit', this.onHit);
    bus.on('gameover', this.onOver);
    bus.on('reset', this.onReset);
    bus.on('banner', this.onBanner);
    this.onBossIntro = (o) => this.showBossIntro(o);
    bus.on('bossIntro', this.onBossIntro);
    radio.onToast = (text) => this.showRadioToast(text);
    radio.load();
    this.events.once('shutdown', () => {
      bus.off('popup', this.onPopup); bus.off('hit', this.onHit);
      bus.off('gameover', this.onOver);       bus.off('reset', this.onReset);
      bus.off('bossIntro', this.onBossIntro);
    });

    this.demo = demoOn();
    this.createPauseUi();
    this.controls = new ControlsMenu(this);
    this.pauseMenu = new PauseMenu(this);
    this.gameOverPhone = new GameOverPhone(this);
    if (competitiveUiOn()) {
      this.walletBar = new WalletBar(this, { x: 16, y: 8, depth: 59 });
      for (const node of this.walletBar.nodes || []) node.setVisible(false);
      this.potPanel = new PotPanel(this);
      this.ageGate = new AgeGate(this);
    }
    this.buildGameOverLinks();
    this.submitText = this.add.text(W / 2, 456, '', {
      fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#ffe08a',
      stroke: '#000000', strokeThickness: 3, align: 'center', wordWrap: { width: 900 },
    }).setOrigin(0.5).setDepth(51).setVisible(false);
    this.overlay.add(this.submitText);

    // Pause / resume / restart buttons, and tap-to-restart on the game-over screen.
    // The finger that hits one of these is swallowed so it never becomes the gas pedal.
    this.input.on('pointerdown', (pointer) => this.onPointerDown(pointer));

    this.showTouch = !!(this.sys.game.device.input.touch) || /[?&]touch/.test(location.search);
    refreshTouchOverlay({ active: true });
    this.pendingOver = 0;
  }

  restart() {
    const game = this.scene.get('Game');
    if (game?.restartRun) game.restartRun();
    else game?.scene.restart();
  }

  resetUi() {
    if (!this.overlay) return;
    this.overlay.setVisible(false);
    this.gameOverPhone?.hide();
    this.syncGameOverLinks(false);
    if (this.submitText) this.submitText.setVisible(false);
    if (this.potPanel?.isOpen) this.potPanel.close();
    if (this.pauseOverlay) this.pauseOverlay.setVisible(false);
    if (this.pauseMenu) this.pauseMenu.close();
    if (this.pauseBtn) this.pauseBtn.setVisible(true);
    if (this.banner) { this.tweens.killTweensOf(this.banner); this.banner.setVisible(false); }
    this.hideFeedback();
    this.pendingOver = 0;
    this.treeStage = null; if (this.treeText) this.treeText.setVisible(false);
    if (this.treeG) this.treeG.clear();
    if (this.bossIntro) this.bossIntro.setVisible(false);
    for (const p of this.popups) p.t.destroy();
    this.popups = [];
  }

  newLine(randomY) {
    const edge = Math.random() < 0.8;
    const x = edge
      ? (Math.random() < 0.5 ? rand(0, W * 0.3) : rand(W * 0.7, W))
      : rand(0, W);
    return { x, y: randomY ? rand(-200, H) : rand(-300, -20), len: rand(60, 220), v: rand(1.6, 3.4), a: rand(0.12, 0.4) };
  }

  // -------------------------------------------------------------------------
  update(time, delta) {
    const dt = Math.min(delta, 50) / 1000;
    this.readTouch();
    if (this.controls?.isOpen) this.controls.tick();
    refreshTouchOverlay({
      active: layoutEditOn() || (!!this.game_?.ready && !this.game_?.paused && !this.game_?.gameOver),
    });

    const g = this.game_;
    if (!g || !g.ready || !g.player) return;
    const s = g.hudState();
    this.vanScreenY = s.vanScreenY;
    this.syncPauseChrome(s);
    this.drawMuteButton();
    this.drawRadioButton();
    syncBossVoiceMute();
    radio.duck(!!s.boss);
    const showWallet = competitiveUiOn() && !!(s.paused || s.gameOver) && !layoutEditOn();
    if (this.walletBar) {
      for (const node of this.walletBar.nodes || []) node.setVisible(showWallet);
    }
    if (s.paused) this.tweens.prevTime = Date.now();

    if (!s.paused) {
      this.drawFx(dt, s);
      this.drawTrafficWarn(s);
      this.updatePopups(dt);
      if (this.flash.alpha > 0) this.flash.setAlpha(Math.max(0, this.flash.alpha - dt * 1.4));
    }
    // the tree only exists during the countdown (+ a moment for GO)
    if (s.gameOver || (!s.launchActive && this.treeStage !== null && this.treeStage !== 'go')) {
      this.treeStage = null;
      this.treeText.setVisible(false);
    }
    this.drawTree();
    this.drawBossHud(s);
    this.drawDevHud(s);
    this.drawBars(s);
    this.drawInventory(s);
    this.updateTexts(s, dt);
    this.drawTouchButtons();
    if (this.overlay?.visible && this.submitText && s.submitStatus) {
      this.submitText.setText(s.submitStatus).setVisible(true);
    }

    // game over overlay
    if (this.pendingOver && time > this.pendingOver && !this.overlay.visible) {
      this.showGameOver(s);
      this.pendingOver = 0;
    }
  }

  // ---- touch ---------------------------------------------------------------
  readTouch() {
    this.releaseSwallowed();
    // While the run is frozen, a finger on the screen must not become gas on resume.
    if (this.game_?.paused) {
      clearDrivingTouch();
      return;
    }
    // The viewport overlay owns driving fingers when it is on screen.
    if (touchOverlayVisible() || layoutEditOn()) return;
    const pointers = this.input.manager.pointers.slice(1); // 0 = mouse
    for (const p of pointers) {
      if (!p.isDown) continue;
      touchState.used = true;
    }
  }

  drawTouchButtons() {
    const g = this.btnG;
    g.clear();
    if (BTN_DRIFT.text) BTN_DRIFT.text.setVisible(false);
    if (BTN_TURBO.text) BTN_TURBO.text.setVisible(false);
  }

  // ---- speed lines, turbo streaks, danger glow ------------------------------
  drawFx(dt, s) {
    const g = this.fxG;
    g.clear();

    // intensity of speed lines rises with speed; turbo maxes it out
    const sp = clamp(s.speed01, 0, 1.5);
    let k = clamp((sp - FX.speedLineStart) / (1 - FX.speedLineStart), 0, 1);
    if (s.turboActive) k = 1.3;
    if (s.boosting) k = Math.max(k, 0.8);
    const count = Math.round(FX.speedLineCount * Math.min(1, k) * 1.4);
    for (let i = 0; i < count && i < this.lines.length; i++) {
      const l = this.lines[i];
      l.y += l.v * (700 + sp * 2800) * dt;
      if (l.y > H + 40) Object.assign(l, this.newLine(false));
      const len = l.len * (0.5 + k * 1.6);
      g.lineStyle(2 + k * 2, 0xffffff, Math.min(FX.speedLineAlpha, l.a * 1.6 * clamp(k * 1.3, 0.15, 1)));
      g.lineBetween(l.x, l.y, l.x, l.y - len);
    }

    // edge motion streaks: thicker, longer streaks hugging the left/right edges
    const ek = clamp((sp - 0.5) / 0.5, 0, 1) + (s.turboActive ? 0.5 : 0) + this.turboBurst * 0.6;
    if (ek > 0) {
      for (let i = 0; i < FX.edgeStreakCount; i++) {
        const e = this.edgeLines[i];
        e.y += e.v * (900 + sp * 3200) * (1 + this.turboBurst) * dt;
        if (e.y > H + 200) { e.y = rand(-600, -50); e.x = Math.random() < 0.5 ? rand(0, W * 0.16) : rand(W * 0.84, W); }
        const len = e.len * (0.6 + ek);
        g.lineStyle(e.w, 0xfff4e0, Math.min(0.6, 0.35 * ek));
        g.lineBetween(e.x, e.y, e.x, e.y - len);
      }
    }

    // vignette: darkened edges that deepen with speed (radial feel)
    const vk = clamp((sp - 0.4) / 0.6, 0, 1) * FX.vignetteMax + this.turboBurst * 0.15;
    if (vk > 0.01) {
      for (let i = 0; i < 10; i++) {
        const t = (10 - i) / 10;
        g.fillStyle(0x1a0a04, vk * 0.12 * t);
        const m = i * 14;
        g.fillRect(0, 0, m + 14, H).fillRect(W - m - 14, 0, m + 14, H);
        g.fillRect(0, 0, W, m + 14).fillRect(0, H - m - 14, W, m + 14);
      }
    }

    // turbo burst: quick white/blue flash + radial streak burst that decays fast
    if (this.turboBurst > 0) {
      this.turboBurst = Math.max(0, this.turboBurst - dt * 2.6);
      g.fillStyle(0xdff6ff, 0.22 * this.turboBurst);
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2 + 0.05;
        const r0 = 140 + (1 - this.turboBurst) * 500, r1 = r0 + 200 + 500 * this.turboBurst;
        g.lineStyle(rand(2, 5), i % 2 ? 0xffffff : 0x8fe3ff, 0.55 * this.turboBurst);
        g.lineBetween(W / 2 + Math.cos(a) * r0 * 1.6, H * 0.62 + Math.sin(a) * r0, W / 2 + Math.cos(a) * r1 * 1.6, H * 0.62 + Math.sin(a) * r1);
      }
    }

    // turbo: radial streaks from the screen centre + coloured edges
    if (s.turboActive) {
      for (let i = 0; i < 34; i++) {
        const a = rand(0, Math.PI * 2);
        const r0 = rand(220, 420), r1 = r0 + rand(120, 360);
        g.lineStyle(rand(1.5, 4), i % 3 ? 0x7fdcff : 0xffd27a, rand(0.15, 0.5));
        g.lineBetween(W / 2 + Math.cos(a) * r0 * 1.5, H / 2 + Math.sin(a) * r0, W / 2 + Math.cos(a) * r1 * 1.5, H / 2 + Math.sin(a) * r1);
      }
      for (let i = 0; i < 8; i++) {
        g.fillStyle(0x4fc3ff, 0.035);
        g.fillRect(0, 0, 40 + i * 22, H).fillRect(W - 40 - i * 22, 0, 40 + i * 22, H);
      }
    } else if (s.boosting) {
      g.fillStyle(0xffb02e, 0.04).fillRect(0, 0, W, H);
    }

    // danger glow at the REAR (bottom) edge: stronger as the gap closes
    const danger = clamp((s.danger - 0.3) / 0.7, 0, 1);
    if (danger > 0) {
      const pulse = 0.65 + 0.35 * Math.sin(this.time.now / (260 - danger * 150));
      for (let i = 0; i < 14; i++) {
        g.fillStyle(0xff1a1a, danger * pulse * 0.1);
        g.fillRect(0, H - 40 - i * 17, W, 40 + i * 17);
      }
    }
  }

  // ---- bars and dial --------------------------------------------------------
  drawBars(s) {
    const g = this.barG;
    g.clear();

    const cb = isColourblind();
    const hpFrac = s.hp / s.maxHp;
    // health (top-left). Colourblind: sky / yellow / vermilion, never green vs red.
    const hpCol = cb
      ? (hpFrac > 0.5 ? CB.sky : hpFrac > 0.25 ? CB.yellow : CB.vermilion)
      : (hpFrac > 0.5 ? 0x4cd964 : hpFrac > 0.25 ? 0xffb02e : 0xff3b30);
    this.bar(g, 24, 32, 300, 16, hpFrac, hpCol, hpFrac < 0.25 && Math.floor(this.time.now / 180) % 2);

    // turbo (below it)
    const ready = s.turbo >= TURBO.minToStart;
    const turboCol = s.turboActive ? CB.white : cb
      ? (ready ? CB.magenta : 0x7a4e78)
      : (ready ? 0x4fc3ff : 0x2b6f8c);
    this.bar(g, 24, 74, 300, 12, s.turbo, turboCol);
    // mark the minimum needed to start
    g.lineStyle(2, 0xffffff, 0.7).lineBetween(24 + 300 * TURBO.minToStart, 72, 24 + 300 * TURBO.minToStart, 88);

    // pursuit gap (top centre)
    const frac = s.gap / s.maxGap;
    const low = s.gap < PURSUIT.warnBelow;
    const col = cb
      ? (frac > 0.55 ? CB.sky : frac > 0.3 ? CB.yellow : CB.vermilion)
      : (frac > 0.55 ? 0x4cd964 : frac > 0.3 ? 0xffb02e : 0xff3b30);
    this.bar(g, W / 2 - 230, 32, 460, 18, frac, col, low && Math.floor(this.time.now / 160) % 2);

    // speedometer dial
    const a0 = Math.PI * 0.75, sweep = Math.PI * 1.5;
    const frac2 = clamp(s.speedKmh / HUD.speedToKmh / HUD.dialMaxSpeed, 0, 1);
    g.lineStyle(16, 0x000000, 0.55).beginPath().arc(DIAL.x, DIAL.y, DIAL.r, a0, a0 + sweep, false).strokePath();
    // red zone above normal top speed
    const redStart = CAR.maxSpeed / HUD.dialMaxSpeed;
    g.lineStyle(6, 0xff3b30, 0.5).beginPath().arc(DIAL.x, DIAL.y, DIAL.r + 10, a0 + sweep * redStart, a0 + sweep, false).strokePath();
    const vcol = s.turboActive ? 0xffffff : s.boosting ? 0xffb02e : frac2 > redStart ? 0xff8a4c : 0x4fc3ff;
    if (frac2 > 0.005) {
      g.lineStyle(14, vcol, 1).beginPath().arc(DIAL.x, DIAL.y, DIAL.r, a0, a0 + sweep * frac2, false).strokePath();
    }
    // pace marker: speed you must hold to keep the gap
    const pf = clamp(s.paceSpeed / HUD.dialMaxSpeed, 0, 1);
    const pa = a0 + sweep * pf;
    g.lineStyle(5, s.belowPace ? 0xff3b30 : 0xffffff, 1)
      .lineBetween(DIAL.x + Math.cos(pa) * (DIAL.r - 14), DIAL.y + Math.sin(pa) * (DIAL.r - 14),
        DIAL.x + Math.cos(pa) * (DIAL.r + 16), DIAL.y + Math.sin(pa) * (DIAL.r + 16));
  }

  bar(g, x, y, w, h, frac, color, flashWhite = false) {
    g.fillStyle(0x000000, 0.6).fillRect(x - 3, y - 3, w + 6, h + 6);
    g.fillStyle(0x333333, 1).fillRect(x, y, w, h);
    g.fillStyle(flashWhite ? 0xffffff : color, 1).fillRect(x, y, w * clamp(frac, 0, 1), h);
  }

  // ---- texts ----------------------------------------------------------------
  updateTexts(s, dt) {
    this.speedText.setText(String(s.speedKmh));
    this.speedText.setColor(s.turboActive ? '#ffffff' : s.belowPace ? '#ff8a80' : '#ffffff');
    this.unitText.setText('KM/H');
    this.paceLabel.setText(`PACE ${s.paceKmh}`).setColor(s.belowPace ? '#ff5a4d' : '#9be7a8');
    if (this.turboLabel) this.turboLabel.setText(`TURBO  [${hudBindingLabel('turbo')}]`);

    const scoreX = touchOverlayVisible() ? W - 168 : W - 24;
    this.scoreText.setX(scoreX).setText(formatScore(s.score));
    this.distText.setX(scoreX).setText(`${s.distM} m`);
    if (this.lapText) {
      const mult = s.lapMult || 1;
      const multLabel = Number.isInteger(mult) ? `x${mult}` : `x${mult.toFixed(1)}`;
      this.lapText.setText(`LAP ${s.lap || 1}   ${multLabel}`);
    }
    if (this.modeText) {
      if (s.dev) this.modeText.setText('DEV  ·  INELIGIBLE');
      else if (s.demo) this.modeText.setText('FREE DEMO');
      else if (s.paid) this.modeText.setText(PAID_RUNS_ENABLED ? 'PAID POT' : 'PAID DRY-RUN');
      else if (s.mode === 'weekly') this.modeText.setText('WEEKLY SEED');
      else this.modeText.setText('PRACTICE');
    }
    this.bestText.setX(scoreX).setText(`BEST ${formatScore(s.best)}`);
    this.killText.setX(scoreX).setText(s.copKills ? `COPS DOWN ${s.copKills}` : '');
    const bg = this.boxG; bg.clear();
    if (s.boxT > 0.05 && !s.gameOver) {
      const f = clamp(s.boxT / s.bustTime, 0, 1);
      const blink = Math.floor(this.time.now / 160) % 2 === 0;
      this.boxText.setText(s.boxed ? 'BOXED IN!  BREAK FREE!' : 'BROKE FREE').setColor(s.boxed ? (blink ? '#ff4040' : '#ffffff') : '#9be7a8').setVisible(true);
      bg.fillStyle(0x000000, 0.6).fillRect(W / 2 - 160, 116, 320, 14);
      bg.fillStyle(f > 0.7 ? 0xff2d2d : 0x4fa3ff, 1).fillRect(W / 2 - 158, 118, 316 * f, 10);
    } else this.boxText.setVisible(false);

    const low = s.gap < PURSUIT.warnBelow;
    const bossOn = !!s.boss;
    this.gapNote.setText(s.launchActive ? 'get ready...' : s.belowPace ? 'TOO SLOW - speed up!' : 'holding the gap')
      .setColor(s.belowPace ? '#ff8a80' : '#9be7a8')
      .setVisible(!bossOn);
    this.behindText.setText(!bossOn && low && !(s.boxT > 0.05) ? 'THEY\'RE CLOSING IN!' : '')
      .setAlpha(0.55 + 0.45 * Math.sin(this.time.now / 90));

    // drift multiplier / points readout
    if (s.drifting && s.driftPoints > 0) {
      this.driftText.setText(`DRIFT x${s.driftMult}`).setVisible(true);
      this.driftSub.setText(`+${s.driftPoints}`).setVisible(true);
      this.driftText.setScale(1 + 0.04 * Math.sin(this.time.now / 70));
    } else {
      this.driftText.setVisible(false);
      this.driftSub.setVisible(false);
    }

    // croc river warning: only prominent (red, blinking) when you're OFF-ROAD
    if (s.riverWarn && !s.warn && !s.gameOver) {
      const off = s.riverWarn.offRoad;
      const blink = Math.floor(this.time.now / 200) % 2;
      this.crocText.setText(`CROC CROSSING  ${s.riverWarn.distM} m`).setVisible(true)
        .setColor(off ? '#ff4040' : '#cfe8b0').setFontSize(off ? 34 : 24).setAlpha(off && blink ? 0.5 : 1);
      this.crocSub.setText((off ? 'OFF-ROAD: HIT A RAMP ON THE BANK AND JUMP!' : 'Bridge on the road is safe') + (off ? `   -   recommended ${RIVER.recommendedKmh} km/h` : '')).setVisible(true)
        .setColor(off ? '#ffd0c0' : '#cfe8b0');
      if (!off) this.crocSub.setText('Shallow water on the bridge slows you a little — still safe from crocs');
    } else {
      this.crocText.setVisible(false);
      this.crocSub.setVisible(false);
    }

    // roadblock warning + gap marker
    if (s.warn) {
      const blink = Math.floor(this.time.now / (s.warn.urgent ? 130 : 260)) % 2;
      this.warnText.setText(`ROADBLOCK AHEAD  ${s.warn.distM} m`).setVisible(true).setAlpha(blink ? 1 : 0.45);
      const gx = clamp(s.warn.gapScreenX, 40, W - 40);
      const off = s.warn.gapScreenX < 40 ? '<' : s.warn.gapScreenX > W - 40 ? '>' : '';
      this.warnArrow.setVisible(true).setPosition(gx, 268).setAlpha(blink ? 1 : 0.5);
      this.gapMark.setText((off === '<' ? '< ' : '') + 'GAP' + (off === '>' ? ' >' : '') + '  v').setPosition(gx, 306).setVisible(true);
    } else {
      this.warnText.setVisible(false);
      this.warnArrow.setVisible(false);
      this.gapMark.setVisible(false);
    }
  }

  // ---- lane markers for anything still off the top of the screen -------------
  // Obstacles (cars and solids): one crisp red chevron. Road trains: a wider
  // double red chevron. Pickups: a green diamond. Colourblind mode swaps the
  // inks and adds a triangle (danger) or a plus (pickup) so hue is never the
  // only difference.
  drawTrafficWarn(s) {
    const g = this.trafficG;
    g.clear();
    const list = s.trafficWarn;
    if (!list || !list.length || s.launchActive || s.gameOver) return;
    const now = this.time.now / 1000;
    const boost = this.markerBoost();
    for (const w of list) {
      const c = clamp(w.closeness, 0, 1);
      const pulse = 0.5 + 0.5 * Math.sin(now * lerp(2.4, 7.2, c) * Math.PI * 2);
      const scale = lerp(0.95, 1.45, c) * (1 + pulse * lerp(0.04, 0.16, c)) * boost;
      const alpha = clamp(lerp(0.7, 1, c) * (0.86 + 0.14 * pulse), 0, 1);
      const x = clamp(w.x, 28, W - 28);
      const y = w.edge === 'bottom' ? H - 18 : 4;
      if (w.kind === 'train') this.trainMark(g, x, y, scale, alpha);
      else if (w.kind === 'pickup') this.pickupMark(g, x, y, scale, alpha);
      else if (w.kind === 'cop') this.copMark(g, x, y, scale, alpha, w.edge === 'bottom');
      else if (w.kind === 'boss') this.bossMark(g, x, y, scale, alpha);
      else if (w.kind === 'hazard' || w.kind === 'enemy') this.hazardMark(g, x, y, scale, alpha);
      else this.carMark(g, x, y, scale, alpha);
    }
  }

  markerBoost() {
    const canvas = this.sys?.game?.canvas;
    const disp = canvas?.clientWidth || W;
    const fit = disp / W;
    return clamp(1 / Math.max(0.28, fit), 1, 3.6);
  }

  copMark(g, x, y, s, a, fromRear) {
    const fill = isColourblind() ? CB.vermilion : 0x4fa3ff;
    if (fromRear) {
      this.paintChevron(g, x, y + 10 * s, 11 * s, -9 * s, 3.6 * s, 0x000000, a * 0.95);
      this.paintChevron(g, x, y + 10 * s, 11 * s, -9 * s, 2.4 * s, fill, a);
    } else {
      this.carMark(g, x, y, s * 1.05, a);
    }
  }

  bossMark(g, x, y, s, a) {
    const fill = isColourblind() ? CB.orange : 0xff2d6a;
    this.paintChevron(g, x, y, 14 * s, 11 * s, 4.2 * s, 0x000000, a);
    this.paintChevron(g, x, y, 14 * s, 11 * s, 2.8 * s, fill, a);
    this.warnTriangle(g, x, y + 14 * s, s * 1.15, a);
  }

  hazardMark(g, x, y, s, a) {
    const fill = isColourblind() ? CB.yellow : 0xffd23f;
    this.warnTriangle(g, x, y + 2, s * 1.35, a);
    g.fillStyle(fill, a);
    g.fillCircle(x, y + 8 * s, 2.2 * s);
  }

  carMark(g, x, y, s, a) {
    const w = 9 * s, h = 8 * s, t = 3.2 * s;
    const cb = isColourblind();
    const fill = cb ? CB.vermilion : 0xff2430;
    this.paintChevron(g, x, y, w, h, t + 2.6, 0x000000, a * 0.95);
    this.paintChevron(g, x, y, w, h, t, fill, a);
    if (cb) this.warnTriangle(g, x, y + h + 2 * s, s, a);
  }

  trainMark(g, x, y, s, a) {
    const w = 18 * s, h = 7 * s, t = 3.4 * s, gap = 6.4 * s;
    const cb = isColourblind();
    const fill = cb ? CB.vermilion : 0xff2430;
    const fill2 = cb ? CB.orange : 0xff5a4a;
    this.paintChevron(g, x, y, w, h, t + 2.8, 0x000000, a * 0.95);
    this.paintChevron(g, x, y + gap, w, h, t + 2.8, 0x000000, a * 0.95);
    this.paintChevron(g, x, y, w, h, t, fill, a);
    this.paintChevron(g, x, y + gap, w, h, t, fill2, a);
    if (cb) this.warnTriangle(g, x, y + h + gap + 2 * s, s * 1.25, a);
  }

  pickupMark(g, x, y, s, a) {
    const cb = isColourblind();
    const r = 7.2 * s;
    const cy = y + r + 1;
    const fill = cb ? CB.sky : 0x2ee86a;
    this.diamond(g, x, cy, r + 2.4, 0x000000, a * 0.95);
    this.diamond(g, x, cy, r, fill, a);
    if (cb) {
      g.fillStyle(0x102028, a);
      g.fillRect(x - 1.4 * s, cy - 4.2 * s, 2.8 * s, 8.4 * s);
      g.fillRect(x - 4.2 * s, cy - 1.4 * s, 8.4 * s, 2.8 * s);
    }
  }

  diamond(g, x, y, r, color, alpha) {
    g.fillStyle(color, alpha);
    g.fillTriangle(x, y - r, x + r, y, x, y + r);
    g.fillTriangle(x, y - r, x - r, y, x, y + r);
  }

  warnTriangle(g, x, y, s, a) {
    const w = 6.2 * s, h = 6.4 * s;
    g.fillStyle(0x000000, a * 0.95);
    g.fillTriangle(x, y - 1.2, x - w - 1.6, y + h + 2, x + w + 1.6, y + h + 2);
    g.fillStyle(CB.yellow, a);
    g.fillTriangle(x, y, x - w, y + h, x + w, y + h);
  }

  paintChevron(g, x, y, w, h, thick, color, alpha) {
    this.paintArm(g, x - w, y, x, y + h, thick, color, alpha);
    this.paintArm(g, x + w, y, x, y + h, thick, color, alpha);
  }

  paintArm(g, x0, y0, x1, y1, thick, color, alpha) {
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const ox = (-dy / len) * (thick / 2);
    const oy = (dx / len) * (thick / 2);
    g.fillStyle(color, alpha);
    g.fillTriangle(x0 - ox, y0 - oy, x0 + ox, y0 + oy, x1 + ox, y1 + oy);
    g.fillTriangle(x0 - ox, y0 - oy, x1 + ox, y1 + oy, x1 - ox, y1 - oy);
  }

  // ---- popups ---------------------------------------------------------------
  addPopup({ text, color = '#ffffff', size = 28 }) {
    const vy = this.vanScreenY ?? 446;
    let y = vy - 150;
    for (const p of this.popups) {
      if (Math.abs(p.t.y - y) < 34) y -= 36;
    }
    const t = this.add.text(W / 2, y, text, {
      fontFamily: FONT, fontSize: size + 'px', fontStyle: 'bold', color, stroke: '#000000', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(20);
    this.popups.push({ t, age: 0 });
  }

  updatePopups(dt) {
    for (const p of this.popups) {
      p.age += dt;
      p.t.y -= 38 * dt;
      p.t.setAlpha(clamp(2.2 - p.age, 0, 1));
      p.t.setScale(1 + Math.max(0, 0.35 - p.age * 1.2));
    }
    this.popups = this.popups.filter((p) => {
      if (p.age > 2.2) { p.t.destroy(); return false; }
      return true;
    });
  }

  // ---- game over ------------------------------------------------------------
  showGameOver(s) {
    const demoDone = s.endReason === 'demo' || s.demoComplete;
    const busted = s.endReason === 'busted';
    const crocs = s.endReason === 'crocs';
    if (demoDone) {
      this.goTitle.setText('DEMO COMPLETE').setColor('#ffd23f').setFontSize(64);
      this.goSub.setText('You finished the free Zone 1 demo. The full game has more Australian highways and bosses waiting.');
    } else {
      this.goTitle.setText(crocs ? 'TAKEN BY CROCS' : busted ? 'BUSTED' : 'WRECKED').setColor(crocs ? '#9ad14b' : busted ? '#4fa3ff' : '#ff4b3e');
      this.goTitle.setFontSize(crocs ? 72 : 84);
      this.goSub.setText(crocs ? 'You went into the croc-infested water. Take the bridge, or hit a ramp and jump it!' : busted ? 'The cops boxed you in - keep your speed up, drop gear or shoot your way out!' : 'Your car is totalled.');
    }
    const timeLabel = s.runTime != null ? `   ·   ${Number(s.runTime).toFixed(1)}s` : '';
    this.goStats.setText(`LAP ${s.lap || 1}   ·   ${s.distM} m${timeLabel}   ·   SCORE ${formatScore(s.score)}   ·   ${s.vehicleName || ''}${s.copKills ? `   ·   COPS DOWN ${s.copKills}` : ''}`);
    const hideBoard = !competitiveUiOn() || demoDone;
    const rec = s.record;
    if (hideBoard) {
      this.goBest.setText(demoDone ? 'ZONE 1  ·  RED CENTRE' : `BEST  ${formatScore(s.best)}`).setColor('#ffd84a');
      this.goBoardTitle.setVisible(false);
      this.goRows.forEach((row) => { row.setText('').setVisible(false); });
    } else if (rec?.isNew) {
      this.goBoardTitle.setVisible(true);
      this.goBest.setText(rec.isFirst ? 'NEW RECORD!    #1' : `NEW RECORD!    #${rec.rank}`).setColor('#ffd23f');
    } else if (rec?.rank) {
      this.goBoardTitle.setVisible(true);
      this.goBest.setText(`RANK  #${rec.rank}`).setColor('#ffffff');
    } else {
      this.goBoardTitle.setVisible(true);
      this.goBest.setText(`BEST  ${formatScore(s.best)}`).setColor('#ffd84a');
    }
    if (!hideBoard) {
      const board = rec?.board || [];
      this.goRows.forEach((row, i) => {
        const entry = board[i];
        if (!entry) { row.setText('').setVisible(false); return; }
        const mine = rec?.entryId && entry.id === rec.entryId;
        row.setText(formatRow(entry, i + 1)).setVisible(true).setColor(mine ? '#ffd23f' : '#f4f1ea');
      });
    }
    this.goRestart.setText('Press Y or tap to restart');
    this.syncGameOverLinks(true);
    if (this.submitText) {
      const msg = competitiveUiOn()
        ? (s.submitStatus || (!PAID_RUNS_ENABLED && (s.mode === 'weekly' || s.paid) ? PRACTICE_BADGE : ''))
        : '';
      this.submitText.setText(msg).setVisible(!!msg);
    }
    this.tweens.add({ targets: this.goRestart, alpha: { from: 1, to: 0.35 }, duration: 600, yoyo: true, repeat: -1 });
    this.overlay.setVisible(true);
    this.gameOverPhone?.show(s);
    this.overShownAt = this.time.now;
    if (s.askFeedback) this.openFeedback();
  }

  // ---- pause / resume -------------------------------------------------------
  createPauseUi() {
    this.swallowed = new Set();
    this.pauseBtnBounds = PAUSE_BTN;
    const text = (x, y, size, color, str, stroke = 0) => this.add.text(x, y, str, {
      fontFamily: FONT, fontSize: size + 'px', fontStyle: 'bold', color, align: 'center',
      stroke: '#000000', strokeThickness: stroke,
    }).setOrigin(0.5);

    const b = PAUSE_BTN;
    const btnG = this.add.graphics();
    btnG.fillStyle(0x000000, 0.45).fillRoundedRect(b.x + 2, b.y + 3, b.w, b.h, 8);
    btnG.fillStyle(0x140e16, 0.9).fillRoundedRect(b.x, b.y, b.w, b.h, 8);
    btnG.lineStyle(2, 0xffd84a, 1).strokeRoundedRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2, 7);
    btnG.fillStyle(0xffd84a, 1).fillRect(b.x + 12, b.y + 10, 4, 16).fillRect(b.x + 20, b.y + 10, 4, 16);
    const btnLabel = text(b.x + 66, b.y + b.h / 2 + 1, 14, '#ffe08a', 'PAUSE', 3);
    this.pauseBtn = this.add.container(0, 0, [btnG, btnLabel]).setDepth(18);

    const cardW = 640, cardH = 668;
    const cardX = (W - cardW) / 2, cardY = (H - cardH) / 2;
    const card = this.add.graphics();
    card.fillStyle(0x000000, 0.35).fillRoundedRect(cardX + 4, cardY + 8, cardW, cardH, 18);
    card.fillStyle(0x161018, 0.96).fillRoundedRect(cardX, cardY, cardW, cardH, 18);
    card.lineStyle(3, 0xffd84a, 1).strokeRoundedRect(cardX + 1.5, cardY + 1.5, cardW - 3, cardH - 3, 16);

    const title = text(W / 2, cardY + 56, 56, '#ffd23f', 'PAUSED', 8);
    this.pauseTimerText = text(W / 2, cardY + 108, 16, '#ffe08a', '', 3);
    const button = (centerX, fill, strokeCol, titleColor, keyColor, titleStr, keyStr) => {
      const w = 236, h = 88;
      const x = centerX - w / 2, y = cardY + 132;
      card.fillStyle(fill, 1).fillRoundedRect(x, y, w, h, 12);
      card.lineStyle(3, strokeCol, 1).strokeRoundedRect(x + 1.5, y + 1.5, w - 3, h - 3, 11);
      return {
        bounds: { x, y, w, h },
        labels: [
          text(centerX, y + 32, 26, titleColor, titleStr, 0),
          text(centerX, y + 62, 16, keyColor, keyStr, 0),
        ],
      };
    };
    const resume = button(W / 2 - 134, 0xffd23f, 0xfff0b8, '#2a1600', '#5c3d0a', 'RESUME', 'P  /  Esc');
    const restart = button(W / 2 + 134, 0x2c241c, 0xffd84a, '#ffffff', '#ffe08a', 'RESTART', 'Y');
    this.resumeBounds = resume.bounds;
    this.restartBounds = restart.bounds;
    this.resumeKeyText = resume.labels[1];
    this.restartKeyText = restart.labels[1];

    const ctlW = 440, ctlH = 48;
    const ctlX = (W - ctlW) / 2, ctlY = cardY + 312;
    card.fillStyle(0x2c241c, 1).fillRoundedRect(ctlX, ctlY, ctlW, ctlH, 10);
    card.lineStyle(2, 0xffd84a, 1).strokeRoundedRect(ctlX + 1, ctlY + 1, ctlW - 2, ctlH - 2, 9);
    this.controlsBounds = { x: ctlX, y: ctlY, w: ctlW, h: ctlH };
    const controlsLabel = text(W / 2, ctlY + ctlH / 2, 18, '#ffe08a', 'CONTROLS', 3);

    const qW = 440, qH = 48;
    const qX = (W - qW) / 2, qY = cardY + 372;
    card.fillStyle(0x2c241c, 1).fillRoundedRect(qX, qY, qW, qH, 10);
    card.lineStyle(2, 0xffd84a, 1).strokeRoundedRect(qX + 1, qY + 1, qW - 2, qH - 2, 9);
    this.qualityBounds = { x: qX, y: qY, w: qW, h: qH };
    this.qualityLabel = text(W / 2, qY + qH / 2, 18, '#ffe08a', 'DETAIL   HIGH', 3);

    const cbW = 440, cbH = 52;
    const cbX = (W - cbW) / 2, cbY = cardY + 248;
    card.fillStyle(0x2c241c, 1).fillRoundedRect(cbX, cbY, cbW, cbH, 10);
    card.lineStyle(2, 0xffd84a, 1).strokeRoundedRect(cbX + 1, cbY + 1, cbW - 2, cbH - 2, 9);
    this.cbBounds = { x: cbX, y: cbY, w: cbW, h: cbH };
    this.cbLabel = text(W / 2, cbY + cbH / 2, 18, '#ffe08a', 'COLOURBLIND MODE   OFF', 3);

    const radioW = 440, radioH = 40;
    const radioX = (W - radioW) / 2, radioY = cardY + 432;
    card.fillStyle(0x2c241c, 1).fillRoundedRect(radioX, radioY, radioW, radioH, 10);
    card.lineStyle(2, 0xffd84a, 1).strokeRoundedRect(radioX + 1, radioY + 1, radioW - 2, radioH - 2, 9);
    this.radioBounds = { x: radioX, y: radioY, w: radioW, h: radioH };
    this.radioLabel = text(W / 2, radioY + radioH / 2, 16, '#ffe08a', 'RADIO', 3);

    this.musicSlider = { x: radioX, y: radioY + 50, w: radioW, h: 28 };
    this.sfxSlider = { x: radioX, y: radioY + 84, w: radioW, h: 28 };
    this.musicVolLabel = text(W / 2, this.musicSlider.y + 14, 14, '#9be7ff', '', 3);
    this.sfxVolLabel = text(W / 2, this.sfxSlider.y + 14, 14, '#9be7ff', '', 3);
    this.pauseVolG = this.add.graphics();

    const potW = 440, potH = 40;
    const potX = (W - potW) / 2, potY = cardY + 556;
    this.potBounds = null;
    this.potLabel = text(W / 2, potY + potH / 2, 16, '#ffe08a', 'WEEKLY POT  &  LEADERBOARD', 3);
    this.resetAgeBounds = { x: potX, y: potY + 44, w: potW, h: 28 };
    this.resetAgeLabel = text(W / 2, potY + 58, 13, '#ffb0a8', '', 3);
    if (competitiveUiOn()) {
      card.fillStyle(0x2c241c, 1).fillRoundedRect(potX, potY, potW, potH, 10);
      card.lineStyle(2, 0xffd84a, 1).strokeRoundedRect(potX + 1, potY + 1, potW - 2, potH - 2, 9);
      this.potBounds = { x: potX, y: potY, w: potW, h: potH };
    } else {
      this.potLabel.setVisible(false);
    }

    const dim = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.5);
    this.pauseOverlay = this.add.container(0, 0, [
      dim, card, title, this.pauseTimerText, ...resume.labels, ...restart.labels, this.cbLabel, controlsLabel, this.qualityLabel, this.radioLabel, this.pauseVolG, this.musicVolLabel, this.sfxVolLabel, this.potLabel, this.resetAgeLabel,
    ]).setDepth(58).setVisible(false);
  }

  /** Show or hide the pause chrome. `s` is a hud snapshot, or { paused, gameOver }. */
  syncPauseChrome(s) {
    const paused = !!s?.paused && !s?.gameOver;
    const menu = !!this.controls?.isOpen;
    // Phaser pause chrome shrinks with the 1280x720 canvas. The DOM sheet stays readable.
    if (this.pauseOverlay) this.pauseOverlay.setVisible(false);
    if (this.pauseMenu) {
      if (paused && !menu && !layoutEditOn()) this.pauseMenu.open();
      else this.pauseMenu.close();
      if (this.pauseMenu.isOpen) this.pauseMenu.refresh(s);
    }
    if (this.banner && paused) this.banner.setVisible(false);
    if (this.pauseBtn) this.pauseBtn.setVisible(!s?.paused && !s?.gameOver && !touchOverlayVisible());
    if (this.cbLabel) this.cbLabel.setText(`COLOURBLIND MODE   ${isColourblind() ? 'ON' : 'OFF'}`);
    if (this.qualityLabel) this.qualityLabel.setText(`DETAIL   ${quality() === 'low' ? 'LOW' : 'HIGH'}`);
    if (this.radioLabel) {
      const snap = radio.snapshot();
      this.radioLabel.setText(snap.empty ? 'RADIO   EMPTY' : (snap.playing ? `RADIO   ${snap.title}` : 'RADIO   PLAY / NEXT'));
    }
    if (this.musicVolLabel) this.musicVolLabel.setText(`MUSIC (RADIO)   ${Math.round(getMusicVolume() * 100)}%`);
    if (this.sfxVolLabel) this.sfxVolLabel.setText(`SFX (ENGINE & CHASE)   ${Math.round(getSfxVolume() * 100)}%`);
    if (this.pauseVolG && this.musicSlider && this.sfxSlider) {
      const g = this.pauseVolG;
      g.clear();
      const draw = (s, v) => {
        g.fillStyle(0x2c241c, 1).fillRoundedRect(s.x, s.y, s.w, s.h, 6);
        g.lineStyle(2, 0x9be7ff, 0.9).strokeRoundedRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2, 5);
        g.fillStyle(0x39f3ff, 0.85).fillRoundedRect(s.x + 3, s.y + 4, Math.max(4, (s.w - 6) * v), s.h - 8, 4);
      };
      draw(this.musicSlider, getMusicVolume());
      draw(this.sfxSlider, getSfxVolume());
    }
    if (this.resumeKeyText) this.resumeKeyText.setText(bindingLabel('pause'));
    if (this.restartKeyText) this.restartKeyText.setText(bindingLabel('restart'));
    if (this.pauseTimerText) this.pauseTimerText.setText(this.pauseTimerLabel(s));
    if (this.resetAgeLabel) {
      const account = connectedAccount();
      this.resetAgeLabel.setText(devOn() && account ? 'DEV  ·  RESET 18+ FOR THIS ACCOUNT' : '');
    }
  }

  pauseTimerLabel(s) {
    const game = this.game_?.hudState?.() || s || {};
    const remain = Math.ceil((game.pauseRemainMs || 0) / 1000);
    const budget = Math.ceil((game.pauseBudgetMs || 0) / 1000);
    if (game.pauseGrace > 0) return `RESUMING  ${Math.ceil(game.pauseGrace)}`;
    if (game.competitivePause) return `PAUSE  ${remain}s    BUDGET  ${budget}s`;
    return `PAUSE  ${remain}s`;
  }

  /**
   * Freeze the HUD clock and tweens for the same reason as the world: the GO
   * banner and score popups must not finish (or jump) while the run is paused.
   */
  setPresentationFrozen(frozen) {
    const hold = !!frozen;
    this.time.paused = hold;
    this.tweens.prevTime = Date.now();
    if (hold) this.tweens.pauseAll();
    else this.tweens.resumeAll();
    this.syncPauseChrome({ paused: hold, gameOver: !!this.game_?.gameOver });
  }

  hits(p, rect, pad = 8) {
    if (!p || !rect) return false;
    return p.x >= rect.x - pad && p.x <= rect.x + rect.w + pad
      && p.y >= rect.y - pad && p.y <= rect.y + rect.h + pad;
  }

  swallow(pointer) {
    if (pointer) this.swallowed?.add(pointer.id);
  }

  releaseSwallowed() {
    if (!this.swallowed?.size) return;
    const pointers = this.input.manager.pointers;
    for (const id of [...this.swallowed]) {
      const p = pointers.find((q) => q && q.id === id);
      if (!p || !p.isDown) this.swallowed.delete(id);
    }
  }

  onPointerDown(pointer) {
    const game = this.game_;
    if (this.ageGate?.isOpen) {
      this.swallow(pointer);
      this.ageGate.handlePointer(pointer);
      return;
    }
    if (this.potPanel?.isOpen) {
      this.swallow(pointer);
      this.potPanel.handlePointer(pointer);
      return;
    }
    if (this.controls?.isOpen) {
      this.swallow(pointer);
      this.controls.handlePointer(pointer);
      return;
    }
    if (this.pauseMenu?.isOpen) {
      this.swallow(pointer);
      return;
    }
    const hud = this.game_?.hudState?.() || {};
    if (competitiveUiOn() && (hud.paused || hud.gameOver)) {
      const walletHit = this.walletBar?.handlePointer(pointer);
      if (walletHit === 'pot') {
        this.swallow(pointer);
        this.potPanel.open();
        return;
      }
      if (walletHit) {
        this.swallow(pointer);
        return;
      }
    }
    if (this.hits(pointer, MUTE_BTN, 8)) {
      this.swallow(pointer);
      audio.toggleMute();
      syncBossVoiceMute();
      return;
    }
    if (radio.hasTracks() && this.hits(pointer, RADIO_BTN, 8)) {
      this.swallow(pointer);
      radio.toggle();
      return;
    }
    if (this.pauseOverlay?.visible) {
      if (this.hits(pointer, this.controlsBounds, 6)) {
        this.swallow(pointer);
        this.controls.open();
        return;
      }
      if (this.hits(pointer, this.cbBounds, 6)) {
        this.swallow(pointer);
        toggleColourblind();
        if (this.cbLabel) this.cbLabel.setText(`COLOURBLIND MODE   ${isColourblind() ? 'ON' : 'OFF'}`);
        return;
      }
      if (this.hits(pointer, this.qualityBounds, 6)) {
        this.swallow(pointer);
        toggleQuality();
        if (this.qualityLabel) this.qualityLabel.setText(`DETAIL   ${quality() === 'low' ? 'LOW' : 'HIGH'}`);
        return;
      }
      if (this.hits(pointer, this.radioBounds, 6)) {
        this.swallow(pointer);
        radio.toggle();
        this.syncPauseChrome({ paused: true, gameOver: false });
        return;
      }
      if (this.hits(pointer, this.musicSlider, 8)) {
        this.swallow(pointer);
        const t = clamp((pointer.x - this.musicSlider.x) / this.musicSlider.w, 0, 1);
        setMusicVolume(t);
        radio.applyVolume();
        this.syncPauseChrome({ paused: true, gameOver: false });
        return;
      }
      if (this.hits(pointer, this.sfxSlider, 8)) {
        this.swallow(pointer);
        const t = clamp((pointer.x - this.sfxSlider.x) / this.sfxSlider.w, 0, 1);
        setSfxVolume(t);
        audio.applySfxVolume();
        this.syncPauseChrome({ paused: true, gameOver: false });
        return;
      }
      if (competitiveUiOn() && this.hits(pointer, this.potBounds, 6)) {
        this.swallow(pointer);
        this.potPanel.open();
        return;
      }
      if (devOn() && this.resetAgeLabel?.text && this.hits(pointer, this.resetAgeBounds, 6)) {
        this.swallow(pointer);
        resetAgeGate(connectedAccount());
        this.syncPauseChrome({ paused: true, gameOver: false });
        return;
      }
      if (this.hits(pointer, this.resumeBounds, 6)) {
        this.swallow(pointer);
        game?.togglePause();
        return;
      }
      if (this.hits(pointer, this.restartBounds, 6)) {
        this.swallow(pointer);
        this.restart();
        return;
      }
      return;
    }
    if (this.pauseBtn?.visible && this.hits(pointer, this.pauseBtnBounds, 12)) {
      this.swallow(pointer);
      game?.togglePause();
      return;
    }
    if (this.feedbackOpen && this.feedback?.visible) {
      if (this.hits(pointer, this.fbBounds, 4)) {
        this.swallow(pointer);
        this.onFeedbackPointer(pointer);
        return;
      }
    }
    if (this.overlay.visible && this.time.now - this.overShownAt > 600) {
      if (this.hits(pointer, this.goHowBounds, 6)) {
        this.swallow(pointer);
        openHowItWorks();
        return;
      }
      if (this.goFeedbackBounds && this.hits(pointer, this.goFeedbackBounds, 6)) {
        this.swallow(pointer);
        openExternal(liveFeedbackUrl());
        return;
      }
      this.swallow(pointer);
      this.restart();
    }
  }

  buildGameOverLinks() {
    this.goHow = this.add.text(W / 2, 528, 'How GETAWAY works', {
      fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#d5ecff',
      stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(51).setVisible(false);
    this.goHowBounds = { x: W / 2 - 120, y: 512, w: 240, h: 28 };
    this.overlay.add(this.goHow);
    const feedback = liveFeedbackUrl();
    this.goFeedbackBounds = null;
    this.goFeedback = null;
    if (feedback) {
      this.goFeedback = this.add.text(W / 2, 552, 'Feedback', {
        fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#ffe08a',
        stroke: '#000000', strokeThickness: 3,
      }).setOrigin(0.5).setDepth(51).setVisible(false);
      this.goFeedbackBounds = { x: W / 2 - 70, y: 538, w: 140, h: 28 };
      this.overlay.add(this.goFeedback);
    }
  }

  syncGameOverLinks(on) {
    if (this.goHow) this.goHow.setVisible(!!on);
    if (this.goFeedback) this.goFeedback.setVisible(!!on && !!liveFeedbackUrl());
  }

  drawMuteButton() {
    if (!this.muteG) {
      this.muteG = this.add.graphics().setDepth(62);
    }
    const g = this.muteG;
    const b = MUTE_BTN;
    const muted = audio.muted;
    g.clear();
    g.fillStyle(0x000000, 0.45).fillRoundedRect(b.x + 2, b.y + 3, b.w, b.h, 8);
    g.fillStyle(0x140e16, 0.9).fillRoundedRect(b.x, b.y, b.w, b.h, 8);
    g.lineStyle(2, muted ? 0xff6b5e : 0xffd84a, 1).strokeRoundedRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2, 7);
    const cx = b.x + b.w / 2 - 1;
    const cy = b.y + b.h / 2;
    const col = muted ? 0xff8d84 : 0xffe08a;
    g.fillStyle(col, 1);
    g.fillRect(cx - 8, cy - 3, 4, 6);
    g.fillTriangle(cx - 4, cy - 3, cx - 4, cy + 3, cx + 3, cy + 7);
    g.fillTriangle(cx - 4, cy - 3, cx + 3, cy - 7, cx + 3, cy + 7);
    if (!muted) {
      g.lineStyle(1.6, col, 0.95);
      g.beginPath();
      g.arc(cx + 4, cy, 5, -0.9, 0.9, false);
      g.strokePath();
      g.beginPath();
      g.arc(cx + 4, cy, 8, -0.75, 0.75, false);
      g.strokePath();
    } else {
      g.lineStyle(2, 0xff5a4d, 1);
      g.lineBetween(cx + 1, cy - 6, cx + 9, cy + 6);
    }
  }

  // ---- zone banner ------------------------------------------------------------
  showBanner(text) {
    const banner = this.banner;
    this.tweens.killTweensOf(banner);
    // A delayed fade tween can pin alpha at 0 for its whole delay and hide the line.
    // Show it at full strength immediately, then fade it out on a timer.
    banner.setText(text).setVisible(true).setAlpha(1).setScale(1).setDepth(28).setY(248);
    banner.setScrollFactor(0);
    if (banner.updateText) banner.updateText();
    const token = (this.bannerToken = (this.bannerToken || 0) + 1);
    this.time.delayedCall(2300, () => {
      if (token !== this.bannerToken || !banner.visible) return;
      this.tweens.add({
        targets: banner, alpha: 0, duration: 450,
        onComplete: () => { if (token === this.bannerToken) banner.setVisible(false); },
      });
    });
  }

  // ---- feedback (after game over, every 3rd run) ---------------------------
  openFeedback() {
    this.buildFeedback();
    this.feedbackStep = 1;
    this.feedbackOpen = true;
    this.feedback.setVisible(true);
    this.layoutFeedback();
  }

  hideFeedback() {
    this.feedbackOpen = false;
    if (this.feedback) this.feedback.setVisible(false);
  }

  buildFeedback() {
    if (this.feedback) return;
    const x = 860, y = 248, w = 390, h = 220;
    this.fbBounds = { x, y, w, h };
    const g = this.add.graphics();
    g.fillStyle(0x120e14, 0.97).fillRoundedRect(x, y, w, h, 14);
    g.lineStyle(3, 0xffd84a, 1).strokeRoundedRect(x + 1.5, y + 1.5, w - 3, h - 3, 12);
    const label = (lx, ly, size, color, str) => this.add.text(lx, ly, str, {
      fontFamily: FONT, fontSize: size + 'px', fontStyle: 'bold', color, align: 'center',
      stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5);
    this.fbTitle = label(x + w / 2, y + 52, 20, '#ffe08a', 'Enjoying GETAWAY?');
    this.fbTitle.setWordWrapWidth(w - 36);
    this.fbUp = label(x + 110, y + 146, 16, '#1a1208', 'THUMBS UP');
    this.fbUp.setStroke('#1a1208', 0);
    this.fbDown = label(x + 284, y + 148, 16, '#ffe08a', 'THUMBS DOWN');
    const askG = this.add.graphics();
    const paint = (gfx, bx, by, bw, bh, fill) => {
      gfx.fillStyle(fill, 1).fillRoundedRect(bx, by, bw, bh, 8);
      gfx.lineStyle(2, 0xffd84a, 1).strokeRoundedRect(bx + 1, by + 1, bw - 2, bh - 2, 7);
      return { x: bx, y: by, w: bw, h: bh };
    };
    this.fbUpBounds = paint(askG, x + 24, y + 118, 172, 56, 0xffd23f);
    this.fbDownBounds = paint(askG, x + 208, y + 118, 158, 56, 0x2c241c);
    const moreG = this.add.graphics();
    if (liveFeedbackUrl()) {
      this.fbTellBounds = paint(moreG, x + 24, y + 118, 160, 56, 0xffd23f);
      this.fbCloseBounds = paint(moreG, x + 198, y + 118, 168, 56, 0x2c241c);
      this.fbTell = label(x + 104, y + 146, 16, '#1a1208', 'TELL US');
      this.fbClose = label(x + 282, y + 146, 16, '#ffe08a', 'CLOSE');
    } else {
      this.fbTellBounds = null;
      this.fbTell = label(x + w / 2, y + 146, 16, '#1a1208', '');
      this.fbCloseBounds = paint(moreG, x + 95, y + 118, 200, 56, 0x2c241c);
      this.fbClose = label(x + w / 2, y + 146, 16, '#ffe08a', 'CLOSE');
    }
    this.fbX = label(x + w - 28, y + 26, 20, '#ffffff', 'X');
    this.fbXBounds = { x: x + w - 48, y: y + 8, w: 40, h: 36 };
    this.fbAskG = askG;
    this.fbMoreG = moreG;
    this.feedback = this.add.container(0, 0, [
      g, askG, moreG, this.fbTitle, this.fbUp, this.fbDown, this.fbTell, this.fbClose, this.fbX,
    ]).setDepth(80).setVisible(false);
  }

  layoutFeedback() {
    const ask = this.feedbackStep === 1;
    this.fbTitle.setText(ask ? 'Enjoying GETAWAY?' : 'What would make it better?');
    this.fbAskG.setVisible(ask);
    this.fbMoreG.setVisible(!ask);
    this.fbUp.setVisible(ask);
    this.fbDown.setVisible(ask);
    const showTell = !ask && !!liveFeedbackUrl();
    this.fbTell.setVisible(showTell);
    this.fbClose.setVisible(!ask);
  }

  onFeedbackPointer(pointer) {
    if (this.hits(pointer, this.fbXBounds, 4)) {
      this.hideFeedback();
      return;
    }
    if (this.feedbackStep === 1) {
      if (this.hits(pointer, this.fbUpBounds, 4) || this.hits(pointer, this.fbDownBounds, 4)) {
        this.feedbackStep = 2;
        this.layoutFeedback();
      }
      return;
    }
    if (liveFeedbackUrl() && this.hits(pointer, this.fbTellBounds, 4)) {
      openExternal(liveFeedbackUrl());
      this.hideFeedback();
      return;
    }
    if (this.hits(pointer, this.fbCloseBounds, 4)) this.hideFeedback();
  }
}

// ---- drag-launch christmas tree ------------------------------------------
UIScene.prototype.drawInventory = function (s) {
  const g = this.invG;
  g.clear();
  const inv = s.inventory || {};
  for (const it of this.invItems) {
    const tex = pickupTex(it.key === 'ammo' ? 'ammo' : it.key);
    if (it.icon.texture.key !== tex) it.icon.setTexture(tex);
    const x = it.icon.x, y = it.icon.y;
    if (it.kind === 'turbo') {
      const frac = clamp(s.turbo || 0, 0, 1);
      const ready = frac >= TURBO.minToStart;
      const active = !!s.turboActive;
      const hot = active || ready;
      g.fillStyle(0x0d0a12, 0.55); g.fillRoundedRect(x - 44, y - 32, 88, 74, 10);
      const edge = isColourblind()
        ? (active ? 0xffffff : ready ? CB.magenta : 0x6a6070)
        : (active ? 0xffffff : ready ? 0x4fc3ff : 0x6a6070);
      g.lineStyle(2, edge, hot ? 0.95 : 0.5);
      g.strokeRoundedRect(x - 44, y - 32, 88, 74, 10);
      // meter along the top of the slot: full and bright when turbo can fire
      const bx = x - 34, by = y - 28, bw = 68, bh = 5;
      g.fillStyle(0x1a2430, 1).fillRoundedRect(bx, by, bw, bh, 2);
      const meter = isColourblind()
        ? (active ? 0xffffff : ready ? CB.yellow : 0x7a4e78)
        : (active ? 0xffffff : ready ? 0x4fc3ff : 0x2b6f8c);
      if (frac > 0.01) g.fillStyle(meter, 1).fillRoundedRect(bx, by, Math.max(2, bw * frac), bh, 2);
      it.icon.setAlpha(hot ? 1 : 0.45);
      it.count.setText(String(Math.round(frac * 100))).setColor(active ? '#ffffff' : ready ? '#9be7ff' : '#9aa0a8').setAlpha(1);
      it.lab.setText(`[${hudBindingLabel('turbo')}] ${it.label}`).setAlpha(hot ? 1 : 0.55);
      continue;
    }
    const n = inv[it.key] ?? 0;
    g.fillStyle(0x0d0a12, 0.55); g.fillRoundedRect(x - 44, y - 32, 88, 74, 10);
    g.lineStyle(2, n > 0 ? 0xffd84a : 0x6a6070, n > 0 ? 0.9 : 0.5); g.strokeRoundedRect(x - 44, y - 32, 88, 74, 10);
    it.icon.setAlpha(n > 0 ? 1 : 0.45);
    it.count.setText(String(n)).setColor('#ffffff').setAlpha(n > 0 ? 1 : 0.5);
    it.lab.setText(`[${hudBindingLabel(it.key === 'ammo' ? 'gun' : it.key)}] ${it.label}`);
    it.lab.setAlpha(n > 0 ? 1 : 0.55);
  }
};

UIScene.prototype.onLaunch = function ({ stage }) {
  if (stage === 'hide') { this.treeStage = null; this.treeText.setVisible(false); return; }
  this.treeStage = stage;
  if (stage === 'go') {
    this.treeText.setText('GO!').setColor('#5cff5c').setFontSize(72).setVisible(true);
    if (this.treeHideTimer) this.treeHideTimer.remove(false);
    this.treeHideTimer = this.time.delayedCall(700, () => { this.treeText.setVisible(false); this.treeStage = null; });
  } else {
    this.treeText.setText(String(3 - stage)).setColor('#ffb02e').setFontSize(56).setVisible(true);
  }
};

UIScene.prototype.showBossIntro = function (payload) {
  const card = bannerPayload(payload, { demo: demoOn() });
  if (!card) return;
  const y = BANNER_BAND.y;
  if (!this.bossIntro) {
    const stripe = this.add.graphics();
    const face = this.add.image(92, y, card.portrait || 'port-kev').setDisplaySize(40, 40);
    const badge = this.add.text(92, y + 22, 'BOSS', {
      fontFamily: FONT, fontSize: '9px', fontStyle: 'bold', color: '#120e16',
    }).setOrigin(0.5);
    const title = this.add.text(122, y - 10, '', {
      fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#fff4c2', stroke: '#000', strokeThickness: 5,
    }).setOrigin(0, 0.5);
    const line = this.add.text(122, y + 12, '', {
      fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#ffe08a', stroke: '#000', strokeThickness: 3,
      wordWrap: { width: 980 },
    }).setOrigin(0, 0.5);
    this.bossIntro = this.add.container(0, 0, [stripe, face, badge, title, line]).setDepth(32).setVisible(false);
    this.bossIntroStripe = stripe;
    this.bossIntroFace = face;
    this.bossIntroTitle = title;
    this.bossIntroLine = line;
  }
  const g = this.bossIntroStripe;
  g.clear();
  g.fillStyle(0x120814, 0.82);
  g.fillRect(24, y - BANNER_BAND.h / 2, W - 48, BANNER_BAND.h);
  g.fillStyle(0xff2d6a, 0.95);
  g.fillTriangle(24, y - BANNER_BAND.h / 2, 160, y - BANNER_BAND.h / 2, 24, y + BANNER_BAND.h / 2);
  g.fillStyle(0xffd23f, 0.95);
  g.fillTriangle(W - 24, y + BANNER_BAND.h / 2, W - 160, y + BANNER_BAND.h / 2, W - 24, y - BANNER_BAND.h / 2);
  g.lineStyle(3, 0x39f3ff, 1);
  g.strokeRect(24, y - BANNER_BAND.h / 2, W - 48, BANNER_BAND.h);
  g.lineStyle(2, 0xff2d6a, 0.9);
  g.lineBetween(36, y + BANNER_BAND.h / 2 - 5, W - 36, y - BANNER_BAND.h / 2 + 5);
  this.bossIntroFace.setTexture(card.portrait || 'port-kev');
  this.bossIntroTitle.setText(card.name || '');
  this.bossIntroLine.setText(card.clue || '');
  this.bossClue = card.clue || '';
  this.bossIntro.setVisible(true).setAlpha(1);
  this.tweens.killTweensOf(this.bossIntro);
  this.bossIntro.setScale(1.04);
  this.tweens.add({ targets: this.bossIntro, scale: 1, duration: 180, ease: 'Back.Out' });
  if (this.bossIntroTimer) this.bossIntroTimer.remove(false);
  this.bossIntroTimer = this.time.delayedCall(card.durationMs || BANNER_MS, () => {
    if (this.bossIntro) this.bossIntro.setVisible(false);
  });
  playBossVoice(card.id);
};

UIScene.prototype.showRadioToast = function (text) {
  if (!text) return;
  if (!this.radioToast) {
    this.radioToast = this.add.text(18, 168, '', {
      fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#9be7ff',
      stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0, 0.5).setDepth(33).setVisible(false);
  }
  this.radioToast.setText(text).setVisible(true).setAlpha(1);
  if (this.radioToastTimer) this.radioToastTimer.remove(false);
  this.radioToastTimer = this.time.delayedCall(1800, () => {
    if (this.radioToast) this.radioToast.setVisible(false);
  });
};

UIScene.prototype.drawRadioButton = function () {
  if (!this.radioG) this.radioG = this.add.graphics().setDepth(62);
  const g = this.radioG;
  g.clear();
  if (!radio.hasTracks()) return;
  const b = RADIO_BTN;
  g.fillStyle(0x000000, 0.45).fillRoundedRect(b.x + 2, b.y + 3, b.w, b.h, 8);
  g.fillStyle(0x140e16, 0.9).fillRoundedRect(b.x, b.y, b.w, b.h, 8);
  g.lineStyle(2, radio.playing ? 0x39f3ff : 0xffd84a, 1).strokeRoundedRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2, 7);
  g.fillStyle(0x9be7ff, 1);
  g.fillRect(b.x + 10, b.y + 12, 8, 12);
  g.fillTriangle(b.x + 18, b.y + 10, b.x + 18, b.y + 26, b.x + 30, b.y + 18);
};

UIScene.prototype.drawBossHud = function (s) {
  if (!this.bossBarG) this.bossBarG = this.add.graphics().setDepth(11);
  if (!this.bossBarText) {
    this.bossBarText = this.add.text(W / 2, 78, '', {
      fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#ffe08a', stroke: '#000', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(12);
  }
  const g = this.bossBarG;
  g.clear();
  const b = s.boss;
  if (!b || s.gameOver) {
    this.bossBarText.setVisible(false);
    if (this.bossClueText) this.bossClueText.setVisible(false);
    if (this.bossIntro) this.bossIntro.setVisible(false);
    return;
  }
  const frac = b.maxHp > 0 ? clamp(b.hp / b.maxHp, 0, 1) : 0;
  g.fillStyle(0x000000, 0.55).fillRect(W / 2 - 180, 70, 360, 14);
  g.fillStyle(0xff4b3e, 1).fillRect(W / 2 - 178, 72, 356 * frac, 10);
  const extra = b.spins != null ? `   SPIN ${b.spins}/${b.needSpins}` : '';
  const kev = b.carriages != null
    ? (b.shootable ? '   SHOOT HIM' : `   CARRIAGES ${b.carriages}`)
    : '';
  const warn = b.telegraph ? '   WATCH IT' : '';
  this.bossBarText.setText(`${b.name}${extra}${kev}${warn}`).setVisible(true);
  if (b.hitFlash) {
    g.fillStyle(0xffffff, 0.55).fillRect(W / 2 - 180, 70, 360, 14);
  }
  if (!this.bossClueText) {
    this.bossClueText = this.add.text(W / 2, 108, '', {
      fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#ffe08a', stroke: '#000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(12);
  }
  const introOn = !!(this.bossIntro && this.bossIntro.visible);
  this.bossClueText.setText(b.clue || this.bossClue || '').setVisible(!introOn && !!(b.clue || this.bossClue));
};

UIScene.prototype.drawDevHud = function (s) {
  if (!s.dev) {
    if (this.devHud) this.devHud.setVisible(false);
    return;
  }
  if (!this.devHud) {
    this.devHud = this.add.text(12, H - 22, '', {
      fontFamily: FONT, fontSize: '12px', fontStyle: 'bold', color: '#9be7ff', stroke: '#000', strokeThickness: 3,
    }).setOrigin(0, 1).setDepth(70);
  }
  this.devHud.setText(`DEV  INELIGIBLE  zone ${s.dev.zone}  ] next  B boss`).setVisible(true);
};

UIScene.prototype.drawTree = function () {
  const g = this.treeG;
  g.clear();
  if (this.treeStage === null || this.treeStage === undefined) return;
  const x = 56, y0 = 140; // far left, under the bars: well clear of the van
  g.fillStyle(0x111111, 0.85); g.fillRoundedRect(x - 26, y0 - 20, 52, 250, 10);
  // pre-stage / stage small lights
  g.fillStyle(0xfff1a8, 0.9); g.fillCircle(x - 10, y0, 7); g.fillCircle(x + 10, y0, 7);
  for (let i = 0; i < 3; i++) {
    const lit = this.treeStage !== 'go' && this.treeStage >= i;
    g.fillStyle(lit ? 0xffb000 : 0x3a2a10, 1);
    g.fillCircle(x, y0 + 40 + i * 44, 17);
  }
  const go = this.treeStage === 'go';
  g.fillStyle(go ? 0x3cff3c : 0x103a10, 1); g.fillCircle(x, y0 + 172, 17);
};
