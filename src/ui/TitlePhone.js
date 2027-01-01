// Phone title sheet. The Phaser title shrinks with the 1280x720 canvas;
// this overlay stays readable in portrait and landscape.
import { VEHICLES } from '../vehicles.js';
import { loadBoard } from '../systems/settings.js';
import { demoOn, competitiveUiOn, openHowItWorks } from '../demo.js';
import { phoneUiOn, watchPhoneUi } from './phone.js';
import { layoutEditOn } from './TouchOverlay.js';
import { connectedAccount, connectWallet, disconnectWallet } from '../chain/webauth.js';
import './phoneScreens.css';

let titleRoot = null;
let titleOwner = null;

export default class TitlePhone {
  constructor(scene) {
    this.scene = scene;
    this.lastSig = '';
    this.ensureRoot();
    this.off = watchPhoneUi(() => this.sync());
    this.show();
  }

  ensureRoot() {
    if (typeof document === 'undefined') return;
    if (!titleRoot) {
      const el = document.createElement('div');
      el.id = 'title-phone';
      el.innerHTML = `<div class="tp-panel"></div>`;
      el.addEventListener('pointerdown', (e) => e.stopPropagation());
      el.addEventListener('click', (e) => titleOwner?.onClick(e));
      document.body.appendChild(el);
      titleRoot = el;
    }
    this.root = titleRoot;
    this.panel = titleRoot.querySelector('.tp-panel');
  }

  show() {
    titleOwner = this;
    this.sync();
  }

  hide() {
    if (this.root) this.root.classList.remove('on');
    if (titleOwner === this) titleOwner = null;
  }

  destroy() {
    this.hide();
    if (this.off) this.off();
    this.off = null;
  }

  sync() {
    if (!this.root) return;
    const blocked = !!(this.scene?.controls?.isOpen || this.scene?.titleChrome?.settingsOpen || layoutEditOn());
    const on = phoneUiOn() && !this.scene?.started && !blocked;
    this.root.classList.toggle('on', on);
    if (on) this.render();
  }

  render() {
    if (!this.panel) return;
    const scene = this.scene;
    const demo = demoOn() || scene?.demo;
    const sig = [
      scene?.index, scene?.mode, scene?.vehicleId, demo ? 1 : 0,
      connectedAccount() || '', scene?.walletNote?.text || '',
      competitiveUiOn() ? JSON.stringify(loadBoard().slice(0, 5)) : '',
    ].join('|');
    if (sig === this.lastSig && this.panel.childNodes.length) return;
    this.lastSig = sig;
    const rides = VEHICLES.map((v, i) => (
      `<button type="button" data-ride="${i}" class="${i === scene.index ? 'on' : ''}">${v.short}</button>`
    )).join('');
    const board = competitiveUiOn() ? loadBoard().slice(0, 5).map((entry, i) => (
      `<div>${i + 1}  ${entry.score.toLocaleString('en-US')}  ${entry.distanceM ?? '—'}m</div>`
    )).join('') : '';
    const account = connectedAccount();
    this.panel.innerHTML = `
      <h1>GETAWAY</h1>
      <p class="tp-hint">${scene.vehicles[scene.index]?.name || 'Getaway Van'}</p>
      <div class="tp-rides">${rides}</div>
      <button type="button" class="tp-play" data-act="play">PLAY</button>
      ${demo ? '<p class="tp-hint">FREE DEMO  ·  ZONE 1 ONLY</p>' : `
        <div class="tp-modes">
          <button type="button" data-mode="practice" class="${scene.mode === 'practice' ? 'on' : ''}">PRACTICE</button>
          <button type="button" data-mode="weekly" class="${scene.mode === 'weekly' ? 'on' : ''}">WEEKLY SEED</button>
          <button type="button" data-mode="paid" class="${scene.mode === 'paid' ? 'on' : ''}">PAID POT</button>
        </div>
      `}
      ${competitiveUiOn() ? `
        <div class="tp-wallet">
          <button type="button" data-act="wallet">${account ? `DISCONNECT @${account}` : 'CONNECT WEBAUTH'}</button>
          <button type="button" data-act="pot">POT</button>
        </div>
        ${scene.walletNote?.text ? `<p class="tp-hint">${scene.walletNote.text}</p>` : ''}
        <div class="tp-scores"><strong>HIGH SCORES</strong>${board || '<div>No scores yet</div>'}</div>
      ` : ''}
      <p class="tp-hint"><button type="button" data-act="how">How GETAWAY works</button></p>
      <p class="tp-copy">© 2026 Bendrover. All rights reserved.</p>
    `;
  }

  onClick(e) {
    const ride = e.target.closest?.('[data-ride]');
    if (ride) { this.scene.select(Number(ride.dataset.ride)); this.render(); return; }
    const mode = e.target.closest?.('[data-mode]');
    if (mode) { this.scene.setMode(mode.dataset.mode); this.render(); return; }
    const act = e.target.closest?.('[data-act]')?.dataset?.act;
    if (act === 'play') this.scene.start();
    if (act === 'wallet') {
      if (connectedAccount()) disconnectWallet();
      else connectWallet();
      setTimeout(() => this.render(), 50);
    }
    if (act === 'pot') this.scene.potPanel?.open();
    if (act === 'how') openHowItWorks();
  }
}
