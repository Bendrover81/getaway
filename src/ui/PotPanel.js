// ---------------------------------------------------------------------------
// PotPanel.js  -  Weekly pot and leaderboard preview. Live chain rows are
// shown only when the RPC returns them. DOM sheet stays readable on phones.
// ---------------------------------------------------------------------------
import { loadPotPreview, formatPotLine } from '../chain/tables.js';
import { previewCopy, boardLines } from '../chain/preview.js';
import { currentWeekly } from '../sim/weekly.js';
import { resetAgeGate, hasAgeAcceptance } from '../chain/gate.js';
import { connectedAccount } from '../chain/webauth.js';
import { devOn } from '../dev.js';
import { openHowItWorks } from '../demo.js';
import './phoneScreens.css';

let potRoot = null;
let potOwner = null;

export default class PotPanel {
  constructor(scene) {
    this.scene = scene;
    this.isOpen = false;
    this.root = null;
    this.preview = null;
    this.ensureRoot();
  }

  ensureRoot() {
    if (typeof document === 'undefined') return;
    if (!potRoot) {
      const el = document.createElement('div');
      el.id = 'pot-panel';
      el.className = 'phone-sheet';
      el.innerHTML = `
        <div class="ps-card" role="dialog" aria-label="Weekly pot and leaderboard">
          <div class="ps-head"><h2></h2></div>
          <div class="ps-body"></div>
          <div class="ps-foot">
            <button type="button" data-act="how">How GETAWAY works</button>
            <button type="button" class="primary" data-act="close">CLOSE</button>
            <button type="button" data-act="reset" hidden>RESET 18+</button>
          </div>
        </div>`;
      el.addEventListener('pointerdown', (e) => e.stopPropagation());
      el.addEventListener('click', (e) => potOwner?.onClick(e));
      document.body.appendChild(el);
      potRoot = el;
    }
    this.root = potRoot;
  }

  async open() {
    if (this.isOpen) return;
    this.isOpen = true;
    potOwner = this;
    this.build('Loading pot preview…');
    if (this.root) this.root.classList.add('on');
    this.preview = await loadPotPreview();
    if (this.isOpen) this.build();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    if (this.root) this.root.classList.remove('on');
    if (potOwner === this) potOwner = null;
  }

  build(loadingText) {
    if (!this.root) return;
    const week = currentWeekly();
    const copy = previewCopy(week.weekId);
    this.root.querySelector('h2').textContent = copy.title;
    const preview = this.preview;
    const potLine = loadingText || formatPotLine(preview);
    const note = preview?.preview || !preview?.live ? copy.previewNote : (preview.note || '');
    const lines = loadingText ? ['Reading configured pot account…'] : boardLines(preview);
    this.root.querySelector('.ps-body').innerHTML = `
      <p class="ps-muted">${copy.badge}</p>
      <p>${copy.split}</p>
      <p>${copy.ranks}</p>
      <p>${potLine}</p>
      <p class="ps-muted">${loadingText ? '' : note}</p>
      <div class="ps-scores">${lines.map((line) => `<div>${line}</div>`).join('')}</div>
    `;
    const reset = this.root.querySelector('[data-act="reset"]');
    const account = connectedAccount();
    if (reset) {
      const show = devOn() && account;
      reset.hidden = !show;
      reset.textContent = show && hasAgeAcceptance(account) ? 'RESET 18+' : '18+ NOT SET';
    }
  }

  onClick(e) {
    const t = e.target.closest?.('button');
    if (!t) return;
    if (t.dataset.act === 'close') this.close();
    if (t.dataset.act === 'how') openHowItWorks();
    if (t.dataset.act === 'reset') {
      resetAgeGate(connectedAccount());
      this.build();
    }
  }

  handlePointer() {
    return this.isOpen;
  }

  handleKey(e) {
    if (!this.isOpen) return false;
    const k = String(e.key || '').toLowerCase();
    if (k === 'escape' || k === 'enter' || k === ' ') this.close();
    return true;
  }
}
