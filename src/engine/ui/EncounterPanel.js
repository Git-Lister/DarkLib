/**
 * EncounterPanel is the institutional monospace modal for deterministic
 * encounters (bureaucracy, buddy, strangeHappening, sillyGore, action). It
 * renders Faculty takes or fixed choices, resolves them through EncounterFlow,
 * shows a result LOG, and offers CLOSE. It locks movement keys and closes on
 * ESC. If the encounter is already resolved it shows "ENCOUNTER RESOLVED" with
 * no further grants. boss/terminal encounters are delegated elsewhere and are
 * never opened here.
 */
import { ENCOUNTER_METADATA } from '../mystery/EncounterRegistry.js';
import {
  resolveEncounter,
  getEncounterOptions,
} from '../episode/EncounterFlow.js';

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

const ENCOUNTER_STYLES = `
.encounter-overlay {
  position: fixed;
  inset: 0;
  background: rgba(5, 10, 7, 0.72);
  z-index: 190;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  font-family: 'Courier New', Courier, monospace;
}
.encounter-panel {
  width: min(94vw, 640px);
  max-height: 88vh;
  overflow: auto;
  border: 2px solid #2a3a2f;
  background: #0a1410;
  color: #9fb6a0;
  box-sizing: border-box;
}
.encounter-header {
  padding: 14px 16px;
  border-bottom: 1px solid #2a3a2f;
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
}
.encounter-title {
  color: #c8b04a;
  font-size: 16px;
  letter-spacing: 1px;
}
.encounter-subtitle {
  color: #4a5a4a;
  font-size: 12px;
  letter-spacing: 1px;
  text-transform: uppercase;
}
.encounter-close {
  margin-left: auto;
  background: transparent;
  border: 1px solid #2a3a2f;
  color: #c8b04a;
  font-family: 'Courier New', Courier, monospace;
  cursor: pointer;
  padding: 2px 8px;
}
.encounter-body {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.encounter-option {
  background: #141c16;
  border: 1px solid #2a3a2f;
  color: #9fb6a0;
  font-family: 'Courier New', Courier, monospace;
  text-align: left;
  padding: 10px 12px;
  cursor: pointer;
}
.encounter-option:hover {
  background: #1a2a1f;
  color: #c8b04a;
}
.encounter-option-label {
  display: block;
  color: #c8b04a;
  font-weight: bold;
  letter-spacing: 1px;
  margin-bottom: 2px;
}
.encounter-option-text {
  display: block;
  color: #6a7a6a;
  font-size: 12px;
}
.encounter-log {
  padding: 0 16px 14px;
}
.encounter-log-line {
  color: #c8b04a;
  font-size: 13px;
  border-left: 2px solid #2a3a2f;
  padding: 4px 10px;
  margin-top: 6px;
}
.encounter-empty {
  color: #4a5a4a;
  font-style: italic;
  text-align: center;
  padding: 20px 12px;
}
.encounter-actions {
  padding: 0 16px 14px;
}
.encounter-continue {
  background: #1a2a1f;
  color: #c8b04a;
  border: 1px solid #2a3a2f;
  font-family: 'Courier New', Courier, monospace;
  padding: 8px 16px;
  cursor: pointer;
  letter-spacing: 1px;
}
.encounter-footer {
  padding: 8px 16px;
  border-top: 1px solid #2a3a2f;
  color: #4a5a4a;
  font-size: 12px;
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

export default class EncounterPanel {
  constructor() {
    /** @type {HTMLElement|null} */
    this.element = null;
    /** @type {Object|null} */
    this.options = null;
    /** @type {Array<string>} */
    this.log = [];
    /** @type {Object|null} */
    this.result = null;

    this._onKeyDown = this._onKeyDown.bind(this);
  }

  /**
   * Opens the modal for an encounter.
   * @param {{
   *   encounter: Object,
   *   zoneFaculty?: string|null,
   *   gameState: Object,
   *   eventBus?: Object|null,
   *   methodDrift?: Object|null,
   *   runtime?: Object|null,
   *   seed?: number,
   *   onResolve?: (result: Object) => void,
   *   onClose?: () => void
   * }} options
   * @returns {void}
   */
  open(options = {}) {
    this.close(false);
    this.options = options;
    this.log = [];
    this.result = null;

    this._injectStyles();
    const root = document.getElementById('ui-root') || document.body;
    const element = document.createElement('div');
    element.className = 'encounter-overlay';
    root.appendChild(element);
    this.element = element;

    this._render();
    window.addEventListener('keydown', this._onKeyDown, true);
  }

  /**
   * Closes the modal.
   * @param {boolean} [notify=true]
   * @returns {void}
   */
  close(notify = true) {
    window.removeEventListener('keydown', this._onKeyDown, true);
    if (this.element) {
      this.element.remove();
      this.element = null;
    }
    const onClose = this.options && this.options.onClose;
    this.options = null;
    if (notify && typeof onClose === 'function') {
      onClose();
    }
  }

  isOpen() {
    return this.element !== null;
  }

  _injectStyles() {
    if (document.getElementById('encounter-styles')) return;
    const style = document.createElement('style');
    style.id = 'encounter-styles';
    style.textContent = ENCOUNTER_STYLES;
    document.head.appendChild(style);
  }

  _isResolved() {
    const runtime = this.options && this.options.runtime;
    const encounter = this.options && this.options.encounter;
    return Boolean(
      runtime &&
        encounter &&
        typeof runtime.isEncounterResolved === 'function' &&
        runtime.isEncounterResolved(encounter.id)
    );
  }

  _render() {
    if (!this.element || !this.options) return;
    const encounter = this.options.encounter;
    const zoneFaculty = this.options.zoneFaculty || null;
    const gameState = this.options.gameState;
    const resolved = this._isResolved();

    const kindLabel = ENCOUNTER_METADATA[encounter.kind]
      ? ENCOUNTER_METADATA[encounter.kind].label
      : encounter.kind || 'ENCOUNTER';

    let bodyHtml = '';
    if (resolved) {
      bodyHtml = '<div class="encounter-empty">ENCOUNTER RESOLVED</div>';
    } else {
      const opts = getEncounterOptions(encounter, gameState, zoneFaculty);
      if (opts.type === 'takes') {
        bodyHtml = opts.items
          .map(
            (take) => `
            <button type="button" class="encounter-option encounter-take" data-faculty-id="${escapeHtml(take.facultyId)}">
              <span class="encounter-option-label">${escapeHtml(take.label)}</span>
              <span class="encounter-option-text">${escapeHtml(take.text)}</span>
            </button>`
          )
          .join('');
      } else {
        bodyHtml = opts.items
          .map(
            (choice) => `
            <button type="button" class="encounter-option encounter-choice" data-choice="${escapeHtml(choice.index)}">
              <span class="encounter-option-label">${escapeHtml(choice.label)}</span>
              <span class="encounter-option-text">${escapeHtml(choice.text)}</span>
            </button>`
          )
          .join('');
      }
      if (opts.items.length === 0) {
        bodyHtml = '<div class="encounter-empty">NOTHING TO DO HERE</div>';
      }
    }

    const logHtml = this.log
      .map((line) => `<div class="encounter-log-line">${escapeHtml(line)}</div>`)
      .join('');

    this.element.innerHTML = `
      <div class="encounter-panel" role="dialog" aria-modal="true">
        <div class="encounter-header">
          <div class="encounter-title">${escapeHtml(encounter.label || encounter.id)}</div>
          <div class="encounter-subtitle">${escapeHtml(String(kindLabel).toUpperCase())}</div>
          <button type="button" class="encounter-close" aria-label="Close encounter">X</button>
        </div>
        <div class="encounter-body">${bodyHtml}</div>
        <div class="encounter-log">${logHtml}</div>
        <div class="encounter-actions">
          <button type="button" class="encounter-continue">CLOSE</button>
        </div>
        <div class="encounter-footer">[ESC] CLOSE</div>
      </div>
    `;

    this._attachListeners();
  }

  _attachListeners() {
    if (!this.element) return;

    const closeButton = this.element.querySelector('.encounter-close');
    if (closeButton) {
      closeButton.addEventListener('click', () => this.close());
    }
    const continueButton = this.element.querySelector('.encounter-continue');
    if (continueButton) {
      continueButton.addEventListener('click', () => this.close());
    }

    this.element.querySelectorAll('.encounter-take').forEach((button) => {
      button.addEventListener('click', () => {
        const facultyId = button.dataset.facultyId;
        this._resolve({
          take: { facultyId },
          choice: null,
        });
      });
    });

    this.element.querySelectorAll('.encounter-choice').forEach((button) => {
      button.addEventListener('click', () => {
        this._resolve({
          take: null,
          choice: Number(button.dataset.choice),
        });
      });
    });
  }

  /**
   * Resolves an attempt through EncounterFlow and re-renders the result.
   * @param {{ take?: Object|null, choice?: number|null }} input
   * @returns {void}
   */
  _resolve({ take = null, choice = null } = {}) {
    const opts = this.options;
    if (!opts) return;
    const result = resolveEncounter(
      {
        encounter: opts.encounter,
        zoneFaculty: opts.zoneFaculty || null,
        gameState: opts.gameState,
        eventBus: opts.eventBus,
        methodDrift: opts.methodDrift,
        runtime: opts.runtime,
        seed: opts.seed,
      },
      { take, choice }
    );
    this.result = result;
    this.log.push(result.message);
    if (typeof opts.onResolve === 'function') {
      opts.onResolve(result);
    }
    this._render();
  }

  _onKeyDown(event) {
    if (!this.element) return;
    const key = event.key;
    if (key === 'Escape' || key === 'Esc') {
      if (event.preventDefault) event.preventDefault();
      if (event.stopPropagation) event.stopPropagation();
      this.close();
      return;
    }
    if (
      MOVEMENT_KEYS.has(key) ||
      (typeof event.code === 'string' && MOVEMENT_KEYS.has(event.code))
    ) {
      if (event.preventDefault) event.preventDefault();
      if (event.stopPropagation) event.stopPropagation();
    }
  }
}
