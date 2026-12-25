// ---------------------------------------------------------------------------
// ControlsMenu.js  -  Rebind every action for keyboard and controller.
// A used key or button swaps with the previous owner. Touch controls can be
// toggled and the on-screen layout can be edited from here.
// ---------------------------------------------------------------------------
import { GAME_WIDTH as W, GAME_HEIGHT as H } from '../config.js';
import {
  ACTIONS, keyBindingLabel, padBindingLabel, setBinding, setPadBinding, resetBindings,
  codeFromEvent, pushMenu, popMenu, setCapturing,
} from '../input/bindings.js';
import { currentPad } from '../input/runtime.js';
import {
  loadTouchPreference, saveTouchPreference, touchControlsEnabled,
} from '../input/touchLayout.js';
import { setLayoutEdit, refreshTouchOverlay } from './TouchOverlay.js';
import { getMusicVolume, getSfxVolume, setMusicVolume, setSfxVolume } from '../systems/volumes.js';
import { radio } from '../systems/Radio.js';
import { audio } from '../systems/Audio.js';

const FONT = 'Arial, Helvetica, sans-serif';

export default class ControlsMenu {
  constructor(scene) {
    this.scene = scene;
    this.isOpen = false;
    this.index = 0;
    this.captureId = null;
    this.captureKind = null;
    this.note = 'Click a key or button, then press a key or controller button. Esc cancels.';
    this.root = null;
    this.rows = [];
    this.padHeldAtOpen = [];
  }

  open() {
    if (this.isOpen) return;
    this.isOpen = true;
    this.captureId = null;
    this.captureKind = null;
    setCapturing(false);
    pushMenu();
    this.padHeldAtOpen = (currentPad().buttons || []).slice();
    this.build();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.captureId = null;
    this.captureKind = null;
    setCapturing(false);
    popMenu();
    if (this.root) this.root.destroy();
    this.root = null;
    this.rows = [];
  }

  build() {
    const depth = 80;
    const cardW = 860, cardH = 708;
    const cardX = (W - cardW) / 2, cardY = (H - cardH) / 2 + 4;
    const g = this.scene.add.graphics();
    g.fillStyle(0x000000, 0.62).fillRect(0, 0, W, H);
    g.fillStyle(0x120e16, 0.98).fillRoundedRect(cardX, cardY, cardW, cardH, 16);
    g.lineStyle(3, 0xffd84a, 1).strokeRoundedRect(cardX + 1.5, cardY + 1.5, cardW - 3, cardH - 3, 14);

    const text = (x, y, size, color, str, origin = 0.5) => this.scene.add.text(x, y, str, {
      fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color,
      stroke: '#000000', strokeThickness: 4,
    }).setOrigin(origin, 0.5);

    const title = text(W / 2, cardY + 28, 32, '#ffd23f', 'CONTROLS');
    const help = text(W / 2, cardY + 56, 13, '#ffe08a', 'Click KEY or PAD. A used binding swaps. Esc cancels capture.');
    this.noteText = text(W / 2, cardY + cardH - 86, 14, '#ffffff', this.note);

    const headKey = text(cardX + 430, cardY + 80, 12, '#9be7ff', 'KEY');
    const headPad = text(cardX + 640, cardY + 80, 12, '#9be7ff', 'PAD');

    const rowH = 28;
    const y0 = cardY + 88;
    this.rows = ACTIONS.map((a, i) => {
      const y = y0 + i * rowH;
      const label = text(cardX + 28, y + rowH / 2, 16, '#f4f1ea', a.label, 0);
      const key = text(cardX + 500, y + rowH / 2, 16, '#ffd23f', keyBindingLabel(a.id), 1);
      const pad = text(cardX + 700, y + rowH / 2, 16, '#9be7ff', padBindingLabel(a.id), 1);
      return {
        id: a.id, y, h: rowH,
        bounds: { x: cardX + 16, y, w: cardW - 32, h: rowH - 2 },
        keyBounds: { x: cardX + 300, y, w: 210, h: rowH - 2 },
        padBounds: { x: cardX + 520, y, w: 200, h: rowH - 2 },
        label, key, pad,
      };
    });

    const extraY = y0 + ACTIONS.length * rowH + 8;
    this.touchBounds = { x: cardX + 36, y: extraY, w: 250, h: 34 };
    this.layoutBounds = { x: cardX + 300, y: extraY, w: 280, h: 34 };
    g.fillStyle(0x2c241c, 1).fillRoundedRect(this.touchBounds.x, this.touchBounds.y, this.touchBounds.w, this.touchBounds.h, 8);
    g.lineStyle(2, 0xffd84a, 1).strokeRoundedRect(this.touchBounds.x + 1, this.touchBounds.y + 1, this.touchBounds.w - 2, this.touchBounds.h - 2, 7);
    g.fillStyle(0x2c241c, 1).fillRoundedRect(this.layoutBounds.x, this.layoutBounds.y, this.layoutBounds.w, this.layoutBounds.h, 8);
    g.lineStyle(2, 0x9be7ff, 1).strokeRoundedRect(this.layoutBounds.x + 1, this.layoutBounds.y + 1, this.layoutBounds.w - 2, this.layoutBounds.h - 2, 7);
    this.touchText = text(this.touchBounds.x + this.touchBounds.w / 2, this.touchBounds.y + 17, 14, '#ffe08a', '');
    this.layoutText = text(this.layoutBounds.x + this.layoutBounds.w / 2, this.layoutBounds.y + 17, 14, '#9be7ff', 'MOVE TOUCH BUTTONS');

    this.musicSlider = { x: cardX + 36, y: extraY + 42, w: 370, h: 26 };
    this.sfxSlider = { x: cardX + 430, y: extraY + 42, w: 370, h: 26 };
    this.musicVolText = text(this.musicSlider.x + this.musicSlider.w / 2, this.musicSlider.y + 13, 13, '#9be7ff', '');
    this.sfxVolText = text(this.sfxSlider.x + this.sfxSlider.w / 2, this.sfxSlider.y + 13, 13, '#9be7ff', '');

    const btn = (cx, labelStr) => {
      const w = 220, h = 40;
      const x = cx - w / 2, y = cardY + cardH - 52;
      g.fillStyle(0x2c241c, 1).fillRoundedRect(x, y, w, h, 10);
      g.lineStyle(2, 0xffd84a, 1).strokeRoundedRect(x + 1, y + 1, w - 2, h - 2, 9);
      const t = text(cx, y + h / 2, 15, '#ffe08a', labelStr);
      return { bounds: { x, y, w, h }, t };
    };
    this.resetBtn = btn(W / 2 - 130, 'RESET DEFAULTS');
    this.backBtn = btn(W / 2 + 130, 'BACK');

    this.volG = this.scene.add.graphics();
    this.highlight = this.scene.add.graphics();
    this.root = this.scene.add.container(0, 0, [
      g, this.volG, this.highlight, title, help, this.noteText, headKey, headPad,
      ...this.rows.flatMap((r) => [r.label, r.key, r.pad]),
      this.touchText, this.layoutText, this.musicVolText, this.sfxVolText,
      this.resetBtn.t, this.backBtn.t,
    ]).setDepth(depth).setScrollFactor(0);
    this.refresh();
  }

  touchLabel() {
    const pref = loadTouchPreference();
    if (pref === 'on') return 'TOUCH CONTROLS  ON';
    if (pref === 'off') return 'TOUCH CONTROLS  OFF';
    return touchControlsEnabled() ? 'TOUCH CONTROLS  AUTO ON' : 'TOUCH CONTROLS  AUTO OFF';
  }

  cycleTouch() {
    const pref = loadTouchPreference();
    const next = pref === 'auto' ? 'on' : pref === 'on' ? 'off' : 'auto';
    saveTouchPreference(next);
    refreshTouchOverlay({ active: this.scene.scene.key === 'UI' || this.scene.scene.key === 'Game' });
    this.note = next === 'auto' ? 'Touch controls follow the device.' : `Touch controls ${next}.`;
    this.refresh();
  }

  refresh() {
    if (!this.root) return;
    const g = this.highlight;
    g.clear();
    this.rows.forEach((r, i) => {
      const on = i === this.index;
      if (on) {
        g.fillStyle(0xffd84a, 0.16).fillRoundedRect(r.bounds.x, r.bounds.y, r.bounds.w, r.bounds.h, 8);
      }
      const waitKey = this.captureId === r.id && this.captureKind === 'key';
      const waitPad = this.captureId === r.id && this.captureKind === 'pad';
      r.key.setText(waitKey ? 'PRESS KEY / PAD' : keyBindingLabel(r.id));
      r.pad.setText(waitPad ? 'PRESS KEY / PAD' : padBindingLabel(r.id));
      r.key.setColor(waitKey ? '#ffffff' : on ? '#ffd23f' : '#e7d7a4');
      r.pad.setColor(waitPad ? '#ffffff' : '#9be7ff');
      r.label.setColor(on ? '#ffffff' : '#f4f1ea');
    });
    if (this.touchText) this.touchText.setText(this.touchLabel());
    if (this.musicVolText) this.musicVolText.setText(`MUSIC (RADIO)  ${Math.round(getMusicVolume() * 100)}%`);
    if (this.sfxVolText) this.sfxVolText.setText(`SFX (ENGINE & CHASE)  ${Math.round(getSfxVolume() * 100)}%`);
    if (this.volG && this.musicSlider && this.sfxSlider) {
      const vg = this.volG;
      vg.clear();
      const draw = (s, v) => {
        vg.fillStyle(0x2c241c, 1).fillRoundedRect(s.x, s.y, s.w, s.h, 6);
        vg.lineStyle(2, 0x9be7ff, 0.9).strokeRoundedRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2, 5);
        vg.fillStyle(0x39f3ff, 0.8).fillRoundedRect(s.x + 3, s.y + 4, Math.max(4, (s.w - 6) * v), s.h - 8, 4);
      };
      draw(this.musicSlider, getMusicVolume());
      draw(this.sfxSlider, getSfxVolume());
    }
    this.noteText.setText(this.note);
  }

  beginCapture(i = this.index, kind = 'key') {
    this.index = i;
    this.captureId = ACTIONS[i].id;
    this.captureKind = kind;
    setCapturing(true);
    this.padHeldAtOpen = (currentPad().buttons || []).slice();
    this.note = 'Press any key or controller button... (Esc to cancel)';
    this.refresh();
  }

  finishCapture() {
    this.captureId = null;
    this.captureKind = null;
    setCapturing(false);
  }

  applyKey(code) {
    const res = setBinding(this.captureId, code);
    const swapped = res.swapped ? ` Swapped with ${ACTIONS.find((a) => a.id === res.swapped)?.label}.` : '';
    this.finishCapture();
    this.note = res.ok ? `Saved on this device.${swapped}` : 'That key cannot be bound.';
    this.refresh();
  }

  applyPad(btn) {
    const res = setPadBinding(this.captureId, btn);
    const swapped = res.swapped ? ` Swapped with ${ACTIONS.find((a) => a.id === res.swapped)?.label}.` : '';
    this.finishCapture();
    this.note = res.ok ? `Saved on this device.${swapped}` : 'That button cannot be bound.';
    this.refresh();
  }

  tick() {
    if (!this.isOpen || !this.captureId) return;
    const pad = currentPad();
    const buttons = pad.buttons || [];
    for (let i = 0; i < buttons.length; i++) {
      if (buttons[i] && !this.padHeldAtOpen[i]) {
        this.applyPad(i);
        this.padHeldAtOpen = buttons.slice();
        return;
      }
    }
    this.padHeldAtOpen = buttons.slice();
  }

  /** @returns {boolean} true if the menu ate the key */
  handleKey(e) {
    if (!this.isOpen) return false;
    e?.preventDefault?.();
    const code = codeFromEvent(e);
    if (this.captureId) {
      if (!code || code === 'ESC') {
        this.finishCapture();
        this.note = code === 'ESC' ? 'Cancelled.' : 'That key cannot be bound.';
        this.refresh();
        return true;
      }
      this.applyKey(code);
      return true;
    }
    if (code === 'ESC') { this.close(); return true; }
    if (code === 'UP') { this.index = (this.index + ACTIONS.length - 1) % ACTIONS.length; this.refresh(); return true; }
    if (code === 'DOWN') { this.index = (this.index + 1) % ACTIONS.length; this.refresh(); return true; }
    if (code === 'LEFT') { this.beginCapture(this.index, 'key'); return true; }
    if (code === 'RIGHT') { this.beginCapture(this.index, 'pad'); return true; }
    if (code === 'ENTER' || code === 'SPACE') { this.beginCapture(this.index, 'key'); return true; }
    return true;
  }

  /** @returns {boolean} true if the menu ate the click */
  handlePointer(p) {
    if (!this.isOpen || !p) return false;
    const hit = (r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    if (hit(this.backBtn.bounds)) { this.close(); return true; }
    if (hit(this.resetBtn.bounds)) {
      resetBindings();
      this.finishCapture();
      this.note = 'Defaults restored.';
      this.refresh();
      return true;
    }
    if (hit(this.touchBounds)) { this.cycleTouch(); return true; }
    if (hit(this.musicSlider)) {
      const t = Math.max(0, Math.min(1, (p.x - this.musicSlider.x) / this.musicSlider.w));
      setMusicVolume(t);
      radio.applyVolume();
      this.note = `Music (Radio) ${Math.round(t * 100)}%.`;
      this.refresh();
      return true;
    }
    if (hit(this.sfxSlider)) {
      const t = Math.max(0, Math.min(1, (p.x - this.sfxSlider.x) / this.sfxSlider.w));
      setSfxVolume(t);
      audio.applySfxVolume();
      this.note = `SFX (Engine & Chase) ${Math.round(t * 100)}%.`;
      this.refresh();
      return true;
    }
    if (hit(this.layoutBounds)) {
      this.close();
      saveTouchPreference('on');
      setLayoutEdit(true);
      return true;
    }
    for (let i = 0; i < this.rows.length; i++) {
      if (hit(this.rows[i].padBounds)) { this.beginCapture(i, 'pad'); return true; }
      if (hit(this.rows[i].keyBounds) || hit(this.rows[i].bounds)) { this.beginCapture(i, 'key'); return true; }
    }
    return true;
  }
}
