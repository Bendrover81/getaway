// ---------------------------------------------------------------------------
// WalletBar.js  -  Compact WebAuth chip for the title screen and pause menu.
// Connect / restore / disconnect never blocks free play.
// ---------------------------------------------------------------------------
import { PRACTICE_BADGE, PAID_RUNS_ENABLED } from '../chain/config.js';
import {
  connectWallet, disconnectWallet, cancelWalletConnect, restoreWalletSession, walletSnapshot, onWalletChange,
} from '../chain/webauth.js';

const FONT = 'Arial, Helvetica, sans-serif';

export default class WalletBar {
  constructor(scene, opts = {}) {
    this.scene = scene;
    this.x = opts.x ?? 16;
    this.y = opts.y ?? 14;
    this.depth = opts.depth ?? 46;
    this.fixed = opts.fixed !== false;
    this.nodes = [];
    this.connectBounds = null;
    this.disconnectBounds = null;
    this.potBounds = null;
    this.off = onWalletChange(() => this.refresh());
    this.build();
    restoreWalletSession().then(() => this.refresh());
  }

  destroy() {
    if (this.off) this.off();
    this.off = null;
    for (const n of this.nodes) n.destroy();
    this.nodes = [];
  }

  add(obj) {
    if (this.fixed) obj.setScrollFactor(0);
    obj.setDepth(this.depth);
    this.nodes.push(obj);
    return obj;
  }

  build() {
    this.g = this.add(this.scene.add.graphics());
    this.label = this.add(this.scene.add.text(this.x + 12, this.y + 16, '', {
      fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#ffe08a',
      stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0, 0.5));
    this.action = this.add(this.scene.add.text(this.x + 12, this.y + 38, '', {
      fontFamily: FONT, fontSize: '12px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0, 0.5));
    this.badge = this.add(this.scene.add.text(this.x, this.y + 62, PAID_RUNS_ENABLED ? '' : PRACTICE_BADGE, {
      fontFamily: FONT, fontSize: '11px', fontStyle: 'bold', color: '#ffd0a8',
      stroke: '#000000', strokeThickness: 3, wordWrap: { width: 390 },
    }).setOrigin(0, 0));
    this.refresh();
  }

  refresh() {
    if (!this.g) return;
    const snap = walletSnapshot();
    const connected = snap.connected;
    const w = 292, h = 52;
    this.g.clear();
    this.g.fillStyle(0x000000, 0.45).fillRoundedRect(this.x + 2, this.y + 3, w, h, 8);
    this.g.fillStyle(0x140e16, 0.9).fillRoundedRect(this.x, this.y, w, h, 8);
    this.g.lineStyle(2, 0xffd84a, 1).strokeRoundedRect(this.x + 1, this.y + 1, w - 2, h - 2, 7);

    if (snap.status === 'connecting') {
      this.label.setText('WEBAUTH  ·  CONNECTING');
      this.action.setText('Please wait');
    } else if (connected) {
      this.label.setText(`@${snap.account}`);
      this.action.setText('DISCONNECT');
    } else {
      this.label.setText('XPR  WEBAUTH');
      this.action.setText(snap.error ? snap.error : 'CONNECT WEBAUTH');
    }
    if (snap.status === 'connecting') {
      this.action.setText('CANCEL');
    }

    this.connectBounds = { x: this.x, y: this.y, w, h };
    this.disconnectBounds = connected ? this.connectBounds : null;
    this.potBounds = { x: this.x + w + 10, y: this.y, w: 88, h };
    this.g.fillStyle(0x000000, 0.45).fillRoundedRect(this.potBounds.x + 2, this.potBounds.y + 3, this.potBounds.w, h, 8);
    this.g.fillStyle(0x140e16, 0.9).fillRoundedRect(this.potBounds.x, this.potBounds.y, this.potBounds.w, h, 8);
    this.g.lineStyle(2, 0xffd84a, 1).strokeRoundedRect(this.potBounds.x + 1, this.potBounds.y + 1, this.potBounds.w - 2, h - 2, 7);
    if (!this.potLabel) {
      this.potLabel = this.add(this.scene.add.text(this.potBounds.x + this.potBounds.w / 2, this.y + 26, 'POT', {
        fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#ffd23f',
        stroke: '#000000', strokeThickness: 3,
      }).setOrigin(0.5));
    } else {
      this.potLabel.setPosition(this.potBounds.x + this.potBounds.w / 2, this.y + 26);
    }
    if (!PAID_RUNS_ENABLED) this.badge.setText(PRACTICE_BADGE);
  }

  hits(p, r) {
    if (!p || !r) return false;
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  handlePointer(p) {
    if (this.hits(p, this.potBounds)) return 'pot';
    if (this.hits(p, this.connectBounds)) {
      const snap = walletSnapshot();
      if (snap.status === 'connecting') {
        cancelWalletConnect();
        return 'wallet';
      }
      if (snap.connected) disconnectWallet();
      else connectWallet();
      return 'wallet';
    }
    return null;
  }
}
