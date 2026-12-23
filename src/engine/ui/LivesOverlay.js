/**
 * LivesOverlay displays the player's two health rows in the top-right:
 * COMPOSURE (heart pips, former lives) and FORTITUDE (triangle pips). It
 * updates in response to livesChanged, composureMaxChanged and
 * fortitudeChanged events.
 */

/**
 * @typedef {import('../events/EventBus.js').default} EventBus
 */

export default class LivesOverlay {
  /**
   * @param {EventBus} eventBus
   */
  constructor(eventBus) {
    /** @type {EventBus} */
    this.eventBus = eventBus;
    /** @type {number} */
    this.lives = 3;
    /** @type {number} */
    this.composureMax = 3;
    /** @type {number} */
    this.fortitude = 3;
    /** @type {number} */
    this.fortitudeMax = 3;
    /** @type {HTMLElement|null} */
    this.element = null;
    /** @type {HTMLElement|null} */
    this.composureRow = null;
    /** @type {HTMLElement|null} */
    this.fortitudeRow = null;
    this._onLivesChanged = this._onLivesChanged.bind(this);
    this._onComposureMaxChanged = this._onComposureMaxChanged.bind(this);
    this._onFortitudeChanged = this._onFortitudeChanged.bind(this);
  }

  /**
   * Renders the health overlay into the UI root.
   * @returns {void}
   */
  render() {
    const root = document.getElementById('ui-root') || document.body;
    const element = document.createElement('div');
    element.id = 'lives-overlay';
    element.style.position = 'fixed';
    element.style.top = '16px';
    element.style.right = '16px';
    element.style.zIndex = '100';
    element.style.pointerEvents = 'none';
    element.style.color = '#e0e0e0';
    element.style.fontFamily = 'Courier New, Courier, monospace';
    element.style.fontSize = '16px';
    element.style.display = 'flex';
    element.style.flexDirection = 'column';
    element.style.alignItems = 'flex-end';
    element.style.gap = '2px';

    const composureRow = document.createElement('div');
    composureRow.className = 'lives-row lives-composure';
    const fortitudeRow = document.createElement('div');
    fortitudeRow.className = 'lives-row lives-fortitude';
    element.appendChild(composureRow);
    element.appendChild(fortitudeRow);

    root.appendChild(element);
    this.element = element;
    this.composureRow = composureRow;
    this.fortitudeRow = fortitudeRow;
    this._render();

    this.eventBus.on('livesChanged', this._onLivesChanged);
    this.eventBus.on('composureMaxChanged', this._onComposureMaxChanged);
    this.eventBus.on('fortitudeChanged', this._onFortitudeChanged);
  }

  /**
   * Updates the displayed composure count.
   * @param {number} lives
   * @returns {void}
   */
  update(lives) {
    this.lives = Math.max(0, lives);
    this._render();
  }

  /**
   * Updates the displayed composure ceiling.
   * @param {number} max
   * @returns {void}
   */
  updateComposureMax(max) {
    this.composureMax = Math.max(1, max);
    this._render();
  }

  /**
   * Updates the displayed fortitude count.
   * @param {number} fortitude
   * @returns {void}
   */
  updateFortitude(fortitude) {
    this.fortitude = Math.max(0, fortitude);
    this._render();
  }

  /**
   * Synchronises every displayed value from a live GameState (used after a
   * save restore so the overlay reflects restored health without replaying
   * events).
   * @param {Object} gameState
   * @returns {void}
   */
  sync(gameState) {
    if (!gameState) return;
    if (typeof gameState.getComposureMax === 'function') {
      this.updateComposureMax(gameState.getComposureMax());
    }
    if (typeof gameState.getLives === 'function') {
      this.update(gameState.getLives());
    }
    if (typeof gameState.getFortitudeMax === 'function') {
      this.fortitudeMax = Math.max(1, gameState.getFortitudeMax());
    }
    if (typeof gameState.getFortitude === 'function') {
      this.updateFortitude(gameState.getFortitude());
    }
  }

  _onLivesChanged(payload) {
    if (payload && typeof payload.lives === 'number') {
      this.update(payload.lives);
    }
  }

  _onComposureMaxChanged(payload) {
    if (payload && typeof payload.value === 'number') {
      this.updateComposureMax(payload.value);
    }
  }

  _onFortitudeChanged(payload) {
    if (payload && typeof payload.value === 'number') {
      if (typeof payload.max === 'number') {
        this.fortitudeMax = Math.max(1, payload.max);
      }
      this.updateFortitude(payload.value);
    }
  }

  _render() {
    if (this.composureRow) {
      this.composureRow.textContent = this._formatLives(
        this.lives,
        this.composureMax
      );
    }
    if (this.fortitudeRow) {
      this.fortitudeRow.textContent = this._formatFortitude(
        this.fortitude,
        this.fortitudeMax
      );
    }
  }

  _formatLives(lives, max = this.composureMax) {
    const ceiling = Math.max(1, max);
    const filled = Math.max(0, Math.min(ceiling, lives));
    const pips = '♥'.repeat(filled) + '♡'.repeat(ceiling - filled);
    return `COMPOSURE: ${pips}`;
  }

  _formatFortitude(fortitude, max = this.fortitudeMax) {
    const ceiling = Math.max(1, max);
    const filled = Math.max(0, Math.min(ceiling, fortitude));
    const pips = '▲'.repeat(filled) + '△'.repeat(ceiling - filled);
    return `FORTITUDE: ${pips}`;
  }

  /**
   * Removes event listeners (DOM cleanup is left to the caller/root reset).
   * @returns {void}
   */
  dispose() {
    this.eventBus.off('livesChanged', this._onLivesChanged);
    this.eventBus.off('composureMaxChanged', this._onComposureMaxChanged);
    this.eventBus.off('fortitudeChanged', this._onFortitudeChanged);
  }
}
