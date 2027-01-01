// ---------------------------------------------------------------------------
// AgeGate.js  -  18+ confirmation before the first paid competitive run.
// Free practice play never opens this modal. DOM sheet stays readable on phones.
// ---------------------------------------------------------------------------
import { AGE_GATE_COPY, acceptAgeGate, hasAgeAcceptance } from '../chain/gate.js';
import './phoneScreens.css';

let gateRoot = null;
let gateOwner = null;

export default class AgeGate {
  constructor(scene) {
    this.scene = scene;
    this.isOpen = false;
    this.ticked = false;
    this.account = '';
    this.root = null;
    this.onDone = null;
    this.ensureRoot();
  }

  ensureRoot() {
    if (typeof document === 'undefined') return;
    if (!gateRoot) {
      const el = document.createElement('div');
      el.id = 'age-gate';
      el.className = 'phone-sheet';
      el.innerHTML = `
        <div class="ps-card" role="dialog" aria-label="18+ confirmation">
          <div class="ps-head"><h2></h2></div>
          <div class="ps-body">
            <p class="ag-body"></p>
            <label class="ps-tick"><input type="checkbox" class="ag-tick"><span class="ag-tick-copy"></span></label>
            <p class="ps-note ag-note"></p>
          </div>
          <div class="ps-foot">
            <button type="button" class="primary" data-act="ok">CONFIRM 18+</button>
            <button type="button" data-act="cancel"></button>
          </div>
        </div>`;
      el.addEventListener('pointerdown', (e) => e.stopPropagation());
      el.addEventListener('click', (e) => gateOwner?.onClick(e));
      el.addEventListener('change', (e) => gateOwner?.onChange(e));
      document.body.appendChild(el);
      gateRoot = el;
    }
    this.root = gateRoot;
  }

  open(account, onDone) {
    if (this.isOpen) return;
    this.account = String(account || '');
    this.ticked = hasAgeAcceptance(this.account);
    this.onDone = onDone;
    this.isOpen = true;
    gateOwner = this;
    this.paint();
    if (this.root) this.root.classList.add('on');
  }

  close(accepted) {
    if (!this.isOpen) return;
    this.isOpen = false;
    if (this.root) this.root.classList.remove('on');
    if (gateOwner === this) gateOwner = null;
    const cb = this.onDone;
    this.onDone = null;
    if (cb) cb(!!accepted);
  }

  paint() {
    if (!this.root) return;
    this.root.querySelector('h2').textContent = AGE_GATE_COPY.title;
    this.root.querySelector('.ag-body').textContent = AGE_GATE_COPY.body;
    this.root.querySelector('.ag-tick-copy').textContent = AGE_GATE_COPY.tick;
    this.root.querySelector('[data-act="cancel"]').textContent = AGE_GATE_COPY.cancel;
    const box = this.root.querySelector('.ag-tick');
    if (box) box.checked = !!this.ticked;
    const note = this.root.querySelector('.ag-note');
    if (note) note.textContent = '';
  }

  onChange(e) {
    if (e.target?.classList?.contains('ag-tick')) {
      this.ticked = !!e.target.checked;
      const note = this.root?.querySelector('.ag-note');
      if (note) note.textContent = '';
    }
  }

  onClick(e) {
    const t = e.target.closest?.('button');
    if (!t) return;
    if (t.dataset.act === 'cancel') { this.close(false); return; }
    if (t.dataset.act === 'ok') {
      if (!this.ticked) {
        const note = this.root?.querySelector('.ag-note');
        if (note) note.textContent = 'Tick the box to confirm you are 18 or older.';
        return;
      }
      acceptAgeGate(this.account);
      this.close(true);
    }
  }

  handlePointer() {
    return this.isOpen;
  }

  handleKey(e) {
    if (!this.isOpen) return false;
    const k = String(e.key || '').toLowerCase();
    if (k === 'escape') { this.close(false); return true; }
    if (k === ' ' || k === 'enter') {
      this.onClick({ target: { closest: () => ({ dataset: { act: 'ok' } }) } });
      return true;
    }
    return true;
  }
}
