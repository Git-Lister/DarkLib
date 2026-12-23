/**
 * DialoguePanel is the deterministic NPC dialogue modal: header with cast
 * name/role, greeting, gated knowledge topics, deterministic faculty takes,
 * response log and ESC/close handling. It locks movement keys while open.
 */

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

const DIALOGUE_STYLES = `
.dialogue-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  z-index: 160;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  font-family: 'Courier New', Courier, monospace;
}
.dialogue-panel {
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
.dialogue-header {
  margin: 0 28px 10px 0;
}
.dialogue-title {
  font-size: 18px;
  font-weight: bold;
  letter-spacing: 1px;
}
.dialogue-subtitle {
  font-size: 12px;
  text-transform: uppercase;
  color: #4a4a4a;
  margin-top: 2px;
}
.dialogue-close {
  position: absolute;
  top: 10px;
  right: 10px;
  padding: 2px 8px;
  font: inherit;
  cursor: pointer;
}
.dialogue-greeting {
  margin: 0 0 14px 0;
  white-space: pre-wrap;
}
.dialogue-section-title {
  font-size: 12px;
  font-weight: bold;
  letter-spacing: 1px;
  margin: 12px 0 6px 0;
}
.dialogue-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.dialogue-btn {
  background: #d0d0d0;
  color: #000000;
  border: 1px solid #000000;
  padding: 7px 10px;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.dialogue-btn:hover {
  background: #c0c0c0;
}
.dialogue-log {
  border: 1px solid #000000;
  background: #f4f1e8;
  padding: 10px;
  min-height: 60px;
  max-height: 180px;
  overflow: auto;
  margin-top: 12px;
  white-space: pre-wrap;
}
.dialogue-log-entry + .dialogue-log-entry {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed #999999;
}
.dialogue-empty {
  font-style: italic;
  color: #555555;
  font-size: 13px;
}
.dialogue-footer {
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

export default class DialoguePanel {
  /**
   * @param {import('../events/EventBus.js').default|null} [eventBus]
   */
  constructor(eventBus = null) {
    this.eventBus = eventBus;
    /** @type {HTMLElement|null} */
    this.element = null;
    /** @type {Object|null} */
    this.options = null;
    /** @type {Array<Object>} */
    this.topics = [];
    /** @type {Array<Object>} */
    this.takes = [];
    /** @type {Object<string, string>} */
    this.clueTitles = {};
    /** @type {Array<{kind: string, text: string}>} */
    this.log = [];

    this._onKeyDown = this._onKeyDown.bind(this);
  }

  /**
   * Opens the dialogue panel.
   * @param {{
   *   title?: string,
   *   subtitle?: string,
   *   greeting?: string,
   *   topics?: Array<Object>,
   *   takes?: Array<Object>,
   *   clueTitles?: Object<string, string>,
   *   onTopic?: (entry: Object) => any,
   *   onTake?: (take: Object) => any,
   *   onClose?: () => void
   * }} options
   * @returns {void}
   */
  open(options = {}) {
    this.close(false);

    const root = document.getElementById('ui-root') || document.body;
    this._injectStyles();

    const element = document.createElement('div');
    element.className = 'dialogue-overlay';
    root.appendChild(element);
    this.element = element;

    this.options = options;
    this.topics = Array.isArray(options.topics) ? [...options.topics] : [];
    this.takes = Array.isArray(options.takes) ? [...options.takes] : [];
    this.clueTitles = options.clueTitles || {};
    this.log = [];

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
    this.options = null;
    this.topics = [];
    this.takes = [];
    this.log = [];
    if (notify && typeof onClose === 'function') {
      onClose();
    }
  }

  isOpen() {
    return this.element !== null;
  }

  /**
   * Updates the available topics and re-renders while preserving the log.
   * @param {Array<Object>} topics
   * @returns {void}
   */
  setTopics(topics) {
    this.topics = Array.isArray(topics) ? [...topics] : [];
    if (this.element) this._render();
  }

  /**
   * Updates the available takes and re-renders while preserving the log.
   * @param {Array<Object>} takes
   * @returns {void}
   */
  setTakes(takes) {
    this.takes = Array.isArray(takes) ? [...takes] : [];
    if (this.element) this._render();
  }

  /**
   * Appends a line to the response log and re-renders.
   * @param {string} text
   * @returns {void}
   */
  appendLog(text) {
    if (!text) return;
    this.log.push({ kind: 'note', text: String(text) });
    if (this.element) this._render();
  }

  _injectStyles() {
    if (document.getElementById('dialogue-styles')) return;
    const style = document.createElement('style');
    style.id = 'dialogue-styles';
    style.textContent = DIALOGUE_STYLES;
    document.head.appendChild(style);
  }

  _topicLabel(entry) {
    if (entry.clueId) {
      return (
        entry.clueTitle ||
        this.clueTitles[entry.clueId] ||
        entry.clueId
      );
    }
    return entry.kind || entry.id || 'TOPIC';
  }

  _render() {
    if (!this.element || !this.options) return;
    const options = this.options;
    const topicsHtml = this.topics
      .map((entry, index) => {
        return `<button type="button" class="dialogue-btn dialogue-topic" data-topic-index="${index}">${escapeHtml(this._topicLabel(entry))}</button>`;
      })
      .join('');
    const takesHtml = this.takes
      .map((take, index) => {
        const name = take.name || take.facultyId || 'FACULTY';
        const label = take.label || 'TAKE';
        return `<button type="button" class="dialogue-btn dialogue-take" data-take-index="${index}">${escapeHtml(name)} — ${escapeHtml(label)}</button>`;
      })
      .join('');
    const logHtml =
      this.log.length > 0
        ? this.log
            .map(
              (entry) =>
                `<div class="dialogue-log-entry">${escapeHtml(entry.text)}</div>`
            )
            .join('')
        : '<div class="dialogue-empty">NO RESPONSES YET</div>';

    this.element.innerHTML = `
      <div class="dialogue-panel" role="dialog" aria-modal="true">
        <button type="button" class="dialogue-close" aria-label="Close dialogue">X</button>
        <div class="dialogue-header">
          <div class="dialogue-title">${escapeHtml(options.title || 'DIALOGUE')}</div>
          <div class="dialogue-subtitle">${escapeHtml(options.subtitle || '')}</div>
        </div>
        <div class="dialogue-greeting">${escapeHtml(options.greeting || '')}</div>
        <div class="dialogue-section-title">TOPICS</div>
        <div class="dialogue-list dialogue-topics">
          ${topicsHtml || '<div class="dialogue-empty">NO TOPICS AVAILABLE</div>'}
        </div>
        <div class="dialogue-section-title">TAKES</div>
        <div class="dialogue-list dialogue-takes">
          ${takesHtml || '<div class="dialogue-empty">NO TAKES AVAILABLE</div>'}
        </div>
        <div class="dialogue-section-title">LOG</div>
        <div class="dialogue-log">${logHtml}</div>
        <div class="dialogue-footer">[ESC] CLOSE</div>
      </div>
    `;

    this._attachListeners();
  }

  _attachListeners() {
    if (!this.element) return;
    const closeButton = this.element.querySelector('.dialogue-close');
    if (closeButton) {
      closeButton.addEventListener('click', () => this.close());
    }
    this.element
      .querySelectorAll('[data-topic-index]')
      .forEach((button) => {
        button.addEventListener('click', () => {
          const index = Number(button.dataset.topicIndex);
          const entry = this.topics[index];
          if (!entry) return;
          let result;
          if (this.options && typeof this.options.onTopic === 'function') {
            result = this.options.onTopic(entry);
          }
          const text =
            typeof result === 'string'
              ? result
              : entry.text || '';
          if (text) {
            this.log.push({ kind: 'topic', text });
          }
          this._render();
        });
      });
    this.element.querySelectorAll('[data-take-index]').forEach((button) => {
      button.addEventListener('click', () => {
        const index = Number(button.dataset.takeIndex);
        const take = this.takes[index];
        if (!take) return;
        let result;
        if (this.options && typeof this.options.onTake === 'function') {
          result = this.options.onTake(take);
        }
        let text = '';
        if (typeof result === 'string') {
          text = result;
        } else if (result && typeof result.text === 'string') {
          text = result.text;
        } else if (result && typeof result.message === 'string') {
          text = result.message;
        }
        if (text) {
          this.log.push({ kind: 'take', text });
        }
        this._render();
      });
    });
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
