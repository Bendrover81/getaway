// ---------------------------------------------------------------------------
// AgeGate.js  -  18+ confirmation before the first paid competitive run.
// Free practice play never opens this modal.
// ---------------------------------------------------------------------------
import { GAME_WIDTH as W, GAME_HEIGHT as H } from '../config.js';
import { AGE_GATE_COPY, acceptAgeGate, hasAgeAcceptance } from '../chain/gate.js';

const FONT = 'Arial, Helvetica, sans-serif';

export default class AgeGate {
  constructor(scene) {
    this.scene = scene;
    this.isOpen = false;
    this.ticked = false;
    this.account = '';
    this.root = null;
    this.onDone = null;
  }

  open(account, onDone) {
    if (this.isOpen) return;
    this.account = String(account || '');
    this.ticked = hasAgeAcceptance(this.account);
    this.onDone = onDone;
    this.isOpen = true;
    this.build();
  }

  close(accepted) {
    if (!this.isOpen) return;
    this.isOpen = false;
    if (this.root) this.root.destroy();
    this.root = null;
    const cb = this.onDone;
    this.onDone = null;
    if (cb) cb(!!accepted);
  }

  build() {
    const depth = 90;
    const cardW = 760, cardH = 420;
    const cardX = (W - cardW) / 2, cardY = (H - cardH) / 2;
    const g = this.scene.add.graphics().setScrollFactor(0).setDepth(depth);
    g.fillStyle(0x000000, 0.7).fillRect(0, 0, W, H);
    g.fillStyle(0x120e16, 0.98).fillRoundedRect(cardX, cardY, cardW, cardH, 16);
    g.lineStyle(3, 0xffd84a, 1).strokeRoundedRect(cardX + 1.5, cardY + 1.5, cardW - 3, cardH - 3, 14);

    const text = (x, y, size, color, str, origin = 0.5) => this.scene.add.text(x, y, str, {
      fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color,
      stroke: '#000000', strokeThickness: 4, align: 'center', wordWrap: { width: cardW - 64 },
    }).setOrigin(origin, 0.5).setScrollFactor(0).setDepth(depth + 1);

    const title = text(W / 2, cardY + 42, 32, '#ffd23f', AGE_GATE_COPY.title);
    const body = text(W / 2, cardY + 118, 16, '#f4f1ea', AGE_GATE_COPY.body);
    body.setFontStyle('normal');

    this.boxBounds = { x: cardX + 48, y: cardY + 188, w: 36, h: 36 };
    this.tickG = this.scene.add.graphics().setScrollFactor(0).setDepth(depth + 1);
    this.drawTick();
    const tick = text(cardX + 100, cardY + 206, 15, '#ffe08a', AGE_GATE_COPY.tick, 0);
    tick.setOrigin(0, 0.5);
    tick.setWordWrapWidth(cardW - 160);

    this.okBounds = { x: W / 2 - 230, y: cardY + cardH - 78, w: 210, h: 48 };
    this.cancelBounds = { x: W / 2 + 20, y: cardY + cardH - 78, w: 210, h: 48 };
    g.fillStyle(0xffd23f, 1).fillRoundedRect(this.okBounds.x, this.okBounds.y, this.okBounds.w, this.okBounds.h, 10);
    g.fillStyle(0x2c241c, 1).fillRoundedRect(this.cancelBounds.x, this.cancelBounds.y, this.cancelBounds.w, this.cancelBounds.h, 10);
    g.lineStyle(2, 0xffd84a, 1).strokeRoundedRect(this.cancelBounds.x + 1, this.cancelBounds.y + 1, this.cancelBounds.w - 2, this.cancelBounds.h - 2, 9);
    const ok = text(this.okBounds.x + this.okBounds.w / 2, this.okBounds.y + 24, 16, '#2a1600', 'CONFIRM 18+');
    const cancel = text(this.cancelBounds.x + this.cancelBounds.w / 2, this.cancelBounds.y + 24, 15, '#ffe08a', AGE_GATE_COPY.cancel);
    ok.setStroke('#ffd23f', 0);
    cancel.setStroke('#000000', 3);
    ok.setWordWrapWidth(this.okBounds.w - 16);
    cancel.setWordWrapWidth(this.cancelBounds.w - 16);

    this.note = text(W / 2, cardY + cardH - 108, 13, '#ffb0a8', '');

    this.root = this.scene.add.container(0, 0, [g, title, body, this.tickG, tick, ok, cancel, this.note]).setDepth(depth);
  }

  drawTick() {
    const g = this.tickG;
    const b = this.boxBounds;
    g.clear();
    g.fillStyle(0x2c241c, 1).fillRoundedRect(b.x, b.y, b.w, b.h, 6);
    g.lineStyle(2, 0xffd84a, 1).strokeRoundedRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2, 5);
    if (this.ticked) {
      g.lineStyle(4, 0x7cf29a, 1);
      g.lineBetween(b.x + 8, b.y + 18, b.x + 15, b.y + 26);
      g.lineBetween(b.x + 15, b.y + 26, b.x + 28, b.y + 10);
    }
  }

  hits(p, r) {
    if (!p || !r) return false;
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  handlePointer(p) {
    if (!this.isOpen) return false;
    if (this.hits(p, this.boxBounds) || (p.x >= this.boxBounds.x && p.x <= this.boxBounds.x + 620 && Math.abs(p.y - (this.boxBounds.y + 18)) < 28)) {
      this.ticked = !this.ticked;
      this.drawTick();
      if (this.note) this.note.setText('');
      return true;
    }
    if (this.hits(p, this.okBounds)) {
      if (!this.ticked) {
        if (this.note) this.note.setText('Tick the box to confirm you are 18 or older.');
        return true;
      }
      acceptAgeGate(this.account);
      this.close(true);
      return true;
    }
    if (this.hits(p, this.cancelBounds)) {
      this.close(false);
      return true;
    }
    return true;
  }

  handleKey(e) {
    if (!this.isOpen) return false;
    const k = String(e.key || '').toLowerCase();
    if (k === 'escape') { this.close(false); return true; }
    if (k === ' ' || k === 'enter') {
      if (!this.ticked) {
        if (this.note) this.note.setText('Tick the box to confirm you are 18 or older.');
        return true;
      }
      acceptAgeGate(this.account);
      this.close(true);
      return true;
    }
    return true;
  }
}
