// Phone game-over / demo-complete sheet. Desktop keeps the Phaser overlay.
import { formatScore, formatRow } from '../systems/settings.js';
import { competitiveUiOn, openHowItWorks, openExternal } from '../demo.js';
import { liveFeedbackUrl } from '../launch.js';
import { phoneUiOn } from './phone.js';
import './phoneScreens.css';

let overRoot = null;
let overOwner = null;

export default class GameOverPhone {
  constructor(ui) {
    this.ui = ui;
    this.isOpen = false;
    this.ensureRoot();
  }

  ensureRoot() {
    if (typeof document === 'undefined') return;
    if (!overRoot) {
      const el = document.createElement('div');
      el.id = 'game-over-phone';
      el.className = 'phone-sheet';
      el.innerHTML = `
        <div class="ps-card" role="dialog" aria-label="Run over">
          <div class="ps-head"><h2></h2></div>
          <div class="ps-body"></div>
          <div class="ps-foot">
            <button type="button" class="primary" data-act="restart">RESTART</button>
            <button type="button" data-act="how">How GETAWAY works</button>
            <button type="button" data-act="feedback" hidden>Feedback</button>
          </div>
        </div>`;
      el.addEventListener('pointerdown', (e) => e.stopPropagation());
      el.addEventListener('click', (e) => overOwner?.onClick(e));
      document.body.appendChild(el);
      overRoot = el;
    }
    this.root = overRoot;
  }

  show(s) {
    if (!phoneUiOn()) { this.hide(); return; }
    overOwner = this;
    this.isOpen = true;
    const demoDone = s.endReason === 'demo' || s.demoComplete;
    const title = demoDone ? 'DEMO COMPLETE'
      : s.endReason === 'crocs' ? 'TAKEN BY CROCS'
        : s.endReason === 'busted' ? 'BUSTED' : 'WRECKED';
    this.root.querySelector('h2').textContent = title;
    const rec = s.record;
    const rows = (!competitiveUiOn() || demoDone) ? '' : (rec?.board || []).slice(0, 8).map((entry, i) => (
      `<div>${formatRow(entry, i + 1)}</div>`
    )).join('');
    this.root.querySelector('.ps-body').innerHTML = `
      <p>${demoDone ? 'You finished the free Zone 1 demo. The full game has more Australian highways and bosses waiting.' : `SCORE ${formatScore(s.score)}`}</p>
      <p>LAP ${s.lap || 1}  ·  ${s.distM} m  ·  BEST ${formatScore(s.best)}</p>
      ${rows ? `<div class="ps-scores"><strong>HIGH SCORES</strong>${rows}</div>` : ''}
      ${s.submitStatus ? `<p class="ps-muted">${s.submitStatus}</p>` : ''}
    `;
    const fb = this.root.querySelector('[data-act="feedback"]');
    if (fb) fb.hidden = !liveFeedbackUrl();
    this.root.classList.add('on');
  }

  hide() {
    this.isOpen = false;
    if (this.root) this.root.classList.remove('on');
    if (overOwner === this) overOwner = null;
  }

  onClick(e) {
    const act = e.target.closest?.('button')?.dataset?.act;
    if (act === 'restart') this.ui.restart();
    if (act === 'how') openHowItWorks();
    if (act === 'feedback') openExternal(liveFeedbackUrl());
  }
}
