/**
 * TutorialPanel is the institutional monospace onboarding modal shown at the
 * entrance terminal desk. It presents a two-screen first-time induction with
 * an ACKNOWLEDGE / ISSUE CARD action, and a short welcome-back reminder.
 */
import {
  TUTORIAL_ACTION_LABEL,
  TUTORIAL_REMINDER,
  TUTORIAL_SCREEN_ONE,
  TUTORIAL_SCREEN_TWO,
  TUTORIAL_TITLE,
} from '../episode/TutorialFlow.js';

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

const TUTORIAL_STYLES = `
.tutorial-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  z-index: 170;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  font-family: 'Courier New', Courier, monospace;
}
.tutorial-panel {
  position: relative;
  background: #e0e0e0;
  color: #000000;
  border: 2px solid #000000;
  padding: 22px 26px;
  width: min(92vw, 640px);
  max-height: 86vh;
  overflow: auto;
  box-sizing: border-box;
  line-height: 1.5;
}
.tutorial-header {
  margin: 0 28px 10px 0;
}
.tutorial-title {
  font-size: 18px;
  font-weight: bold;
  letter-spacing: 1px;
}
.tutorial-subtitle {
  font-size: 12px;
  text-transform: uppercase;
  color: #4a4a4a;
  margin-top: 2px;
}
.tutorial-close {
  position: absolute;
  top: 10px;
  right: 10px;
  padding: 2px 8px;
  font: inherit;
  cursor: pointer;
}
.tutorial-body {
  margin: 0 0 16px 0;
  white-space: pre-wrap;
}
.tutorial-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.tutorial-action {
  background: #d0d0d0;
  color: #000000;
  border: 1px solid #000000;
  padding: 8px 12px;
  font: inherit;
  cursor: pointer;
}
.tutorial-action:hover {
  background: #c0c0c0;
}
.tutorial-footer {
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

export default class TutorialPanel {
  constructor() {
    /** @type {HTMLElement|null} */
    this.element = null;
    /** @type {'tutorial'|'reminder'|null} */
    this.mode = null;
    /** @type {number} */
    this.screenIndex = 0;
    /** @type {Object|null} */
    this.options = null;

    this._onKeyDown = this._onKeyDown.bind(this);
  }

  /**
   * Opens the two-screen first-time tutorial.
   * @param {{ onAcknowledge?: () => void, onClose?: () => void }} [options]
   * @returns {void}
   */
  openTutorial(options = {}) {
    this.close(false);
    this.mode = 'tutorial';
    this.screenIndex = 0;
    this.options = options;
    this._mount();
  }

  /**
   * Opens the short welcome-back reminder modal.
   * @param {{ text?: string, onClose?: () => void }} [options]
   * @returns {void}
   */
  openReminder(options = {}) {
    this.close(false);
    this.mode = 'reminder';
    this.screenIndex = 0;
    this.options = {
      ...options,
      text: options.text || TUTORIAL_REMINDER,
    };
    this._mount();
  }

  _mount() {
    const root = document.getElementById('ui-root') || document.body;
    this._injectStyles();

    const element = document.createElement('div');
    element.className = 'tutorial-overlay';
    root.appendChild(element);
    this.element = element;

    this._render();
    window.addEventListener('keydown', this._onKeyDown, true);
  }

  /**
   * @param {boolean} [notify=true]
   * @returns {void}
   */
  close(notify = true) {
    window.removeEventListener('keydown', this._onKeyDown, true);
    if (this.element) {
      this.element.remove();
      this.element = null;
    }
    const onClose = this.options ? this.options.onClose : null;
    this.mode = null;
    this.screenIndex = 0;
    this.options = null;
    if (notify && typeof onClose === 'function') {
      onClose();
    }
  }

  isOpen() {
    return this.element !== null;
  }

  _injectStyles() {
    if (document.getElementById('tutorial-styles')) return;
    const style = document.createElement('style');
    style.id = 'tutorial-styles';
    style.textContent = TUTORIAL_STYLES;
    document.head.appendChild(style);
  }

  _render() {
    if (!this.element || !this.mode) return;
    let title = TUTORIAL_TITLE;
    let subtitle = 'NEW STARTER INDUCTION';
    let body = '';
    let actionLabel = TUTORIAL_ACTION_LABEL;

    if (this.mode === 'tutorial') {
      subtitle = `NEW STARTER INDUCTION — SCREEN ${this.screenIndex + 1} OF 2`;
      if (this.screenIndex === 0) {
        body = TUTORIAL_SCREEN_ONE;
        actionLabel = 'CONTINUE';
      } else {
        body = TUTORIAL_SCREEN_TWO;
        actionLabel = TUTORIAL_ACTION_LABEL;
      }
    } else {
      title = 'CONSIRGE64';
      subtitle = 'WELCOME BACK';
      body = (this.options && this.options.text) || TUTORIAL_REMINDER;
      actionLabel = 'CLOSE';
    }

    this.element.innerHTML = `
      <div class="tutorial-panel" role="dialog" aria-modal="true" data-tutorial-mode="${escapeHtml(this.mode)}" data-tutorial-screen="${this.screenIndex + 1}">
        <button type="button" class="tutorial-close" aria-label="Close tutorial">X</button>
        <div class="tutorial-header">
          <div class="tutorial-title">${escapeHtml(title)}</div>
          <div class="tutorial-subtitle">${escapeHtml(subtitle)}</div>
        </div>
        <div class="tutorial-body">${escapeHtml(body)}</div>
        <div class="tutorial-actions">
          <button type="button" class="tutorial-action">${escapeHtml(actionLabel)}</button>
        </div>
        <div class="tutorial-footer">[ESC] CLOSE</div>
      </div>
    `;

    this._attachListeners();
  }

  _attachListeners() {
    if (!this.element) return;
    const closeButton = this.element.querySelector('.tutorial-close');
    if (closeButton) {
      closeButton.addEventListener('click', () => this.close());
    }
    const actionButton = this.element.querySelector('.tutorial-action');
    if (actionButton) {
      actionButton.addEventListener('click', () => this._onAction());
    }
  }

  _onAction() {
    if (this.mode === 'tutorial' && this.screenIndex === 0) {
      this.screenIndex = 1;
      this._render();
      return;
    }
    if (this.mode === 'tutorial') {
      const onAcknowledge = this.options ? this.options.onAcknowledge : null;
      this.close();
      if (typeof onAcknowledge === 'function') {
        onAcknowledge();
      }
      return;
    }
    this.close();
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
