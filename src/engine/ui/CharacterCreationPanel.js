/**
 * CharacterCreationPanel is the institutional monospace new-starter intake
 * modal: preset builds, faculty steppers with a shared budget, Composure and
 * Fortitude maxima split, CONFIRM (disabled until valid) and SKIP (DEFAULTS).
 * It cannot be dismissed with ESC or a close button.
 */
import {
  DEFAULT_ALLOCATION,
  PRESETS,
  POINTS_BUDGET,
  buildCharacter,
  validateAllocation,
} from '../creation/CharacterCreation.js';
import { FACULTY_IDS, FACULTIES } from '../mystery/Faculties.js';

const MOVEMENT_KEYS = new Set([
  'w',
  'a',
  's',
  'd',
  'W',
  'A',
  'S',
  'D',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
]);

const PRESET_LABELS = {
  bureaucrat: 'BUREAUCRAT',
  brawler: 'BRAWLER',
  investigator: 'INVESTIGATOR',
};

const CREATION_STYLES = `
.creation-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  z-index: 180;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  font-family: 'Courier New', Courier, monospace;
}
.creation-panel {
  position: relative;
  background: #e0e0e0;
  color: #000000;
  border: 2px solid #000000;
  padding: 22px 26px;
  width: min(94vw, 680px);
  max-height: 88vh;
  overflow: auto;
  box-sizing: border-box;
  line-height: 1.45;
}
.creation-header {
  margin: 0 0 12px 0;
}
.creation-title {
  font-size: 18px;
  font-weight: bold;
  letter-spacing: 1px;
}
.creation-subtitle {
  font-size: 12px;
  text-transform: uppercase;
  color: #4a4a4a;
  margin-top: 2px;
}
.creation-section {
  margin-top: 12px;
}
.creation-section-title {
  font-size: 12px;
  font-weight: bold;
  letter-spacing: 1px;
  margin-bottom: 6px;
  display: flex;
  justify-content: space-between;
  gap: 12px;
}
.creation-presets {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.creation-preset,
.creation-step,
.creation-confirm,
.creation-skip {
  background: #d0d0d0;
  color: #000000;
  border: 1px solid #000000;
  padding: 6px 10px;
  font: inherit;
  cursor: pointer;
}
.creation-preset:hover,
.creation-step:hover:not(:disabled),
.creation-confirm:hover:not(:disabled),
.creation-skip:hover {
  background: #c0c0c0;
}
.creation-preset.selected {
  background: #b8b8a8;
  font-weight: bold;
}
.creation-step:disabled,
.creation-confirm:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.creation-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.creation-row-name {
  min-width: 180px;
}
.creation-value {
  min-width: 24px;
  text-align: center;
  font-weight: bold;
}
.creation-counter {
  font-weight: normal;
}
.creation-errors {
  margin-top: 10px;
  min-height: 18px;
  color: #8a0000;
  font-size: 12px;
  white-space: pre-wrap;
}
.creation-actions {
  margin-top: 12px;
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
.creation-confirm {
  font-weight: bold;
}
.creation-footer {
  margin-top: 12px;
  font-size: 12px;
  opacity: 0.7;
}
`;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cloneAllocation(allocation) {
  return {
    faculties: Object.fromEntries(
      FACULTY_IDS.map((id) => [id, allocation.faculties[id]])
    ),
    composureMax: allocation.composureMax,
    fortitudeMax: allocation.fortitudeMax,
  };
}

export default class CharacterCreationPanel {
  constructor() {
    /** @type {HTMLElement|null} */
    this.element = null;
    /** @type {((character: Object) => void)|null} */
    this.onConfirm = null;
    /** @type {string|null} */
    this.presetId = null;
    /** @type {Object} */
    this.allocation = cloneAllocation(DEFAULT_ALLOCATION);

    this._onKeyDown = this._onKeyDown.bind(this);
  }

  /**
   * Opens the modal with a fresh default allocation.
   * @param {{ onConfirm?: (character: Object) => void }} [options]
   * @returns {void}
   */
  open(options = {}) {
    this.close(false);
    this.onConfirm =
      typeof options.onConfirm === 'function' ? options.onConfirm : null;
    this.presetId = null;
    this.allocation = cloneAllocation(DEFAULT_ALLOCATION);
    this._mount();
  }

  /**
   * Closes and removes the modal.
   * @param {boolean} [notify=false]
   * @returns {void}
   */
  close(notify = false) {
    window.removeEventListener('keydown', this._onKeyDown, true);
    if (this.element) {
      this.element.remove();
      this.element = null;
    }
    if (notify && this.onConfirm) {
      this.onConfirm(null);
    }
    this.onConfirm = null;
    this.presetId = null;
  }

  isOpen() {
    return this.element !== null;
  }

  _mount() {
    const root = document.getElementById('ui-root') || document.body;
    this._injectStyles();
    const element = document.createElement('div');
    element.className = 'creation-overlay';
    root.appendChild(element);
    this.element = element;
    this._render();
    window.addEventListener('keydown', this._onKeyDown, true);
  }

  _injectStyles() {
    if (document.getElementById('creation-styles')) return;
    const style = document.createElement('style');
    style.id = 'creation-styles';
    style.textContent = CREATION_STYLES;
    document.head.appendChild(style);
  }

  _render() {
    if (!this.element) return;
    const validation = validateAllocation(this.allocation);
    const facultySum = FACULTY_IDS.reduce(
      (sum, id) => sum + (this.allocation.faculties[id] ?? 0),
      0
    );
    const remaining = POINTS_BUDGET.faculties - facultySum;
    const healthSum =
      this.allocation.composureMax + this.allocation.fortitudeMax;
    const healthRemaining = POINTS_BUDGET.health - healthSum;

    const presetButtons = Object.keys(PRESETS)
      .map((id) => {
        const selected = id === this.presetId ? ' selected' : '';
        return `<button type="button" class="creation-preset${selected}" data-preset="${escapeHtml(id)}">${escapeHtml(PRESET_LABELS[id] || id.toUpperCase())}</button>`;
      })
      .join('');

    const facultyRows = FACULTY_IDS.map((id) => {
      const value = this.allocation.faculties[id] ?? 0;
      const name = FACULTIES[id] ? FACULTIES[id].name : id;
      return `
        <div class="creation-row creation-faculty-row" data-faculty-id="${escapeHtml(id)}">
          <span class="creation-row-name">${escapeHtml(name)}</span>
          <button type="button" class="creation-step creation-dec" data-kind="faculty" data-id="${escapeHtml(id)}" data-delta="-1" ${value <= 0 ? 'disabled' : ''}>-</button>
          <span class="creation-value">${value}</span>
          <button type="button" class="creation-step creation-inc" data-kind="faculty" data-id="${escapeHtml(id)}" data-delta="1" ${value >= 3 ? 'disabled' : ''}>+</button>
        </div>
      `;
    }).join('');

    const healthRow = (id, label) => {
      const value = this.allocation[id];
      return `
        <div class="creation-row creation-health-row" data-health="${escapeHtml(id)}">
          <span class="creation-row-name">${escapeHtml(label)}</span>
          <button type="button" class="creation-step creation-dec" data-kind="health" data-id="${escapeHtml(id)}" data-delta="-1" ${value <= 1 ? 'disabled' : ''}>-</button>
          <span class="creation-value">${value}</span>
          <button type="button" class="creation-step creation-inc" data-kind="health" data-id="${escapeHtml(id)}" data-delta="1" ${value >= 6 ? 'disabled' : ''}>+</button>
        </div>
      `;
    };

    const errorsText = validation.errors.join('\n');
    this.element.innerHTML = `
      <div class="creation-panel" role="dialog" aria-modal="true">
        <div class="creation-header">
          <div class="creation-title">DARKLIB :: NEW STARTER INTAKE</div>
          <div class="creation-subtitle">COMPLIANCE OFFICER ALLOCATION</div>
        </div>
        <div class="creation-section">
          <div class="creation-section-title">PRESETS</div>
          <div class="creation-presets">${presetButtons}</div>
        </div>
        <div class="creation-section">
          <div class="creation-section-title">
            <span>FACULTIES</span>
            <span class="creation-counter creation-faculty-remaining" data-remaining="${remaining}">FACULTY POINTS REMAINING: ${remaining} / ${POINTS_BUDGET.faculties}</span>
          </div>
          ${facultyRows}
        </div>
        <div class="creation-section">
          <div class="creation-section-title">
            <span>HEALTH</span>
            <span class="creation-counter creation-health-remaining" data-health-remaining="${healthRemaining}">HEALTH SPLIT: ${healthSum} / ${POINTS_BUDGET.health}</span>
          </div>
          ${healthRow('composureMax', 'COMPOSURE MAX')}
          ${healthRow('fortitudeMax', 'FORTITUDE MAX')}
        </div>
        <div class="creation-errors">${escapeHtml(errorsText)}</div>
        <div class="creation-actions">
          <button type="button" class="creation-confirm" ${validation.valid ? '' : 'disabled'}>CONFIRM</button>
          <button type="button" class="creation-skip">SKIP (DEFAULTS)</button>
        </div>
        <div class="creation-footer">CONFIRM OR SKIP (DEFAULTS) TO BEGIN YOUR SHIFT.</div>
      </div>
    `;

    this._attachListeners();
  }

  _attachListeners() {
    if (!this.element) return;

    this.element.querySelectorAll('[data-preset]').forEach((button) => {
      button.addEventListener('click', () => {
        const id = button.dataset.preset;
        if (!PRESETS[id]) return;
        this.presetId = id;
        this.allocation = {
          faculties: Object.fromEntries(
            FACULTY_IDS.map((facultyId) => [
              facultyId,
              PRESETS[id].faculties[facultyId],
            ])
          ),
          composureMax: PRESETS[id].composureMax,
          fortitudeMax: PRESETS[id].fortitudeMax,
        };
        this._render();
      });
    });

    this.element.querySelectorAll('.creation-step').forEach((button) => {
      button.addEventListener('click', () => {
        const kind = button.dataset.kind;
        const id = button.dataset.id;
        const delta = Number(button.dataset.delta);
        this._adjust(kind, id, delta);
      });
    });

    const confirmButton = this.element.querySelector('.creation-confirm');
    if (confirmButton) {
      confirmButton.addEventListener('click', () => this._confirm());
    }
    const skipButton = this.element.querySelector('.creation-skip');
    if (skipButton) {
      skipButton.addEventListener('click', () => this._skip());
    }
  }

  _adjust(kind, id, delta) {
    if (kind === 'faculty') {
      const current = this.allocation.faculties[id] ?? 0;
      this.allocation.faculties[id] = Math.max(
        0,
        Math.min(3, current + delta)
      );
    } else if (kind === 'health') {
      if (id !== 'composureMax' && id !== 'fortitudeMax') return;
      const current = this.allocation[id];
      this.allocation[id] = Math.max(1, Math.min(6, current + delta));
    }
    this._render();
  }

  _confirm() {
    const validation = validateAllocation(this.allocation);
    if (!validation.valid) return;
    const character = buildCharacter({
      preset: this.presetId,
      custom: this.allocation,
    });
    if (!character) return;
    const onConfirm = this.onConfirm;
    this.close(false);
    if (onConfirm) onConfirm(character);
  }

  _skip() {
    const character = buildCharacter({ custom: DEFAULT_ALLOCATION });
    if (!character) return;
    const onConfirm = this.onConfirm;
    this.close(false);
    if (onConfirm) onConfirm(character);
  }

  _onKeyDown(event) {
    if (!this.element) return;
    const key = event.key;
    if (
      key === 'Escape' ||
      key === 'Esc' ||
      MOVEMENT_KEYS.has(key) ||
      (typeof event.code === 'string' && MOVEMENT_KEYS.has(event.code))
    ) {
      if (event.preventDefault) event.preventDefault();
      if (event.stopPropagation) event.stopPropagation();
    }
  }
}
