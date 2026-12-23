/**
 * EndingOverlay shows the deterministic good/bad case ending. Good endings
 * offer CLOSE; bad endings offer RETRY CASE, restoring Composure while keeping
 * clues, hypotheses and case progress.
 */

const BAD_REASON_TEXT = {
  WRONG_SUSPECT: 'The accused does not match the evidence chain.',
  INSUFFICIENT_EVIDENCE:
    'The required evidence was not presented to support the accusation.',
};

export default class EndingOverlay {
  /**
   * @param {import('../events/EventBus.js').default} eventBus
   * @param {import('../state/GameState.js').default} gameState
   * @param {{
   *   runtime?: any,
   *   onRetry?: () => void,
   *   onClose?: () => void
   * }} [callbacks]
   */
  constructor(eventBus, gameState, callbacks = {}) {
    this.eventBus = eventBus;
    this.gameState = gameState;
    this.runtime = callbacks.runtime || null;
    this.onRetry = callbacks.onRetry || null;
    this.onClose = callbacks.onClose || null;
    /** @type {HTMLElement|null} */
    this.element = null;
    /** @type {'good'|'bad'|null} */
    this.kind = null;

    this._onEndingReached = this._onEndingReached.bind(this);
    this._onActionClick = this._onActionClick.bind(this);
    this.eventBus.on('endingReached', this._onEndingReached);
  }

  _onEndingReached(payload) {
    const kind = payload && payload.kind === 'good' ? 'good' : 'bad';
    this.show(kind, payload || {});
  }

  _buildSummary() {
    if (this.runtime && typeof this.runtime.getTruth === 'function') {
      const truth = this.runtime.getTruth();
      if (truth) {
        return `METHOD: ${truth.method}\nMOTIVE: ${truth.motive}`;
      }
    }
    return 'The evidence holds. DarkLib remains open.';
  }

  _buildReason(payload) {
    const reason =
      payload.reason ||
      (this.runtime && this.runtime.lastAccusation
        ? this.runtime.lastAccusation.reason
        : null);
    if (reason && BAD_REASON_TEXT[reason]) {
      return BAD_REASON_TEXT[reason];
    }
    return reason || 'The accusation was not supported by the evidence.';
  }

  /**
   * Displays the ending overlay.
   * @param {'good'|'bad'} kind
   * @param {{ reason?: string, summary?: string }} [payload]
   * @returns {void}
   */
  show(kind, payload = {}) {
    this.hide();
    this.kind = kind === 'good' ? 'good' : 'bad';
    const root = document.getElementById('ui-root') || document.body;

    const element = document.createElement('div');
    element.className = 'ending-overlay';
    element.style.position = 'fixed';
    element.style.inset = '0';
    element.style.zIndex = '300';
    element.style.background = '#050805';
    element.style.color = this.kind === 'good' ? '#7a9a5a' : '#b00020';
    element.style.display = 'flex';
    element.style.flexDirection = 'column';
    element.style.alignItems = 'center';
    element.style.justifyContent = 'center';
    element.style.gap = '18px';
    element.style.padding = '24px';
    element.style.textAlign = 'center';
    element.style.pointerEvents = 'auto';
    element.style.fontFamily = "'Courier New', Courier, monospace";

    const title = document.createElement('div');
    title.className = 'ending-title';
    title.style.fontSize = '28px';
    title.style.letterSpacing = '1px';
    title.textContent =
      this.kind === 'good'
        ? 'CASE CLOSED — DARKLIB: STATE OF THE ART'
        : 'CASE FAILED — WRONG ACCUSATION';
    element.appendChild(title);

    const detail = document.createElement('div');
    detail.className = 'ending-detail';
    detail.style.maxWidth = '720px';
    detail.style.whiteSpace = 'pre-wrap';
    detail.style.lineHeight = '1.6';
    detail.textContent =
      this.kind === 'good'
        ? payload.summary || this._buildSummary()
        : this._buildReason(payload);
    element.appendChild(detail);

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ending-action';
    button.textContent = this.kind === 'good' ? 'CLOSE' : 'RETRY CASE';
    button.style.padding = '12px 28px';
    button.style.font = 'inherit';
    button.style.cursor = 'pointer';
    button.style.background = '#050805';
    button.style.color = this.kind === 'good' ? '#7a9a5a' : '#b00020';
    button.style.border = `2px solid ${this.kind === 'good' ? '#7a9a5a' : '#b00020'}`;
    button.addEventListener('click', this._onActionClick);
    element.appendChild(button);

    root.appendChild(element);
    this.element = element;
  }

  _onActionClick() {
    if (this.kind === 'bad') {
      this.gameState.resetLives();
      this.hide();
      if (typeof this.onRetry === 'function') {
        this.onRetry();
      }
      return;
    }
    this.hide();
    if (typeof this.onClose === 'function') {
      this.onClose();
    }
  }

  hide() {
    if (this.element) {
      this.element.remove();
      this.element = null;
    }
    this.kind = null;
  }

  dispose() {
    this.eventBus.off('endingReached', this._onEndingReached);
    if (this.element) {
      const button = this.element.querySelector('.ending-action');
      if (button) {
        button.removeEventListener('click', this._onActionClick);
      }
    }
    this.hide();
  }
}
