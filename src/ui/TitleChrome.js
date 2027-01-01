// ---------------------------------------------------------------------------
// TitleChrome.js  -  Phone-sized CONTROLS and SETTINGS on the title screen.
// The Phaser title buttons shrink with the 1280x720 canvas; this overlay does not.
// ---------------------------------------------------------------------------
import {
  isColourblind, toggleColourblind, quality, toggleQuality,
} from '../systems/settings.js';
import { demoOn } from '../demo.js';
import { pushMenu, popMenu, resetMenuStack } from '../input/bindings.js';
import './titleChrome.css';

let chromeRoot = null;
let settingsRoot = null;
let chromeOwner = null;

export default class TitleChrome {
  constructor(scene) {
    this.scene = scene;
    this.settingsOpen = false;
    this.ensureRoot();
    this.show();
  }

  ensureRoot() {
    if (typeof document === 'undefined') return;
    if (!chromeRoot) {
      const bar = document.createElement('div');
      bar.id = 'title-chrome';
      bar.innerHTML = `
        <div class="tc-bar">
          <button type="button" class="tc-start" data-act="start">START</button>
          <button type="button" data-act="settings">SETTINGS</button>
          <button type="button" data-act="controls">CONTROLS</button>
        </div>`;
      bar.addEventListener('pointerdown', (e) => e.stopPropagation());
      bar.addEventListener('click', (e) => chromeOwner?.onChromeClick(e));
      document.body.appendChild(bar);
      chromeRoot = bar;
    }
    if (!settingsRoot) {
      const el = document.createElement('div');
      el.id = 'title-settings';
      el.innerHTML = `
        <div class="ts-card" role="dialog" aria-label="Settings">
          <div class="ts-head"><h2>SETTINGS</h2></div>
          <div class="ts-body"></div>
          <div class="ts-foot">
            <button type="button" data-act="back">BACK</button>
          </div>
        </div>`;
      el.addEventListener('pointerdown', (e) => e.stopPropagation());
      el.addEventListener('click', (e) => chromeOwner?.onSettingsClick(e));
      document.body.appendChild(el);
      settingsRoot = el;
    }
    this.chrome = chromeRoot;
    this.settings = settingsRoot;
    this.body = settingsRoot.querySelector('.ts-body');
  }

  show() {
    chromeOwner = this;
    if (this.chrome) this.chrome.classList.add('on');
  }

  hide() {
    this.closeSettings();
    if (this.chrome) this.chrome.classList.remove('on');
    if (chromeOwner === this) chromeOwner = null;
  }

  openSettings() {
    if (this.settingsOpen) return;
    this.settingsOpen = true;
    pushMenu();
    if (this.settings) this.settings.classList.add('on');
    this.renderSettings();
  }

  closeSettings() {
    if (!this.settingsOpen) {
      if (this.settings) this.settings.classList.remove('on');
      return;
    }
    this.settingsOpen = false;
    try { popMenu(); } catch (e) { resetMenuStack(); }
    if (this.settings) this.settings.classList.remove('on');
  }

  renderSettings() {
    if (!this.body) return;
    const demo = demoOn() || this.scene?.demo;
    const mode = this.scene?.mode || 'practice';
    this.body.innerHTML = `
      <button type="button" data-act="colour">COLOURBLIND MODE   ${isColourblind() ? 'ON' : 'OFF'}</button>
      <button type="button" data-act="quality">DETAIL   ${quality() === 'low' ? 'LOW' : 'HIGH'}</button>
      <button type="button" data-act="controls">CONTROLS</button>
      ${demo ? '<p class="ts-note">FREE DEMO  ·  ZONE 1 ONLY</p>' : `
        <button type="button" data-act="practice">PRACTICE${mode === 'practice' ? '   ·  ON' : ''}</button>
        <button type="button" data-act="weekly">WEEKLY SEED${mode === 'weekly' ? '   ·  ON' : ''}</button>
        <button type="button" data-act="paid">PAID POT${mode === 'paid' ? '   ·  ON' : ''}</button>
      `}
    `;
  }

  onChromeClick(e) {
    try {
      this.handleChromeClick(e);
    } catch (err) {
      this.closeSettings();
      this.scene?.controls?.close();
    }
  }

  handleChromeClick(e) {
    const t = e.target.closest?.('button');
    if (!t) return;
    if (t.dataset.act === 'start') {
      this.closeSettings();
      this.scene?.controls?.close();
      this.scene?.start();
      return;
    }
    if (t.dataset.act === 'controls') {
      this.closeSettings();
      this.scene?.controls?.open();
      return;
    }
    if (t.dataset.act === 'settings') this.openSettings();
  }

  onSettingsClick(e) {
    try {
      this.handleSettingsClick(e);
    } catch (err) {
      this.closeSettings();
    }
  }

  handleSettingsClick(e) {
    const t = e.target.closest?.('button');
    if (!t) return;
    const act = t.dataset.act;
    if (act === 'back') { this.closeSettings(); return; }
    if (act === 'start') {
      this.closeSettings();
      this.scene?.start();
      return;
    }
    if (act === 'colour') {
      this.scene?.toggleCb?.();
      this.renderSettings();
      return;
    }
    if (act === 'quality') {
      toggleQuality();
      this.scene?.refreshQuality?.();
      this.renderSettings();
      return;
    }
    if (act === 'controls') {
      this.closeSettings();
      this.scene?.controls?.open();
      return;
    }
    if (act === 'practice' || act === 'weekly' || act === 'paid') {
      this.scene?.setMode?.(act);
      this.renderSettings();
    }
  }
}
