// ---------------------------------------------------------------------------
// ControlsMenu.js  -  Rebind every action. Shows the current keys, refuses a
// key that already belongs to another action, and can restore the defaults.
// ---------------------------------------------------------------------------
import { GAME_WIDTH as W, GAME_HEIGHT as H } from '../config.js';
import {
  ACTIONS, bindingLabel, setBinding, resetBindings, codeFromEvent,
  pushMenu, popMenu, setCapturing,
} from '../input/bindings.js';
import { cycleTouchMode, touchModeLabel } from '../input/touchOverlay.js';

const FONT = 'Arial, Helvetica, sans-serif';

export default class ControlsMenu {
  constructor(scene) {
    this.scene = scene;
    this.isOpen = false;
    this.index = 0;
    this.captureId = null;
    this.note = 'Click a row, then press a key. Esc closes.';
    this.root = null;
    this.rows = [];
  }

  open() {
    if (this.isOpen) return;
    this.isOpen = true;
    this.captureId = null;
    setCapturing(false);
    pushMenu();
    this.build();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.captureId = null;
    setCapturing(false);
    popMenu();
    if (this.root) this.root.destroy();
    this.root = null;
    this.rows = [];
  }

  build() {
    const depth = 80;
    const cardW = 700, cardH = 640;
    const cardX = (W - cardW) / 2, cardY = (H - cardH) / 2 + 8;
    const g = this.scene.add.graphics();
    g.fillStyle(0x000000, 0.62).fillRect(0, 0, W, H);
    g.fillStyle(0x120e16, 0.98).fillRoundedRect(cardX, cardY, cardW, cardH, 16);
    g.lineStyle(3, 0xffd84a, 1).strokeRoundedRect(cardX + 1.5, cardY + 1.5, cardW - 3, cardH - 3, 14);

    const text = (x, y, size, color, str, origin = 0.5) => this.scene.add.text(x, y, str, {
      fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color,
      stroke: '#000000', strokeThickness: 4,
    }).setOrigin(origin, 0.5);

    const title = text(W / 2, cardY + 36, 36, '#ffd23f', 'CONTROLS');
    const help = text(W / 2, cardY + 68, 14, '#ffe08a', 'One key each. A key already in use is refused.');
    this.noteText = text(W / 2, cardY + cardH - 92, 15, '#ffffff', this.note);

    const rowH = 34;
    const y0 = cardY + 92;
    this.rows = ACTIONS.map((a, i) => {
      const y = y0 + i * rowH;
      const label = text(cardX + 36, y + rowH / 2, 18, '#f4f1ea', a.label, 0);
      const key = text(cardX + cardW - 36, y + rowH / 2, 18, '#ffd23f', bindingLabel(a.id), 1);
      return {
        id: a.id, y, h: rowH,
        bounds: { x: cardX + 18, y, w: cardW - 36, h: rowH - 2 },
        label, key,
      };
    });

    const btn = (cx, labelStr) => {
      const w = 200, h = 44;
      const x = cx - w / 2, y = cardY + cardH - 58;
      g.fillStyle(0x2c241c, 1).fillRoundedRect(x, y, w, h, 10);
      g.lineStyle(2, 0xffd84a, 1).strokeRoundedRect(x + 1, y + 1, w - 2, h - 2, 9);
      const t = text(cx, y + h / 2, 16, '#ffe08a', labelStr);
      return { bounds: { x, y, w, h }, t };
    };
    this.resetBtn = btn(W / 2 - 230, 'RESET DEFAULTS');
    this.touchBtn = btn(W / 2, touchModeLabel());
    this.backBtn = btn(W / 2 + 230, 'BACK');

    this.highlight = this.scene.add.graphics();
    this.root = this.scene.add.container(0, 0, [
      g, this.highlight, title, help, this.noteText,
      ...this.rows.flatMap((r) => [r.label, r.key]),
      this.resetBtn.t, this.touchBtn.t, this.backBtn.t,
    ]).setDepth(depth).setScrollFactor(0);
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
      const waiting = this.captureId === r.id;
      r.key.setText(waiting ? 'PRESS A KEY' : bindingLabel(r.id));
      r.key.setColor(waiting ? '#ffffff' : on ? '#ffd23f' : '#e7d7a4');
      r.label.setColor(on ? '#ffffff' : '#f4f1ea');
    });
    this.noteText.setText(this.note);
    this.touchBtn?.t?.setText(touchModeLabel());
  }

  beginCapture(i = this.index) {
    this.index = i;
    this.captureId = ACTIONS[i].id;
    setCapturing(true);
    this.note = `Press a key for ${ACTIONS[i].label}. Esc cancels.`;
    this.refresh();
  }

  /** @returns {boolean} true if the menu ate the key */
  handleKey(e) {
    if (!this.isOpen) return false;
    e?.preventDefault?.();
    const code = codeFromEvent(e);
    if (this.captureId) {
      if (!code || code === 'ESC') {
        this.captureId = null;
        setCapturing(false);
        this.note = code === 'ESC' ? 'Cancelled.' : 'That key cannot be bound.';
        this.refresh();
        return true;
      }
      const res = setBinding(this.captureId, code);
      this.captureId = null;
      setCapturing(false);
      this.note = res.ok ? 'Saved on this device.' : `Already used by ${res.other}.`;
      this.refresh();
      return true;
    }
    if (code === 'ESC') { this.close(); return true; }
    if (code === 'UP') { this.index = (this.index + ACTIONS.length - 1) % ACTIONS.length; this.refresh(); return true; }
    if (code === 'DOWN') { this.index = (this.index + 1) % ACTIONS.length; this.refresh(); return true; }
    if (code === 'ENTER' || code === 'SPACE') { this.beginCapture(); return true; }
    return true;
  }

  /** @returns {boolean} true if the menu ate the click */
  handlePointer(p) {
    if (!this.isOpen || !p) return false;
    const hit = (r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    if (hit(this.backBtn.bounds)) { this.close(); return true; }
    if (hit(this.resetBtn.bounds)) {
      resetBindings();
      this.captureId = null;
      setCapturing(false);
      this.note = 'Defaults restored.';
      this.refresh();
      return true;
    }
    if (hit(this.touchBtn.bounds)) {
      cycleTouchMode();
      this.note = 'Touch overlay setting saved.';
      this.refresh();
      return true;
    }
    for (let i = 0; i < this.rows.length; i++) {
      if (hit(this.rows[i].bounds)) { this.beginCapture(i); return true; }
    }
    return true;
  }
}
