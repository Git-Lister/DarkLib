import { FACULTY_IDS } from '../mystery/Faculties.js';

/**
 * GameState holds the transient state of a DarkLib session: lives, solved
 * puzzles, and the current campus node, plus the mystery-layer faculties,
 * clues, hypotheses, terminal and case state. It publishes domain events
 * through the injected EventBus.
 *
 * @typedef {Object} GameStateConfig
 * @property {number} maxLives - maximum lives (default 3)
 * @property {number} initialLives - starting lives (default 3)
 */

/**
 * @param {import('../events/EventBus.js').default} eventBus - event bus to publish on
 * @param {GameStateConfig} [config]
 */
export default class GameState {
  /**
   * @param {import('../events/EventBus.js').default} eventBus
   * @param {GameStateConfig} [config]
   */
  constructor(eventBus, config = {}) {
    this.eventBus = eventBus;
    this.maxLives = config.maxLives ?? 3;
    this.initialLives = config.initialLives ?? 3;
    this.lives = this.initialLives;
    this.solvedPuzzles = new Set();
    this.inventory = [];
    this.currentNodeId = null;
    this.faculties = Object.fromEntries(FACULTY_IDS.map((id) => [id, 1]));
    this.clues = new Map();
    this.hypotheses = [];
    this.terminal = {
      coherence: 3,
      mode: 'DETERMINISTIC',
      dominantBias: null,
      transcript: [],
    };
    this.caseState = {
      caseId: null,
      stage: 0,
      npcs: {},
      accusations: [],
    };
    this.calibrations = 0;
    this.facultyDrift = Object.fromEntries(FACULTY_IDS.map((id) => [id, 0]));
    this.badTakes = [];
  }

  /**
   * Returns the current lives count.
   * @returns {number}
   */
  getLives() {
    return this.lives;
  }

  /**
   * Sets lives to a value and emits livesChanged.
   * @param {number} value
   * @returns {void}
   */
  setLives(value) {
    const previousLives = this.lives;
    this.lives = Math.max(0, Math.min(this.maxLives, value));
    if (this.eventBus) {
      this.eventBus.emit('livesChanged', { lives: this.lives });
    }
    if (this.lives === 0 && previousLives > 0 && this.eventBus) {
      this.eventBus.emit('gameOver', null);
    }
  }

  /**
   * Decrements lives by one and emits livesChanged. Emits gameOver when 0.
   * @returns {void}
   */
  decrementLives() {
    this.setLives(this.lives - 1);
  }

  /**
   * Resets lives to the initial value for the retry mechanic and emits
   * livesChanged.
   * @returns {void}
   */
  resetLives() {
    this.setLives(this.initialLives);
  }

  /**
   * Checks whether a puzzle id is solved.
   * @param {string} puzzleId
   * @returns {boolean}
   */
  isSolved(puzzleId) {
    return this.solvedPuzzles.has(puzzleId);
  }

  /**
   * Marks a puzzle as solved and emits puzzleSolved.
   * @param {string} puzzleId
   * @returns {void}
   */
  markSolved(puzzleId) {
    this.solvedPuzzles.add(puzzleId);
    if (this.eventBus) {
      this.eventBus.emit('puzzleSolved', { puzzleId });
    }
  }

  /**
   * Adds an item to the inventory and emits inventoryChanged.
   * @param {string} item
   * @returns {void}
   */
  addToInventory(item) {
    if (this.inventory.includes(item)) return;
    this.inventory.push(item);
    if (this.eventBus) {
      this.eventBus.emit('inventoryChanged', {
        inventory: [...this.inventory],
        item,
      });
    }
  }

  /**
   * Removes an item from the inventory and emits inventoryChanged.
   * @param {string} item
   * @returns {void}
   */
  removeFromInventory(item) {
    const index = this.inventory.indexOf(item);
    if (index === -1) return;
    this.inventory.splice(index, 1);
    if (this.eventBus) {
      this.eventBus.emit('inventoryChanged', {
        inventory: [...this.inventory],
        item,
      });
    }
  }

  /**
   * Checks whether the inventory contains an item.
   * @param {string} item
   * @returns {boolean}
   */
  hasItem(item) {
    return this.inventory.includes(item);
  }

  /**
   * Returns a copy of the inventory.
   * @returns {string[]}
   */
  getInventory() {
    return [...this.inventory];
  }

  /**
   * Returns the id of the current campus node.
   * @returns {string|null}
   */
  getCurrentNodeId() {
    return this.currentNodeId;
  }

  /**
   * Sets the current campus node id and emits nodeArrived.
   * @param {string} nodeId
   * @returns {void}
   */
  setCurrentNodeId(nodeId) {
    this.currentNodeId = nodeId;
    if (this.eventBus) {
      this.eventBus.emit('nodeArrived', { nodeId });
    }
  }

  /**
   * Returns a copy of all faculty values.
   * @returns {Object<string, number>}
   */
  getFaculties() {
    return { ...this.faculties };
  }

  /**
   * Returns the value of a single faculty.
   * @param {string} id
   * @returns {number|undefined}
   */
  getFaculty(id) {
    return this.faculties[id];
  }

  /**
   * Sets a faculty value clamped to 0-3 and emits facultyChanged.
   * @param {string} id
   * @param {number} value
   * @returns {number}
   */
  setFaculty(id, value) {
    const previous = this.faculties[id] ?? 0;
    const clamped = Math.max(0, Math.min(3, value));
    this.faculties[id] = clamped;
    const delta = clamped - previous;
    if (this.eventBus) {
      this.eventBus.emit('facultyChanged', { facultyId: id, value: clamped, delta });
    }
    return clamped;
  }

  /**
   * Adjusts a faculty value by delta, clamped to 0-3, and emits facultyChanged.
   * @param {string} id
   * @param {number} delta
   * @returns {number}
   */
  adjustFaculty(id, delta) {
    const previous = this.faculties[id] ?? 0;
    const clamped = Math.max(0, Math.min(3, previous + delta));
    this.faculties[id] = clamped;
    if (this.eventBus) {
      this.eventBus.emit('facultyChanged', {
        facultyId: id,
        value: clamped,
        delta: clamped - previous,
      });
    }
    return clamped;
  }

  /**
   * Adds a clue by id, ignoring duplicates, and emits clueDiscovered.
   * @param {{ id: string }} clue
   * @returns {boolean}
   */
  addClue(clue) {
    if (!clue || typeof clue.id !== 'string' || this.clues.has(clue.id)) {
      return false;
    }
    this.clues.set(clue.id, clue);
    if (this.eventBus) {
      this.eventBus.emit('clueDiscovered', { clue });
    }
    return true;
  }

  /**
   * Checks whether a clue has been discovered.
   * @param {string} id
   * @returns {boolean}
   */
  hasClue(id) {
    return this.clues.has(id);
  }

  /**
   * Returns a discovered clue by id.
   * @param {string} id
   * @returns {any}
   */
  getClue(id) {
    return this.clues.get(id);
  }

  /**
   * Returns an array copy of discovered clues.
   * @returns {any[]}
   */
  getClues() {
    return Array.from(this.clues.values());
  }

  /**
   * Adds a hypothesis and emits hypothesisChanged.
   * @param {any} hypothesis
   * @returns {void}
   */
  addHypothesis(hypothesis) {
    this.hypotheses.push(hypothesis);
    if (this.eventBus) {
      this.eventBus.emit('hypothesisChanged', {
        hypothesis,
        hypotheses: this.getHypotheses(),
      });
    }
  }

  /**
   * Returns a copy of the hypotheses list.
   * @returns {any[]}
   */
  getHypotheses() {
    return [...this.hypotheses];
  }

  /**
   * Returns a copy of the terminal state.
   * @returns {Object}
   */
  getTerminalState() {
    return {
      ...this.terminal,
      transcript: [...this.terminal.transcript],
    };
  }

  /**
   * Merges a partial terminal state update.
   * @param {Object} partial
   * @returns {Object}
   */
  setTerminalState(partial = {}) {
    this.terminal = {
      ...this.terminal,
      ...partial,
    };
    return this.getTerminalState();
  }

  /**
   * Returns a copy of the case state.
   * @returns {Object}
   */
  getCaseState() {
    return {
      ...this.caseState,
      npcs: { ...this.caseState.npcs },
      accusations: [...this.caseState.accusations],
    };
  }

  /**
   * Merges a partial case state update and emits caseStageChanged when the
   * stage changes.
   * @param {Object} partial
   * @returns {Object}
   */
  setCaseState(partial = {}) {
    const previousStage = this.caseState.stage;
    this.caseState = {
      ...this.caseState,
      ...partial,
    };
    if (this.eventBus && this.caseState.stage !== previousStage) {
      this.eventBus.emit('caseStageChanged', {
        stage: this.caseState.stage,
        previousStage,
      });
    }
    return this.getCaseState();
  }

  /**
   * Returns the current Editorial Calibrations count.
   * @returns {number}
   */
  getCalibrations() {
    return this.calibrations;
  }

  /**
   * Grants a positive integer number of Editorial Calibrations.
   * @param {number} amount
   * @returns {boolean}
   */
  grantCalibrations(amount) {
    if (!Number.isInteger(amount) || amount < 1) {
      return false;
    }
    this.calibrations += amount;
    if (this.eventBus) {
      this.eventBus.emit('calibrationGranted', {
        amount,
        total: this.calibrations,
      });
    }
    return true;
  }

  /**
   * Spends one calibration to raise a faculty below 3.
   * @param {string} facultyId
   * @returns {boolean}
   */
  spendCalibration(facultyId) {
    if (
      this.calibrations <= 0 ||
      !FACULTY_IDS.includes(facultyId) ||
      this.getFaculty(facultyId) >= 3
    ) {
      return false;
    }
    this.calibrations -= 1;
    this.adjustFaculty(facultyId, 1);
    if (this.eventBus) {
      this.eventBus.emit('calibrationSpent', {
        facultyId,
        remaining: this.calibrations,
      });
    }
    return true;
  }

  /**
   * Returns the accumulated Method Drift points for a faculty.
   * @param {string} facultyId
   * @returns {number}
   */
  getFacultyDrift(facultyId) {
    return this.facultyDrift[facultyId] ?? 0;
  }

  /**
   * Sets Method Drift points for a known faculty, clamped to a non-negative
   * integer.
   * @param {string} facultyId
   * @param {number} points
   * @returns {number}
   */
  setFacultyDrift(facultyId, points) {
    if (!FACULTY_IDS.includes(facultyId)) {
      return 0;
    }
    const normalized = Number.isFinite(points) ? Math.max(0, Math.floor(points)) : 0;
    this.facultyDrift[facultyId] = normalized;
    return normalized;
  }

  /**
   * Logs a Bad Take and emits badTakeLogged.
   * @param {Object} entry
   * @returns {Object}
   */
  logBadTake(entry = {}) {
    const normalized = {
      facultyId: entry?.facultyId ?? null,
      reason: entry?.reason || 'BAD_TAKE',
      context: entry?.context || null,
      detail: entry?.detail || null,
    };
    this.badTakes.push(normalized);
    if (this.eventBus) {
      this.eventBus.emit('badTakeLogged', { entry: normalized });
    }
    return normalized;
  }

  /**
   * Returns a shallow copy of the Bad Take log.
   * @returns {Object[]}
   */
  getBadTakes() {
    return [...this.badTakes];
  }
}
