// ---------------------------------------------------------------------------
// ControlsMenu.js  -  Rebind every action for keyboard and controller.
// A used key or button swaps with the previous owner. Touch controls can be
// toggled and the on-screen layout can be edited from here. Mobile Gas,
// Steer, and Gun options sit in a scrollable group under the bindings.
// The menu is a DOM overlay so it stays readable on desktop and phones.
// ---------------------------------------------------------------------------
import {
  ACTIONS, keyBindingLabel, padBindingLabel, setBinding, setPadBinding, resetBindings,
  codeFromEvent, pushMenu, popMenu, setCapturing, resetMenuStack,
} from '../input/bindings.js';
import { currentPad } from '../input/runtime.js';
import {
  loadTouchPreference, saveTouchPreference, touchControlsEnabled,
} from '../input/touchLayout.js';
import { setLayoutEdit, refreshTouchOverlay } from './TouchOverlay.js';
import { getMusicVolume, getSfxVolume, setMusicVolume, setSfxVolume } from '../systems/volumes.js';
import { radio } from '../systems/Radio.js';
import { audio } from '../systems/Audio.js';
import {
  loadMobileGas, saveMobileGas, loadMobileSteer, saveMobileSteer,
  loadTiltSensitivity, saveTiltSensitivity, loadMobileGun, saveMobileGun,
  resetMobileControls,
} from '../input/mobileControls.js';
import {
  requestTiltPermission, calibrateTilt, tiltStatus, clearTiltStatus,
  stopTiltListen, startTiltListen,
} from '../input/tiltSteer.js';
import './controlsMenu.css';

let menuRoot = null;
let menuOwner = null;

export default class ControlsMenu {
  constructor(scene) {
    this.scene = scene;
    this.isOpen = false;
    this.index = 0;
    this.captureId = null;
    this.captureKind = null;
    this.note = 'Click a key or button, then press a key or controller button. Esc cancels.';
    this.root = null;
    this.padHeldAtOpen = [];
    this.ensureRoot();
  }

  ensureRoot() {
    if (typeof document === 'undefined') return null;
    if (!menuRoot) {
      const el = document.createElement('div');
      el.id = 'controls-menu';
      el.innerHTML = `
      <div class="cm-card" role="dialog" aria-label="Controls">
        <div class="cm-head">
          <h2>CONTROLS</h2>
          <p class="cm-help">Click KEY or PAD. Scroll for Mobile Controls. Esc cancels capture.</p>
        </div>
        <div class="cm-body"></div>
        <div class="cm-foot">
          <p class="cm-note"></p>
          <div class="cm-foot-btns">
            <button type="button" data-act="reset">RESET DEFAULTS</button>
            <button type="button" data-act="back">BACK</button>
          </div>
        </div>
      </div>`;
      el.addEventListener('pointerdown', (e) => e.stopPropagation());
      el.addEventListener('click', (e) => menuOwner?.onClick(e));
      el.addEventListener('input', (e) => menuOwner?.onInput(e));
      document.body.appendChild(el);
      menuRoot = el;
    }
    this.root = menuRoot;
    this.body = menuRoot.querySelector('.cm-body');
    this.noteEl = menuRoot.querySelector('.cm-note');
    return menuRoot;
  }

  overlayActive() {
    return this.scene?.scene?.key === 'UI' || this.scene?.scene?.key === 'Game';
  }

  open() {
    if (this.isOpen) return;
    this.ensureRoot();
    menuOwner = this;
    this.isOpen = true;
    this.captureId = null;
    this.captureKind = null;
    setCapturing(false);
    pushMenu();
    this.padHeldAtOpen = (currentPad().buttons || []).slice();
    this.note = 'Click a key or button, then press a key or controller button. Esc cancels.';
    if (this.root) this.root.classList.add('on');
    this.render();
    if (this.body) this.body.scrollTop = 0;
  }

  close() {
    if (!this.isOpen) {
      if (this.root) this.root.classList.remove('on');
      return;
    }
    this.isOpen = false;
    this.captureId = null;
    this.captureKind = null;
    try {
      setCapturing(false);
      popMenu();
    } catch (e) {
      resetMenuStack();
    }
    if (this.root) this.root.classList.remove('on');
    if (menuOwner === this) menuOwner = null;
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
    refreshTouchOverlay({ active: this.overlayActive() });
    this.setNote(next === 'auto' ? 'Touch controls follow the device.' : `Touch controls ${next}.`);
  }

  setNote(text) {
    clearTiltStatus();
    this.note = text;
    this.render();
  }

  pill(group, value, label) {
    const selected = (
      (group === 'gas' && loadMobileGas() === value)
      || (group === 'steer' && loadMobileSteer() === value)
      || (group === 'sens' && loadTiltSensitivity() === value)
      || (group === 'gun' && loadMobileGun() === value)
    );
    return `<button type="button" class="cm-pill${selected ? ' on' : ''}" data-group="${group}" data-value="${value}">${label}</button>`;
  }

  render() {
    if (!this.body) return;
    const tiltOn = loadMobileSteer() === 'tilt';
    const rows = ACTIONS.map((a, i) => {
      const waitKey = this.captureId === a.id && this.captureKind === 'key';
      const waitPad = this.captureId === a.id && this.captureKind === 'pad';
      return `<div class="cm-row${i === this.index ? ' on' : ''}" data-row="${i}">
        <span>${a.label}</span>
        <button type="button" class="cm-bind key${waitKey ? ' wait' : ''}" data-bind="${i}" data-kind="key">${waitKey ? 'PRESS KEY / PAD' : keyBindingLabel(a.id)}</button>
        <button type="button" class="cm-bind${waitPad ? ' wait' : ''}" data-bind="${i}" data-kind="pad">${waitPad ? 'PRESS KEY / PAD' : padBindingLabel(a.id)}</button>
      </div>`;
    }).join('');
    this.body.innerHTML = `
      <div class="cm-cols"><span></span><span>KEY</span><span>PAD</span></div>
      ${rows}
      <div class="cm-tools">
        <button type="button" class="cm-btn" data-act="touch">${this.touchLabel()}</button>
        <button type="button" class="cm-btn" data-act="layout">MOVE TOUCH BUTTONS</button>
      </div>
      <div class="cm-sliders">
        <label>MUSIC (RADIO) ${Math.round(getMusicVolume() * 100)}%
          <input type="range" min="0" max="100" value="${Math.round(getMusicVolume() * 100)}" data-vol="music">
        </label>
        <label>SFX (ENGINE &amp; CHASE) ${Math.round(getSfxVolume() * 100)}%
          <input type="range" min="0" max="100" value="${Math.round(getSfxVolume() * 100)}" data-vol="sfx">
        </label>
      </div>
      <h3>MOBILE CONTROLS</h3>
      <div class="cm-opt"><strong>Mobile Gas</strong>${this.pill('gas', 'auto', 'Auto-Gas')}${this.pill('gas', 'button', 'GAS Button')}</div>
      <div class="cm-opt"><strong>Mobile Steer</strong>${this.pill('steer', 'touch', 'Touch Pad')}${this.pill('steer', 'tilt', 'Tilt')}</div>
      ${tiltOn ? `<div class="cm-opt"><strong>Tilt Sensitivity</strong>${this.pill('sens', 'low', 'Low')}${this.pill('sens', 'medium', 'Med')}${this.pill('sens', 'high', 'High')}<button type="button" class="cm-btn" data-act="recal">RECALIBRATE</button></div>` : ''}
      <div class="cm-opt"><strong>Mobile Gun</strong>${this.pill('gun', 'hold', 'Hold')}${this.pill('gun', 'toggle', 'Toggle')}</div>
    `;
    const tiltNote = tiltStatus();
    if (this.noteEl) this.noteEl.textContent = tiltNote || this.note;
  }

  refresh() {
    this.render();
  }

  beginCapture(i = this.index, kind = 'key') {
    this.index = i;
    this.captureId = ACTIONS[i].id;
    this.captureKind = kind;
    setCapturing(true);
    this.padHeldAtOpen = (currentPad().buttons || []).slice();
    this.note = 'Press any key or controller button... (Esc to cancel)';
    this.render();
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
    this.setNote(res.ok ? `Saved on this device.${swapped}` : 'That key cannot be bound.');
  }

  applyPad(btn) {
    const res = setPadBinding(this.captureId, btn);
    const swapped = res.swapped ? ` Swapped with ${ACTIONS.find((a) => a.id === res.swapped)?.label}.` : '';
    this.finishCapture();
    this.setNote(res.ok ? `Saved on this device.${swapped}` : 'That button cannot be bound.');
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

  handleKey(e) {
    if (!this.isOpen) return false;
    e?.preventDefault?.();
    const code = codeFromEvent(e);
    if (this.captureId) {
      if (!code || code === 'ESC') {
        this.finishCapture();
        this.setNote(code === 'ESC' ? 'Cancelled.' : 'That key cannot be bound.');
        return true;
      }
      this.applyKey(code);
      return true;
    }
    if (code === 'ESC') { this.close(); return true; }
    if (code === 'UP') { this.index = (this.index + ACTIONS.length - 1) % ACTIONS.length; this.render(); return true; }
    if (code === 'DOWN') { this.index = (this.index + 1) % ACTIONS.length; this.render(); return true; }
    if (code === 'LEFT') { this.beginCapture(this.index, 'key'); return true; }
    if (code === 'RIGHT') { this.beginCapture(this.index, 'pad'); return true; }
    if (code === 'ENTER' || code === 'SPACE') { this.beginCapture(this.index, 'key'); return true; }
    return true;
  }

  handlePointer() {
    return this.isOpen;
  }

  async chooseSteer(mode) {
    if (mode !== 'tilt') {
      saveMobileSteer('touch');
      stopTiltListen();
      refreshTouchOverlay({ active: this.overlayActive() });
      this.setNote('Touch Pad steering.');
      return;
    }
    const perm = await requestTiltPermission();
    if (!perm.ok) {
      saveMobileSteer('touch');
      stopTiltListen();
      this.note = perm.message;
      this.render();
      return;
    }
    saveMobileSteer('tilt');
    startTiltListen();
    this.note = perm.message || 'Tilt steering on. Hold the phone how you want to drive straight.';
    refreshTouchOverlay({ active: this.overlayActive() });
    this.render();
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        if (!this.isOpen) return;
        const msg = tiltStatus();
        if (msg && msg.indexOf('did not respond') >= 0) {
          saveMobileSteer('touch');
          stopTiltListen();
          this.note = msg;
          this.render();
        } else {
          this.render();
        }
      }, 950);
    }
  }

  onInput(e) {
    const vol = e.target?.dataset?.vol;
    if (!vol) return;
    const t = Math.max(0, Math.min(1, Number(e.target.value) / 100));
    if (vol === 'music') {
      setMusicVolume(t);
      radio.applyVolume();
      this.note = `Music (Radio) ${Math.round(t * 100)}%.`;
    } else {
      setSfxVolume(t);
      audio.applySfxVolume();
      this.note = `SFX (Engine & Chase) ${Math.round(t * 100)}%.`;
    }
    clearTiltStatus();
    const label = e.target.parentElement;
    if (label && vol === 'music') label.childNodes[0].textContent = `MUSIC (RADIO) ${Math.round(t * 100)}% `;
    if (label && vol === 'sfx') label.childNodes[0].textContent = `SFX (ENGINE & CHASE) ${Math.round(t * 100)}% `;
    if (this.noteEl) this.noteEl.textContent = this.note;
  }

  onClick(e) {
    try {
      this.handleClick(e);
    } catch (err) {
      this.close();
    }
  }

  handleClick(e) {
    const t = e.target.closest?.('button, [data-row]');
    if (!t) return;
    if (t.dataset.act === 'back') { this.close(); return; }
    if (t.dataset.act === 'reset') {
      resetBindings();
      resetMobileControls();
      stopTiltListen();
      this.finishCapture();
      refreshTouchOverlay({ active: this.overlayActive() });
      this.setNote('Defaults restored.');
      return;
    }
    if (t.dataset.act === 'touch') { this.cycleTouch(); return; }
    if (t.dataset.act === 'layout') {
      this.close();
      saveTouchPreference('on');
      setLayoutEdit(true);
      return;
    }
    if (t.dataset.act === 'recal') {
      calibrateTilt();
      this.note = tiltStatus() || 'Tilt recalibrated.';
      this.render();
      return;
    }
    if (t.dataset.bind != null) {
      this.beginCapture(Number(t.dataset.bind), t.dataset.kind === 'pad' ? 'pad' : 'key');
      return;
    }
    if (t.dataset.group === 'gas') {
      saveMobileGas(t.dataset.value);
      refreshTouchOverlay({ active: this.overlayActive() });
      this.setNote(t.dataset.value === 'button'
        ? 'Hold the GAS button to accelerate. Release to coast.'
        : 'Auto-Gas is on. The car accelerates unless you brake.');
      return;
    }
    if (t.dataset.group === 'steer') {
      this.chooseSteer(t.dataset.value);
      return;
    }
    if (t.dataset.group === 'sens') {
      saveTiltSensitivity(t.dataset.value);
      this.setNote(`Tilt sensitivity ${t.textContent}.`);
      return;
    }
    if (t.dataset.group === 'gun') {
      saveMobileGun(t.dataset.value);
      refreshTouchOverlay({ active: this.overlayActive() });
      this.setNote(t.dataset.value === 'toggle'
        ? 'Tap GUN to start or stop firing.'
        : 'Hold GUN to fire.');
    }
  }
}
