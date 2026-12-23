/**
 * PuzzleRuntime loads puzzle definitions, presents them through a modal, and
 * validates the player's answer, applying penalties where configured.
 */
import PuzzleLoader from './PuzzleLoader.js';
import PuzzleModal from '../ui/PuzzleModal.js';

/**
 * @typedef {import('../events/EventBus.js').default} EventBus
 * @typedef {import('../state/GameState.js').default} GameState
 */

export default class PuzzleRuntime {
  /**
   * @param {EventBus} eventBus
   * @param {GameState} gameState
   */
  constructor(eventBus, gameState) {
    /** @type {EventBus} */
    this.eventBus = eventBus;
    /** @type {GameState} */
    this.gameState = gameState;
    /** @type {Object<string, Object>} */
    this.puzzles = {};
    /** @type {string|null} */
    this.currentPuzzleId = null;
    /** @type {Object<string, number>} */
    this.wrongCounts = {};
    /** @type {number} */
    this.reopenCooldownMs = 250;
    /** @type {number} */
    this._closedAt = 0;
    this.loader = new PuzzleLoader();
    this.modal = new PuzzleModal(eventBus);
    this.modal.onSubmit = (answer) => {
      if (this.currentPuzzleId) {
        this.submitAnswer(this.currentPuzzleId, answer);
      }
    };
    this.modal.onClose = (reason) => {
      this._onModalClosed(reason);
    };
  }

  _now() {
    if (
      typeof performance !== 'undefined' &&
      typeof performance.now === 'function'
    ) {
      return performance.now();
    }
    return Date.now();
  }

  _onModalClosed(reason = 'dismiss') {
    this._resetAllWrongCounts();
    this.currentPuzzleId = null;
    if (reason === 'dismiss') {
      this._closedAt = this._now();
    }
  }

  /**
   * Loads all puzzle definitions from YAML.
   * @returns {Promise<void>}
   */
  async init() {
    this.puzzles = await this.loader.loadPuzzles();
  }

  /**
   * Returns the id of the puzzle currently open, or null.
   * @returns {string|null}
   */
  getCurrentPuzzleId() {
    return this.currentPuzzleId;
  }

  /**
   * Opens a puzzle by id: emits puzzleOpened (which the UI listens to) and
   * shows the puzzle modal.
   * @param {string} puzzleId
   * @returns {void}
   */
  openPuzzle(puzzleId) {
    const puzzle = this.puzzles[puzzleId];
    if (!puzzle) {
      return;
    }
    if (
      this._closedAt > 0 &&
      this._now() - this._closedAt < this.reopenCooldownMs
    ) {
      return;
    }
    this._closedAt = 0;
    this.currentPuzzleId = puzzleId;
    this.wrongCounts[puzzleId] = 0;
    this.eventBus.emit('puzzleOpened', puzzle);
    this.modal.open(puzzle);
  }

  /**
   * Closes the active puzzle modal without solving or failing it, clearing all
   * warning counters and the current puzzle id.
   * @returns {void}
   */
  closePuzzle() {
    if (this.modal && this.modal.element) {
      this.modal.close('dismiss');
      return;
    }
    this._resetAllWrongCounts();
    this.currentPuzzleId = null;
    this._closedAt = this._now();
  }

  /**
   * Returns the number of wrong answers recorded for a puzzle in the current
   * modal session.
   * @param {string} puzzleId
   * @returns {number}
   */
  getWrongCount(puzzleId) {
    return this.wrongCounts[puzzleId] ?? 0;
  }

  _resetAllWrongCounts() {
    this.wrongCounts = {};
  }

  _warningsBeforePenalty(puzzle) {
    return Number.isInteger(puzzle.warningsBeforePenalty) &&
      puzzle.warningsBeforePenalty >= 0
      ? puzzle.warningsBeforePenalty
      : 2;
  }

  /**
   * Validates the player's answer against the puzzle's validation rules
   * (exact match or regex) and applies the outcome.
   * @param {string} puzzleId
   * @param {any} answer
   * @returns {void}
   */
  submitAnswer(puzzleId, answer) {
    const puzzle = this.puzzles[puzzleId];
    if (!puzzle) return;

    const validation = puzzle.validation || {};
    let correct = false;
    if (validation.type === 'regex') {
      correct = new RegExp(validation.pattern).test(String(answer));
    } else {
      correct = String(answer).trim() === String(validation.answer).trim();
    }

    if (correct) {
      this.gameState.markSolved(puzzleId); // emits puzzleSolved
      this.modal.close('solved');
      return;
    }

    const wrongCount = this.getWrongCount(puzzleId) + 1;
    this.wrongCounts[puzzleId] = wrongCount;
    const warningsBeforePenalty = this._warningsBeforePenalty(puzzle);
    const warnings = Array.isArray(puzzle.warnings) ? puzzle.warnings : [];

    if (wrongCount <= warningsBeforePenalty) {
      const warning =
        warnings[wrongCount - 1] || 'THAT IS NOT CORRECT. COMPOSURE HELD.';
      this.eventBus.emit('puzzleWarning', {
        puzzleId,
        wrongCount,
        warning,
        remaining: warningsBeforePenalty - wrongCount + 1,
      });
      return;
    }

    const penaltyEnabled =
      validation.penalty === true || puzzle.penalty === true;
    if (penaltyEnabled) {
      this.gameState.decrementLives(); // emits livesChanged, possibly gameOver
    }
    this.eventBus.emit('puzzleFailed', {
      puzzleId,
      failText: puzzle.failText ?? null,
    });
  }
}
