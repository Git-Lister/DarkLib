/**
 * PerkSelectionPanel is the institutional monospace modal for spending a Perk
 * Point on a double-edged Faculty perk. It lists unowned perks with their
 * boon/detractor text, shows any owned perks, and closes on ESC/CLOSE while
 * locking movement keys. No network, no LLM.
 */
import { PERKS, TAROT_META } from '../progression/Perks.js';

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

const PERK_STYLES = `
.perk-overlay {
  position: fixed;
  inset: 0;
  background: rgba(5, 10, 7, 0.8);
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  font-family: 'Courier New', Courier, monospace;
}
.perk-panel {
  width: min(94vw, 680px);
  max-height: 90vh;
  overflow: auto;
  border: 2px solid #2a3a2f;
  background: #0a1410;
  color: #9fb6a0;
  box-sizing: border-box;
}
.perk-header {
  padding: 14px 16px;
  border-bottom: 1px solid #2a3a2f;
  display: flex;
  align-items: baseline;
  gap: 10px;
}
.perk-title {
  color: #c8b04a;
  font-size: 16px;
  letter-spacing: 1px;
}
.perk-subtitle {
  color: #4a5a4a;
  font-size: 12px;
  letter-spacing: 1px;
  text-transform: uppercase;
}
.perk-close {
  margin-left: auto;
  background: transparent;
  border: 1px solid #2a3a2f;
  color: #c8b04a;
  font-family: 'Courier New', Courier, monospace;
  cursor: pointer;
  padding: 2px 8px;
}
.perk-body {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.perk-item {
  border: 1px solid #2a3a2f;
  padding: 10px 12px;
  display: flex;
  gap: 12px;
  align-items: flex-start;
  flex-wrap: wrap;
}
.perk-item-meta {
  flex: 1;
  min-width: 220px;
}
.perk-item-name {
  color: #c8b04a;
  font-weight: bold;
  letter-spacing: 1px;
}
.perk-item-line {
  color: #6a7a6a;
  font-size: 12px;
}
.perk-boon {
  color: #9fd08a;
}
.perk-detractor {
  color: #d08a8a;
}
.perk-select {
  background: #1a2a1f;
  color: #c8b04a;
  border: 1px solid #2a3a2f;
  font-family: 'Courier New', Courier, monospace;
  padding: 6px 12px;
  cursor: pointer;
  letter-spacing: 1px;
}
.perk-select:disabled {
  color: #3a4a3a;
  cursor: not-allowed;
}
.perk-owned {
  color: #4a5a4a;
  font-size: 12px;
}
.perk-empty {
  color: #4a5a4a;
  font-style: italic;
  text-align: center;
  padding: 20px 12px;
}
.perk-section-title {
  color: #c8b04a;
  font-size: 12px;
  letter-spacing: 2px;
}
.perk-actions {
  padding: 0 16px 14px;
}
.perk-footer {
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

export default class PerkSelectionPanel {
  constructor() {
    /** @type {HTMLElement|null} */
    this.element = null;
    /** @type {Object|null} */
    this.options = null;
    this._onKeyDown = this._onKeyDown.bind(this);
  }

  /**
   * Opens the perk selection modal.
   * @param {{
   *   gameState: Object,
   *   onSelect?: (perkId: string) => void,
   *   onClose?: () => void
   * }} options
   * @returns {void}
   */
  open(options = {}) {
    this.close(false);
    this.options = options;
    this._injectStyles();

    const root = document.getElementById('ui-root') || document.body;
    const element = document.createElement('div');
    element.className = 'perk-overlay';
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
    if (document.getElementById('perk-selection-styles')) return;
    const style = document.createElement('style');
    style.id = 'perk-selection-styles';
    style.textContent = PERK_STYLES;
    document.head.appendChild(style);
  }

  _render() {
    if (!this.element || !this.options) return;
    const gameState = this.options.gameState;
    const owned = new Set(gameState.getPerks());
    const unowned = PERKS.filter((perk) => !owned.has(perk.id));
    const perkPoints = gameState.getPerkPoints();

    let bodyHtml;
    if (perkPoints <= 0) {
      bodyHtml = '<div class="perk-empty">NO PERK POINTS AVAILABLE</div>';
    } else {
      bodyHtml = unowned
        .map((perk) => {
          const meta = TAROT_META[perk.facultyId] || {};
          return `
            <div class="perk-item" data-perk-id="${escapeHtml(perk.id)}">
              <div class="perk-item-meta">
                <div class="perk-item-name">${escapeHtml(meta.numeral || '')} ${escapeHtml(meta.arcana || '')} — ${escapeHtml(perk.name)}</div>
                <div class="perk-item-line">${escapeHtml(perk.description)}</div>
                <div class="perk-item-line perk-boon">BOON: ${escapeHtml(perk.boonText)}</div>
                <div class="perk-item-line perk-detractor">DETRACTOR: ${escapeHtml(perk.detractorText)}</div>
              </div>
              <button type="button" class="perk-select" data-perk-id="${escapeHtml(perk.id)}">SELECT</button>
            </div>`;
        })
        .join('');
      if (unowned.length === 0) {
        bodyHtml = '<div class="perk-empty">ALL PERKS RECORDED</div>';
      }
    }

    const ownedHtml =
      owned.size > 0
        ? `<div class="perk-section-title">OWNED</div><div class="perk-owned">${PERKS.filter(
            (perk) => owned.has(perk.id)
          )
            .map((perk) => escapeHtml(perk.name))
            .join(' · ')}</div>`
        : '';

    this.element.innerHTML = `
      <div class="perk-panel" role="dialog" aria-modal="true">
        <div class="perk-header">
          <div class="perk-title">PERK SELECTION</div>
          <div class="perk-subtitle">PERK POINTS: ${perkPoints}</div>
          <button type="button" class="perk-close" aria-label="Close perks">X</button>
        </div>
        <div class="perk-body">${bodyHtml}${ownedHtml}</div>
        <div class="perk-actions">
          <button type="button" class="perk-select perk-close-action">CLOSE</button>
        </div>
        <div class="perk-footer">[ESC] CLOSE</div>
      </div>
    `;

    this._attachListeners();
  }

  _attachListeners() {
    if (!this.element) return;
    const closeButton = this.element.querySelector('.perk-close');
    if (closeButton) {
      closeButton.addEventListener('click', () => this.close());
    }
    const closeAction = this.element.querySelector('.perk-close-action');
    if (closeAction) {
      closeAction.addEventListener('click', () => this.close());
    }
    this.element.querySelectorAll('.perk-select[data-perk-id]').forEach((button) => {
      button.addEventListener('click', () => this._select(button.dataset.perkId));
    });
  }

  _select(perkId) {
    const gameState = this.options && this.options.gameState;
    if (!gameState) return;
    const result = gameState.addPerk(perkId);
    if (result.ok) {
      const onSelect = this.options && this.options.onSelect;
      this.close(false);
      if (typeof onSelect === 'function') {
        onSelect(perkId);
      }
      return;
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
