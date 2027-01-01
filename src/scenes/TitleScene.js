// ---------------------------------------------------------------------------
// TitleScene.js  -  Title, vehicle select, colourblind toggle, high scores.
// Space / Enter / Up or the PLAY prompt starts the run. Clicks on the ride
// cards, arrows, or the colourblind toggle never start the game.
// ---------------------------------------------------------------------------
import Phaser from 'phaser';
import { GAME_WIDTH as W, GAME_HEIGHT as H, CAR } from '../config.js';
import Road from '../world/Road.js';
import Scenery from '../world/Scenery.js';
import { createPlate } from '../art/plate.js';
import { audio } from '../systems/Audio.js';
import { VEHICLES } from '../vehicles.js';
import {
  loadVehicleId, saveVehicleId, isColourblind, toggleColourblind,
  quality, toggleQuality, loadBoard,
} from '../systems/settings.js';
import ControlsMenu from '../ui/ControlsMenu.js';
import TitleChrome from '../ui/TitleChrome.js';
import TitlePhone from '../ui/TitlePhone.js';
import { controlsHint, matchesAction, resetMenuStack } from '../input/bindings.js';
import { currentPad } from '../input/runtime.js';
import { refreshTouchOverlay, layoutEditOn, setLayoutEdit } from '../ui/TouchOverlay.js';
import { currentWeekly } from '../sim/weekly.js';
import { randomSeed } from '../sim/rng.js';
import WalletBar from '../ui/WalletBar.js';
import PotPanel from '../ui/PotPanel.js';
import AgeGate from '../ui/AgeGate.js';
import { PAID_RUNS_ENABLED, PRACTICE_BADGE } from '../chain/config.js';
import { canEnterPaidMode, hasAgeAcceptance } from '../chain/gate.js';
import { connectedAccount } from '../chain/webauth.js';
import { payPaidEntry } from '../chain/submit.js';
import { demoOn, competitiveUiOn, openHowItWorks, openExternal } from '../demo.js';
import { liveFeedbackUrl } from '../launch.js';

export default class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    this.d = 0;
    this.started = false;
    this.starting = false;
    this.vehicles = VEHICLES;
    this.index = Math.max(0, this.vehicles.findIndex((v) => v.id === loadVehicleId()));
    this.vehicleId = this.vehicles[this.index].id;
    this.mode = 'practice';
    this.demo = demoOn();
    this.cameras.main.setBackgroundColor(0x3d7a37);

    this.road = new Road(this);
    this.scenery = new Scenery(this);
    audio.attach(this);

    const fixed = (o) => o.setScrollFactor(0);
    fixed(this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.45)).setDepth(40);

    const title = fixed(this.add.text(W / 2, 78, 'GETAWAY', {
      fontFamily: 'Arial Black, Arial, Helvetica, sans-serif', fontSize: '96px', fontStyle: 'bold',
      color: '#ffd23f', stroke: '#7a1d00', strokeThickness: 12,
    })).setOrigin(0.5).setDepth(41);
    title.setShadow(0, 8, '#000000', 12, true, true);

    fixed(createPlate(this, W / 2, 168, 0.82)).setDepth(41);

    this.buildSelector(fixed);
    if (competitiveUiOn()) this.buildScores(fixed);
    this.buildColourblind(fixed);
    this.buildQuality(fixed);
    this.buildMode(fixed);
    this.controls = new ControlsMenu(this);
    this.titleChrome = new TitleChrome(this);
    this.titlePhone = new TitlePhone(this);
    this.events.once('shutdown', () => {
      this.titleChrome?.hide();
      this.titlePhone?.destroy();
    });
    if (competitiveUiOn()) {
      this.walletBar = new WalletBar(this, { x: 16, y: 14, depth: 46 });
      this.potPanel = new PotPanel(this);
      this.ageGate = new AgeGate(this);
      this.walletNote = fixed(this.add.text(16, 108, '', {
        fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '12px', fontStyle: 'bold', color: '#ffb0a8',
        stroke: '#000000', strokeThickness: 3, wordWrap: { width: 300 },
      })).setOrigin(0, 0).setDepth(44);
    }
    if (this.demo) {
      this.demoBadge = fixed(this.add.text(W / 2, 208, 'FREE DEMO  ·  ZONE 1', {
        fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '16px', fontStyle: 'bold', color: '#9be7ff',
        stroke: '#000000', strokeThickness: 4,
      })).setOrigin(0.5).setDepth(44);
    }
    this.buildLaunchLinks(fixed);

    this.controlsHint = fixed(this.add.text(W / 2, H - 118, controlsHint(), {
      fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '14px', fontStyle: 'bold', color: '#ffe08a',
      stroke: '#000000', strokeThickness: 4, align: 'center', wordWrap: { width: 1180 },
    })).setOrigin(0.5).setDepth(41);

    this.prompt = fixed(this.add.text(W / 2, H - 96, 'SPACE  ·  ENTER  ·  UP  ·  PLAY', {
      fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '24px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#000000', strokeThickness: 5,
    })).setOrigin(0.5).setDepth(41);
    this.tweens.add({ targets: this.prompt, alpha: { from: 1, to: 0.3 }, duration: 650, yoyo: true, repeat: -1 });
    this.playBounds = { x: W / 2 - 280, y: H - 108, w: 560, h: 36 };

    this.copyright = fixed(this.add.text(W / 2, H - 22, '© 2026 Bendrover. All rights reserved.', {
      fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '13px', color: '#f3e6c8',
      stroke: '#000000', strokeThickness: 3,
    })).setOrigin(0.5).setDepth(41);

    this.padWas = { start: false, confirm: false };
    this.time.delayedCall(250, () => {
      this.input.keyboard.on('keydown', (e) => this.onKey(e));
      this.input.on('pointerdown', (p) => this.onPointer(p));
    });

    this.refreshVehicle();
    this.refreshCb();
    this.refreshQuality();
  }

  buildSelector(fixed) {
    const y = 248;
    const cardW = 132, cardH = 108, gap = 14;
    const rowW = this.vehicles.length * cardW + (this.vehicles.length - 1) * gap;
    const x0 = W / 2 - rowW / 2;
    this.cards = [];
    this.vehicles.forEach((v, i) => {
      const x = x0 + i * (cardW + gap);
      const g = fixed(this.add.graphics()).setDepth(42);
      const sprite = fixed(this.add.image(x + cardW / 2, y + 40, v.tex)).setDepth(43).setScale(CAR.textureScale * 0.72);
      const label = fixed(this.add.text(x + cardW / 2, y + cardH - 16, v.short, {
        fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '13px', fontStyle: 'bold', color: '#fff8e8',
        stroke: '#000000', strokeThickness: 3,
      })).setOrigin(0.5).setDepth(44);
      this.cards.push({ i, v, x, y, w: cardW, h: cardH, g, sprite, label, bounds: { x, y, w: cardW, h: cardH } });
    });

    const prevX = x0 - 54;
    const nextX = x0 + rowW + 10;
    this.hitPrev = { x: prevX, y: y + 28, w: 40, h: 52 };
    this.hitNext = { x: nextX, y: y + 28, w: 40, h: 52 };
    this.prevBtn = fixed(this.add.text(prevX + 20, y + 54, '◀', {
      fontFamily: 'Arial Black, Arial, sans-serif', fontSize: '36px', color: '#ffd23f', stroke: '#000', strokeThickness: 4,
    })).setOrigin(0.5).setDepth(44);
    this.nextBtn = fixed(this.add.text(nextX + 20, y + 54, '▶', {
      fontFamily: 'Arial Black, Arial, sans-serif', fontSize: '36px', color: '#ffd23f', stroke: '#000', strokeThickness: 4,
    })).setOrigin(0.5).setDepth(44);

    this.rideName = fixed(this.add.text(W / 2, y + cardH + 22, '', {
      fontFamily: 'Arial Black, Arial, sans-serif', fontSize: '26px', color: '#ffffff', stroke: '#000', strokeThickness: 5,
    })).setOrigin(0.5).setDepth(44);
    this.rideTag = fixed(this.add.text(W / 2, y + cardH + 48, '', {
      fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '16px', fontStyle: 'bold', color: '#ffe08a', stroke: '#000', strokeThickness: 3,
    })).setOrigin(0.5).setDepth(44);
    this.rideDetail = fixed(this.add.text(W / 2, y + cardH + 70, '', {
      fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '14px', color: '#d5ecff', stroke: '#000', strokeThickness: 3,
    })).setOrigin(0.5).setDepth(44);

    // World-space cruiser (not screen-fixed) so it rides the scrolling road.
    this.preview = this.add.image(0, 0, 'veh-van').setDepth(20).setScale(CAR.textureScale * 2.1);
  }

  buildScores(fixed) {
    const board = loadBoard();
    const x = 1004;
    this.scoreTitle = fixed(this.add.text(x, 188, 'HIGH SCORES', {
      fontFamily: 'Arial Black, Arial, sans-serif', fontSize: '16px', color: '#ffd23f', stroke: '#000', strokeThickness: 4,
    })).setOrigin(0, 0).setDepth(44);
    this.scoreLines = [];
    for (let i = 0; i < 8; i++) {
      const entry = board[i];
      const line = fixed(this.add.text(x, 214 + i * 20, entry ? this.shortRow(entry, i + 1) : `${i + 1}   —`, {
        fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '12px', fontStyle: 'bold', color: '#f7f1e4',
        stroke: '#000', strokeThickness: 3,
      })).setOrigin(0, 0).setDepth(44);
      this.scoreLines.push(line);
    }
    this.scoreBounds = { x: x - 8, y: 180, w: 300, h: 200 };
  }

  shortRow(entry, rank) {
    const known = this.vehicles.find((v) => v.id === entry.vehicleId);
    const name = known?.short || entry.vehicleName || 'Van';
    const dist = entry.distanceM == null ? '—' : `${entry.distanceM}m`;
    return `${rank}  ${entry.score.toLocaleString('en-US')}  ${dist}  ${name}`;
  }

  buildColourblind(fixed) {
    this.hitCb = { x: W / 2 - 330, y: 448, w: 200, h: 36 };
    this.hitControls = { x: W / 2 - 100, y: 448, w: 200, h: 36 };
    this.cbText = fixed(this.add.text(W / 2 - 230, 466, '', {
      fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '16px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#000', strokeThickness: 4,
    })).setOrigin(0.5).setDepth(44);
    this.controlsBtn = fixed(this.add.text(W / 2, 466, 'CONTROLS', {
      fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '16px', fontStyle: 'bold', color: '#ffd23f',
      stroke: '#000', strokeThickness: 4,
    })).setOrigin(0.5).setDepth(44);
  }

  refreshVehicle() {
    const v = this.vehicles[this.index];
    this.vehicleId = v.id;
    saveVehicleId(v.id);
    this.rideName.setText(v.name);
    this.rideTag.setText(v.tag);
    this.rideDetail.setText(v.detail);
    this.cards.forEach((card) => {
      const on = card.i === this.index;
      const g = card.g;
      g.clear();
      g.fillStyle(on ? 0x3a2412 : 0x140e16, on ? 0.92 : 0.72);
      g.fillRoundedRect(card.x, card.y, card.w, card.h, 10);
      g.lineStyle(on ? 4 : 2, on ? 0xffd23f : 0x6a5438, 1);
      g.strokeRoundedRect(card.x + 1, card.y + 1, card.w - 2, card.h - 2, 9);
      card.sprite.setAlpha(on ? 1 : 0.55);
      card.label.setColor(on ? '#ffd23f' : '#e6dcc8');
    });
  }

  refreshCb() {
    const on = isColourblind();
    this.cbText.setText(on ? 'COLOURBLIND  ON' : 'COLOURBLIND  OFF');
    this.cbText.setColor(on ? '#56B4E9' : '#ffffff');
  }

  buildQuality(fixed) {
    this.hitQuality = { x: W / 2 + 130, y: 448, w: 200, h: 36 };
    this.qualityText = fixed(this.add.text(W / 2 + 230, 466, '', {
      fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '16px', fontStyle: 'bold', color: '#ffe08a',
      stroke: '#000', strokeThickness: 4,
    })).setOrigin(0.5).setDepth(44);
  }

  refreshQuality() {
    if (!this.qualityText) return;
    this.qualityText.setText(quality() === 'low' ? 'DETAIL  LOW' : 'DETAIL  HIGH');
  }

  buildMode(fixed) {
    // One row so PRACTICE / WEEKLY SEED / PAID POT never stack into each other
    // on a 1400x900 desktop window or the fitted 1280x720 canvas.
    const modeY = 528;
    this.hitPractice = { x: W / 2 - 300, y: modeY - 18, w: 180, h: 36 };
    this.hitWeekly = { x: W / 2 - 90, y: modeY - 18, w: 180, h: 36 };
    this.hitPaid = { x: W / 2 + 120, y: modeY - 18, w: 180, h: 36 };
    this.practiceText = fixed(this.add.text(W / 2 - 210, modeY, this.demo ? 'FREE DEMO' : 'PRACTICE', {
      fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '18px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#000000', strokeThickness: 4,
    })).setOrigin(0.5).setDepth(44);
    this.weeklyText = fixed(this.add.text(W / 2, modeY, 'WEEKLY SEED', {
      fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '18px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#000000', strokeThickness: 4,
    })).setOrigin(0.5).setDepth(44).setVisible(!this.demo);
    this.paidText = fixed(this.add.text(W / 2 + 210, modeY, 'PAID POT', {
      fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '18px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#000000', strokeThickness: 4,
    })).setOrigin(0.5).setDepth(44).setVisible(!this.demo);
    if (this.demo) {
      this.practiceText.setX(W / 2);
      this.hitPractice = { x: W / 2 - 105, y: modeY - 18, w: 210, h: 36 };
      this.hitWeekly = null;
      this.hitPaid = null;
    }
    this.modeHint = fixed(this.add.text(W / 2, 556, '', {
      fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '13px', fontStyle: 'bold', color: '#ffe08a',
      stroke: '#000000', strokeThickness: 3,
    })).setOrigin(0.5).setDepth(44);
    this.refreshMode();
  }

  refreshMode() {
    const weekly = this.mode === 'weekly';
    const paid = this.mode === 'paid';
    this.practiceText?.setColor(!weekly && !paid ? '#ffd23f' : '#ffffff');
    this.weeklyText?.setColor(weekly ? '#ffd23f' : '#ffffff');
    this.paidText?.setColor(paid ? '#ffd23f' : '#ffffff');
    if (!this.modeHint) return;
    if (paid) {
      const w = currentWeekly();
      const live = PAID_RUNS_ENABLED ? 'PAID COMPETITIVE' : 'PAID POT DRY-RUN';
      this.modeHint.setText(`${live}  ·  WEEK ${w.weekId}  ·  SEED ${w.seed}`);
    } else if (weekly) {
      const w = currentWeekly();
      this.modeHint.setText(`COMPETITIVE  ·  WEEK ${w.weekId}  ·  SEED ${w.seed}`);
    } else if (this.demo) {
      this.modeHint.setText('FREE DEMO  ·  ZONE 1 ONLY');
    } else {
      this.modeHint.setText('PRACTICE  ·  RANDOM SEED EACH RUN');
    }
  }

  setMode(mode) {
    if (this.started) return;
    if (this.demo) {
      this.mode = 'practice';
      this.refreshMode();
      return;
    }
    if (mode === 'paid') {
      this.mode = 'paid';
      this.refreshMode();
      this.ensurePaidReady(false);
      return;
    }
    this.mode = mode === 'weekly' ? 'weekly' : 'practice';
    this.refreshMode();
  }

  async ensurePaidReady(startAfter) {
    const account = connectedAccount();
    if (!account) {
      if (this.walletNote) this.walletNote.setText('Connect WebAuth to use paid competitive mode. Practice stays open.');
      return false;
    }
    const who = connectedAccount();
    const gate = canEnterPaidMode({ account: who, paidMode: true });
    if (!gate.ok && gate.reason === 'age_gate') {
      this.ageGate.open(who, (accepted) => {
        if (!accepted) {
          this.mode = 'practice';
          this.refreshMode();
          if (this.walletNote) this.walletNote.setText('');
          return;
        }
        if (this.walletNote) this.walletNote.setText('18+ confirmed for this account.');
        if (startAfter) this.start();
      });
      return false;
    }
    if (!canEnterPaidMode({ account: who, paidMode: true }).ok) return false;
    if (this.walletNote) this.walletNote.setText('');
    return true;
  }

  shift(dir) {
    if (this.started) return;
    const n = this.vehicles.length;
    this.index = (this.index + dir + n) % n;
    this.refreshVehicle();
  }

  select(i) {
    if (this.started) return;
    this.index = i;
    this.refreshVehicle();
  }

  toggleCb() {
    if (this.started) return;
    toggleColourblind();
    this.refreshCb();
  }

  hits(p, r) {
    if (!p || !r) return false;
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  pollPadTitle() {
    if (this.started || this.controls?.isOpen || this.titleChrome?.settingsOpen || this.ageGate?.isOpen || this.potPanel?.isOpen) {
      this.padWas = { start: !!currentPad().pause, confirm: !!(currentPad().buttons && currentPad().buttons[0]) };
      return;
    }
    const pad = currentPad();
    const start = !!pad.pause;
    const confirm = !!(pad.buttons && pad.buttons[0]);
    if ((start && !this.padWas.start) || (confirm && !this.padWas.confirm)) this.start();
    this.padWas = { start, confirm };
  }

  onKey(e) {
    if (this.started) return;
    if (this.ageGate?.isOpen) { this.ageGate.handleKey(e); return; }
    if (this.potPanel?.isOpen) { this.potPanel.handleKey(e); return; }
    if (this.controls?.isOpen) { this.controls.handleKey(e); return; }
    if (this.titleChrome?.settingsOpen) {
      if (String(e.key || '').toLowerCase() === 'escape') this.titleChrome.closeSettings();
      return;
    }
    if (matchesAction('mute', e) || matchesAction('radio', e)) return;
    const k = String(e.key || '').toLowerCase();
    if (k === 'arrowleft' || k === 'left') { this.shift(-1); return; }
    if (k === 'arrowright' || k === 'right') { this.shift(1); return; }
    if (k === 'c') { this.toggleCb(); return; }
    if (k === 'q') { toggleQuality(); this.refreshQuality(); return; }
    if (k === 'm') {
      if (this.demo) return;
      const next = this.mode === 'practice' ? 'weekly' : this.mode === 'weekly' ? 'paid' : 'practice';
      this.setMode(next);
      return;
    }
    if (k === ' ' || k === 'enter' || k === 'arrowup' || k === 'up') this.start();
  }

  onPointer(p) {
    if (this.started) return;
    if (this.ageGate?.isOpen) { this.ageGate.handlePointer(p); return; }
    if (this.potPanel?.isOpen) { this.potPanel.handlePointer(p); return; }
    const walletHit = this.walletBar?.handlePointer(p);
    if (walletHit === 'pot') { this.potPanel.open(); return; }
    if (walletHit) return;
    if (this.controls?.isOpen) { this.controls.handlePointer(p); return; }
    if (this.titleChrome?.settingsOpen) return;
    if (this.hits(p, this.hitControls)) { this.controls.open(); this.setScoresVisible(false); return; }
    if (this.hits(p, this.hitPrev)) { this.shift(-1); return; }
    if (this.hits(p, this.hitNext)) { this.shift(1); return; }
    for (const card of this.cards) {
      if (this.hits(p, card.bounds)) { this.select(card.i); return; }
    }
    if (this.hits(p, this.hitCb)) { this.toggleCb(); return; }
    if (this.hits(p, this.hitQuality)) { toggleQuality(); this.refreshQuality(); return; }
    if (this.hits(p, this.hitPractice)) { this.setMode('practice'); return; }
    if (this.hits(p, this.hitWeekly)) { this.setMode('weekly'); return; }
    if (this.hits(p, this.hitPaid)) { this.setMode('paid'); return; }
    if (this.hits(p, this.hitHow)) { openHowItWorks(); return; }
    if (this.hits(p, this.hitFeedback)) { openExternal(liveFeedbackUrl()); return; }
    if (this.hits(p, this.scoreBounds)) return;
    this.start();
  }

  async start() {
    if (this.started || this.starting) return;
    if (this.ageGate?.isOpen || this.potPanel?.isOpen) return;
    try {
      this.controls?.close();
      this.titleChrome?.closeSettings();
      if (layoutEditOn()) setLayoutEdit(false);
    } catch (e) {
      resetMenuStack();
    }
    this.starting = true;
    if (this.demo) this.mode = 'practice';
    if (this.mode === 'paid') {
      const ready = await this.ensurePaidReady(true);
      if (!ready) { this.starting = false; return; }
      if (!hasAgeAcceptance(connectedAccount())) { this.starting = false; return; }
      const weekly = currentWeekly();
      const paid = await payPaidEntry(weekly.weekId);
      if (!paid.ok) {
        if (this.walletNote) this.walletNote.setText(paid.error || 'Paid entry did not go through.');
        this.starting = false;
        return;
      }
    }
    this.started = true;
    saveVehicleId(this.vehicleId);
    const competitive = this.mode === 'weekly' || this.mode === 'paid';
    const weekly = competitive ? currentWeekly() : null;
    try {
      this.scene.start('Game', {
        vehicleId: this.vehicleId,
        mode: competitive ? 'weekly' : 'practice',
        paid: this.mode === 'paid',
        seed: weekly ? weekly.seed : randomSeed(),
        weekId: weekly ? weekly.weekId : null,
      });
    } catch (e) {
      this.started = false;
      this.starting = false;
    }
  }

  setScoresVisible(on) {
    if (!competitiveUiOn()) on = false;
    if (this.scoreTitle) this.scoreTitle.setVisible(on);
    for (const line of this.scoreLines || []) line.setVisible(on);
  }

  buildLaunchLinks(fixed) {
    this.howText = fixed(this.add.text(24, H - 48, 'How GETAWAY works', {
      fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '14px', fontStyle: 'bold', color: '#d5ecff',
      stroke: '#000000', strokeThickness: 3,
    })).setOrigin(0, 0.5).setDepth(44);
    this.hitHow = { x: 16, y: H - 62, w: 190, h: 28 };
    const feedback = liveFeedbackUrl();
    this.hitFeedback = null;
    this.feedbackText = null;
    if (feedback) {
      this.feedbackText = fixed(this.add.text(W - 24, H - 48, 'Feedback', {
        fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '14px', fontStyle: 'bold', color: '#ffe08a',
        stroke: '#000000', strokeThickness: 3,
      })).setOrigin(1, 0.5).setDepth(44);
      this.hitFeedback = { x: W - 130, y: H - 62, w: 114, h: 28 };
    }
  }

  update(time, delta) {
    const dt = Math.min(delta, 50) / 1000;
    try { audio.tick(dt); } catch (e) { /* title must keep drawing after a sound error */ }
    if (this.controlsHint) this.controlsHint.setText(controlsHint());
    this.setScoresVisible(!this.controls?.isOpen);
    if (this.controls?.isOpen) this.controls.tick();
    if (this.titleChrome && (this.controls?.isOpen || this.titleChrome.settingsOpen)) {
      this.titleChrome.chrome?.classList.remove('on');
    } else {
      this.titleChrome?.show();
    }
    this.titlePhone?.sync();
    refreshTouchOverlay({ active: layoutEditOn() });
    this.pollPadTitle();
    this.d += 520 * dt;
    const cy = -this.d;
    this.cameras.main.setScroll(-W / 2, cy - H / 2);
    const view = { cx: 0, cy, halfW: W / 2 + 40, halfH: H / 2 + 40 };
    this.road.draw(view, 0.8);
    this.scenery.update(view);

    const v = this.vehicles[this.index];
    const t = time / 1000;
    this.preview.setTexture(v.tex).setVisible(true);
    this.preview.setPosition(Math.sin(t * 0.9) * 36, cy + 168);
    this.preview.setAngle(Math.cos(t * 0.9) * 4);
  }
}
