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
    this.loader = new PuzzleLoader();
    this.modal = new PuzzleModal(eventBus);
    this.modal.onSubmit = (answer) => {
      if (this.currentPuzzleId) {
        this.submitAnswer(this.currentPuzzleId, answer);
      }
    };
    this.modal.onClose = () => {
      this._resetAllWrongCounts();
    };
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
    this.currentPuzzleId = puzzleId;
    this.wrongCounts[puzzleId] = 0;
    this.eventBus.emit('puzzleOpened', puzzle);
    this.modal.open(puzzle);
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
      this.modal.close();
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
