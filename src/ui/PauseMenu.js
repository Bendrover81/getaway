// ---------------------------------------------------------------------------
// PauseMenu.js  -  DOM pause / settings sheet. Lives above the scaled canvas
// so phones can read and tap Resume, Controls, and the other pause options.
// ---------------------------------------------------------------------------
import { bindingLabel } from '../input/bindings.js';
import { isColourblind, toggleColourblind, quality, toggleQuality } from '../systems/settings.js';
import { getMusicVolume, getSfxVolume, setMusicVolume, setSfxVolume } from '../systems/volumes.js';
import { radio } from '../systems/Radio.js';
import { audio } from '../systems/Audio.js';
import { competitiveUiOn } from '../demo.js';
import { connectedAccount } from '../chain/webauth.js';
import { resetAgeGate } from '../chain/gate.js';
import { devOn } from '../dev.js';
import './pauseMenu.css';

let pauseRoot = null;
let pauseOwner = null;

export default class PauseMenu {
  constructor(ui) {
    this.ui = ui;
    this.isOpen = false;
    this.root = null;
    this.ensureRoot();
  }

  ensureRoot() {
    if (typeof document === 'undefined') return null;
    if (!pauseRoot) {
      const el = document.createElement('div');
      el.id = 'pause-menu';
      el.innerHTML = `
      <div class="pm-card" role="dialog" aria-label="Paused">
        <div class="pm-head">
          <h2>PAUSED</h2>
          <p class="pm-timer"></p>
        </div>
        <div class="pm-body">
          <div class="pm-pair">
            <button type="button" class="pm-resume" data-act="resume">RESUME<small></small></button>
            <button type="button" class="pm-restart" data-act="restart">RESTART<small></small></button>
          </div>
          <div class="pm-stack">
            <button type="button" data-act="colour">COLOURBLIND MODE   OFF</button>
            <button type="button" data-act="controls">CONTROLS</button>
            <button type="button" data-act="quality">DETAIL   HIGH</button>
            <button type="button" data-act="radio">RADIO</button>
            <div class="pm-sliders">
              <label>MUSIC (RADIO) 0%
                <input type="range" min="0" max="100" value="72" data-vol="music">
              </label>
              <label>SFX (ENGINE &amp; CHASE) 0%
                <input type="range" min="0" max="100" value="100" data-vol="sfx">
              </label>
            </div>
            <button type="button" data-act="pot">WEEKLY POT  &amp;  LEADERBOARD</button>
            <p class="pm-age" data-act="age"></p>
          </div>
        </div>
      </div>`;
      el.addEventListener('pointerdown', (e) => e.stopPropagation());
      el.addEventListener('click', (e) => pauseOwner?.onClick(e));
      el.addEventListener('input', (e) => pauseOwner?.onInput(e));
      document.body.appendChild(el);
      pauseRoot = el;
    }
    this.root = pauseRoot;
    return pauseRoot;
  }

  open() {
    this.ensureRoot();
    pauseOwner = this;
    this.isOpen = true;
    if (this.root) this.root.classList.add('on');
    this.refresh();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    if (this.root) this.root.classList.remove('on');
  }

  refresh(hud = {}) {
    if (!this.root) return;
    const timer = this.root.querySelector('.pm-timer');
    if (timer) timer.textContent = this.ui.pauseTimerLabel?.(hud) || '';
    const resumeSmall = this.root.querySelector('.pm-resume small');
    const restartSmall = this.root.querySelector('.pm-restart small');
    if (resumeSmall) resumeSmall.textContent = bindingLabel('pause');
    if (restartSmall) restartSmall.textContent = bindingLabel('restart');
    const colour = this.root.querySelector('[data-act="colour"]');
    if (colour) colour.textContent = `COLOURBLIND MODE   ${isColourblind() ? 'ON' : 'OFF'}`;
    const detail = this.root.querySelector('[data-act="quality"]');
    if (detail) detail.textContent = `DETAIL   ${quality() === 'low' ? 'LOW' : 'HIGH'}`;
    const radioBtn = this.root.querySelector('[data-act="radio"]');
    if (radioBtn) {
      const snap = radio.snapshot();
      radioBtn.textContent = snap.empty ? 'RADIO   EMPTY' : (snap.playing ? `RADIO   ${snap.title}` : 'RADIO   PLAY / NEXT');
    }
    const music = this.root.querySelector('[data-vol="music"]');
    const sfx = this.root.querySelector('[data-vol="sfx"]');
    if (music) {
      music.value = String(Math.round(getMusicVolume() * 100));
      music.parentElement.childNodes[0].textContent = `MUSIC (RADIO) ${Math.round(getMusicVolume() * 100)}% `;
    }
    if (sfx) {
      sfx.value = String(Math.round(getSfxVolume() * 100));
      sfx.parentElement.childNodes[0].textContent = `SFX (ENGINE & CHASE) ${Math.round(getSfxVolume() * 100)}% `;
    }
    const pot = this.root.querySelector('[data-act="pot"]');
    if (pot) pot.style.display = competitiveUiOn() ? '' : 'none';
    const age = this.root.querySelector('.pm-age');
    if (age) {
      const account = connectedAccount();
      age.textContent = devOn() && account ? 'DEV  ·  RESET 18+ FOR THIS ACCOUNT' : '';
    }
  }

  onInput(e) {
    const vol = e.target?.dataset?.vol;
    if (!vol) return;
    const t = Math.max(0, Math.min(1, Number(e.target.value) / 100));
    if (vol === 'music') {
      setMusicVolume(t);
      radio.applyVolume();
    } else {
      setSfxVolume(t);
      audio.applySfxVolume();
    }
    this.refresh(this.ui.game_?.hudState?.() || {});
  }

  onClick(e) {
    try {
      this.handleClick(e);
    } catch (err) {
      this.ui.controls?.close();
      this.ui.game_?.paused && this.ui.game_?.togglePause?.();
    }
  }

  handleClick(e) {
    const t = e.target.closest?.('button, [data-act="age"]');
    if (!t) return;
    const act = t.dataset.act;
    const game = this.ui.game_;
    if (act === 'resume') {
      this.ui.controls?.close();
      if (game?.paused) game.togglePause();
      return;
    }
    if (act === 'restart') {
      this.ui.restart();
      return;
    }
    if (act === 'controls') {
      this.ui.controls?.open();
      this.close();
      return;
    }
    if (act === 'colour') {
      toggleColourblind();
      this.refresh(game?.hudState?.() || {});
      return;
    }
    if (act === 'quality') {
      toggleQuality();
      this.refresh(game?.hudState?.() || {});
      return;
    }
    if (act === 'radio') {
      radio.toggle();
      this.refresh(game?.hudState?.() || {});
      return;
    }
    if (act === 'pot' && competitiveUiOn()) {
      this.ui.potPanel?.open();
      return;
    }
    if (act === 'age' && t.textContent) {
      resetAgeGate(connectedAccount());
      this.refresh(game?.hudState?.() || {});
    }
  }
}
