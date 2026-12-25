// ---------------------------------------------------------------------------
// PotPanel.js  -  Weekly pot and leaderboard preview. Live chain rows are
// shown only when the RPC returns them. Otherwise the panel stays labelled
// as a preview and does not invent balances or ranked accounts.
// ---------------------------------------------------------------------------
import { GAME_WIDTH as W, GAME_HEIGHT as H } from '../config.js';
import { loadPotPreview, formatPotLine } from '../chain/tables.js';
import { previewCopy, boardLines } from '../chain/preview.js';
import { currentWeekly } from '../sim/weekly.js';
import { resetAgeGate, hasAgeAcceptance } from '../chain/gate.js';
import { connectedAccount } from '../chain/webauth.js';
import { devOn } from '../dev.js';
import { openHowItWorks } from '../demo.js';

const FONT = 'Arial, Helvetica, sans-serif';

export default class PotPanel {
  constructor(scene) {
    this.scene = scene;
    this.isOpen = false;
    this.root = null;
    this.preview = null;
  }

  async open() {
    if (this.isOpen) return;
    this.isOpen = true;
    this.build('Loading pot preview…');
    this.preview = await loadPotPreview();
    if (this.isOpen) this.build();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    if (this.root) this.root.destroy();
    this.root = null;
  }

  build(loadingText) {
    if (this.root) this.root.destroy();
    const depth = 88;
    const week = currentWeekly();
    const copy = previewCopy(week.weekId);
    const cardW = 820, cardH = 560;
    const cardX = (W - cardW) / 2, cardY = (H - cardH) / 2;
    const g = this.scene.add.graphics().setScrollFactor(0).setDepth(depth);
    g.fillStyle(0x000000, 0.7).fillRect(0, 0, W, H);
    g.fillStyle(0x120e16, 0.98).fillRoundedRect(cardX, cardY, cardW, cardH, 16);
    g.lineStyle(3, 0xffd84a, 1).strokeRoundedRect(cardX + 1.5, cardY + 1.5, cardW - 3, cardH - 3, 14);

    const text = (x, y, size, color, str, origin = 0.5) => this.scene.add.text(x, y, str, {
      fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color,
      stroke: '#000000', strokeThickness: 4, align: origin === 0 ? 'left' : 'center',
      wordWrap: { width: cardW - 72 },
    }).setOrigin(origin, 0.5).setScrollFactor(0).setDepth(depth + 1);

    const kids = [g];
    kids.push(text(W / 2, cardY + 36, 28, '#ffd23f', copy.title));
    kids.push(text(W / 2, cardY + 72, 14, '#ffe08a', copy.badge));
    kids.push(text(W / 2, cardY + 100, 14, '#d5ecff', copy.split));
    kids.push(text(W / 2, cardY + 124, 13, '#f4f1ea', copy.ranks));

    const preview = this.preview;
    const potLine = loadingText || formatPotLine(preview);
    kids.push(text(W / 2, cardY + 160, 16, '#ffffff', potLine));
    const note = preview?.preview || !preview?.live
      ? copy.previewNote
      : (preview.note || '');
    kids.push(text(W / 2, cardY + 188, 13, '#ffd0a8', loadingText ? '' : note));

    const lines = loadingText ? ['Reading configured pot account…'] : boardLines(preview);
    lines.slice(0, 10).forEach((line, i) => {
      kids.push(text(cardX + 48, cardY + 224 + i * 24, 15, '#f7f1e4', line, 0));
    });

    this.howBounds = { x: cardX + 48, y: cardY + cardH - 108, w: 240, h: 28 };
    kids.push(text(cardX + 48, this.howBounds.y + 14, 14, '#d5ecff', 'How GETAWAY works', 0));

    this.closeBounds = { x: W / 2 - 110, y: cardY + cardH - 64, w: 220, h: 42 };
    g.fillStyle(0x2c241c, 1).fillRoundedRect(this.closeBounds.x, this.closeBounds.y, this.closeBounds.w, this.closeBounds.h, 10);
    g.lineStyle(2, 0xffd84a, 1).strokeRoundedRect(this.closeBounds.x + 1, this.closeBounds.y + 1, this.closeBounds.w - 2, this.closeBounds.h - 2, 9);
    kids.push(text(W / 2, this.closeBounds.y + 21, 16, '#ffe08a', 'CLOSE'));

    const account = connectedAccount();
    this.resetBounds = null;
    if (devOn() && account) {
      this.resetBounds = { x: cardX + 24, y: cardY + cardH - 64, w: 200, h: 42 };
      g.fillStyle(0x2c241c, 1).fillRoundedRect(this.resetBounds.x, this.resetBounds.y, this.resetBounds.w, this.resetBounds.h, 10);
      kids.push(text(this.resetBounds.x + 100, this.resetBounds.y + 21, 13, '#ffb0a8', hasAgeAcceptance(account) ? 'RESET 18+' : '18+ NOT SET'));
    }

    this.root = this.scene.add.container(0, 0, kids).setDepth(depth);
  }

  hits(p, r) {
    if (!p || !r) return false;
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  handlePointer(p) {
    if (!this.isOpen) return false;
    if (this.resetBounds && this.hits(p, this.resetBounds)) {
      resetAgeGate(connectedAccount());
      this.build();
      return true;
    }
    if (this.hits(p, this.howBounds)) {
      openHowItWorks();
      return true;
    }
    if (this.hits(p, this.closeBounds)) {
      this.close();
      return true;
    }
    return true;
  }

  handleKey(e) {
    if (!this.isOpen) return false;
    const k = String(e.key || '').toLowerCase();
    if (k === 'escape' || k === 'enter' || k === ' ') this.close();
    return true;
  }
}
