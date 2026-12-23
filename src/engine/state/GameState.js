import { FACULTY_IDS } from '../mystery/Faculties.js';
import { LEVEL_THRESHOLDS } from '../progression/Experience.js';
import { getPerk, computeFacultyModifiers } from '../progression/Perks.js';

/**
 * GameState holds the transient state of a DarkLib session: lives, solved
 * puzzles, and the current campus node, plus the mystery-layer faculties,
 * clues, hypotheses, terminal and case state. It publishes domain events
 * through the injected EventBus.
 *
 * @typedef {Object} GameStateConfig
 * @property {number} maxLives - maximum lives/composure ceiling (default 3)
 * @property {number} initialLives - starting lives (default 3)
 * @property {number} composureMax - composure ceiling, 1-6 (default 3)
 * @property {number} fortitudeMax - fortitude ceiling (default 3)
 * @property {number} fortitude - starting fortitude (default fortitudeMax)
 */

function clampComposureMax(value) {
  const numeric = Number.isFinite(value) ? Math.floor(value) : 3;
  return Math.max(1, Math.min(6, numeric));
}

function clampFortitudeMax(value) {
  const numeric = Number.isFinite(value) ? Math.floor(value) : 3;
  return Math.max(1, Math.min(6, numeric));
}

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
    this.composureMax = clampComposureMax(
      config.composureMax ?? config.maxLives ?? 3
    );
    this.maxLives = this.composureMax;
    this.initialLives = config.initialLives ?? 3;
    this.lives = Math.max(0, Math.min(this.composureMax, this.initialLives));
    this.fortitudeMax = clampFortitudeMax(config.fortitudeMax ?? 3);
    this.fortitude = Math.max(
      0,
      Math.min(
        this.fortitudeMax,
        Number.isFinite(config.fortitude) ? Math.floor(config.fortitude) : this.fortitudeMax
      )
    );
    this.character = null;
    this.flags = {};
    this.zoneLayout = [];
    this.experience = 0;
    this.level = 1;
    this.perkPoints = 0;
    this.perks = [];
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
      encountersResolved: {},
    };
    this.calibrations = 0;
    this.facultyDrift = Object.fromEntries(FACULTY_IDS.map((id) => [id, 0]));
    this.badTakes = [];
  }

  /**
   * Returns the current lives/composure count.
   * @returns {number}
   */
  getLives() {
    return Math.min(this.lives, this.composureMax);
  }

  /**
   * Sets lives/composure to a value clamped to 0..composureMax and emits
   * livesChanged. Directly setting 0 from a positive value emits gameOver
   * (retained for compatibility); decrementLives() emits fainted instead.
   * @param {number} value
   * @returns {void}
   */
  setLives(value) {
    const previousLives = this.lives;
    const numeric = Number.isFinite(value) ? Math.floor(value) : 0;
    this.lives = Math.max(0, Math.min(this.composureMax, numeric));
    if (this.eventBus) {
      this.eventBus.emit('livesChanged', { lives: this.lives });
    }
    if (this.lives === 0 && previousLives > 0 && this.eventBus) {
      this.eventBus.emit('gameOver', null);
    }
  }

  /**
   * Decrements lives/composure by one and emits livesChanged. Reaching 0
   * emits fainted instead of gameOver (faint reset preserves progress).
   * @returns {void}
   */
  decrementLives() {
    const previousLives = this.lives;
    const numeric = this.lives - 1;
    this.lives = Math.max(0, Math.min(this.composureMax, numeric));
    if (this.eventBus) {
      this.eventBus.emit('livesChanged', { lives: this.lives });
    }
    if (this.lives === 0 && previousLives > 0 && this.eventBus) {
      this.eventBus.emit('fainted', {});
    }
  }

  /**
   * Restores lives/composure to the composure ceiling for retry/faint reset
   * and emits livesChanged.
   * @returns {void}
   */
  resetLives() {
    this.setLives(this.composureMax);
  }

  /**
   * Returns the composure ceiling.
   * @returns {number}
   */
  getComposureMax() {
    return this.composureMax;
  }

  /**
   * Sets the composure ceiling clamped to 1..6, clamping current lives if
   * needed, and emits composureMaxChanged.
   * @param {number} value
   * @returns {number}
   */
  setComposureMax(value) {
    const clamped = clampComposureMax(value);
    this.composureMax = clamped;
    this.maxLives = clamped;
    if (this.lives > clamped) {
      this.lives = clamped;
      if (this.eventBus) {
        this.eventBus.emit('livesChanged', { lives: this.lives });
      }
    }
    if (this.eventBus) {
      this.eventBus.emit('composureMaxChanged', { value: clamped });
    }
    return clamped;
  }

  /**
   * Returns the current fortitude.
   * @returns {number}
   */
  getFortitude() {
    return this.fortitude;
  }

  /**
   * Returns the fortitude ceiling.
   * @returns {number}
   */
  getFortitudeMax() {
    return this.fortitudeMax;
  }

  /**
   * Sets the fortitude ceiling clamped to 1..6.
   * @param {number} value
   * @returns {number}
   */
  setFortitudeMax(value) {
    const clamped = clampFortitudeMax(value);
    this.fortitudeMax = clamped;
    if (this.fortitude > clamped) {
      this.fortitude = clamped;
    }
    return clamped;
  }

  /**
   * Sets fortitude clamped to 0..fortitudeMax and emits fortitudeChanged.
   * @param {number} value
   * @returns {number}
   */
  setFortitude(value) {
    const numeric = Number.isFinite(value) ? Math.floor(value) : 0;
    this.fortitude = Math.max(0, Math.min(this.fortitudeMax, numeric));
    if (this.eventBus) {
      this.eventBus.emit('fortitudeChanged', {
        value: this.fortitude,
        max: this.fortitudeMax,
      });
    }
    return this.fortitude;
  }

  /**
   * Adjusts fortitude by delta, clamped to 0..fortitudeMax. Emits
   * fortitudeChanged and, when reaching 0, gameOver.
   * @param {number} delta
   * @returns {{ value: number, gameOver: boolean }}
   */
  adjustFortitude(delta) {
    const previous = this.fortitude;
    const numericDelta = Number.isFinite(delta) ? delta : 0;
    const next = Math.max(
      0,
      Math.min(this.fortitudeMax, Math.floor(previous + numericDelta))
    );
    this.fortitude = next;
    if (this.eventBus) {
      this.eventBus.emit('fortitudeChanged', {
        value: this.fortitude,
        max: this.fortitudeMax,
      });
    }
    const gameOver = this.fortitude <= 0;
    if (gameOver && previous > 0 && this.eventBus) {
      this.eventBus.emit('gameOver', null);
    }
    return { value: this.fortitude, gameOver };
  }

  /**
   * Applies a character creation allocation: sets faculties, composure max
   * (and fills composure), fortitude max (and fills fortitude), stores the
   * character snapshot and emits characterCreated.
   * @param {Object} character
   * @returns {Object|null}
   */
  applyCharacter(character) {
    if (!character || typeof character !== 'object') return null;
    const allocations =
      character.allocations && typeof character.allocations === 'object'
        ? character.allocations
        : character;
    const facultySource =
      allocations.faculties && typeof allocations.faculties === 'object'
        ? allocations.faculties
        : allocations;

    for (const id of FACULTY_IDS) {
      const raw = facultySource[id];
      const clamped = Number.isFinite(raw)
        ? Math.max(0, Math.min(3, Math.floor(raw)))
        : 1;
      this.setFaculty(id, clamped);
    }

    const composureMax = Number.isFinite(allocations.composureMax)
      ? allocations.composureMax
      : this.composureMax;
    this.setComposureMax(composureMax);
    this.setLives(this.composureMax);

    const fortitudeMax = Number.isFinite(allocations.fortitudeMax)
      ? allocations.fortitudeMax
      : this.fortitudeMax;
    this.setFortitudeMax(fortitudeMax);
    this.setFortitude(this.fortitudeMax);

    this.character = {
      allocations: {
        faculties: Object.fromEntries(
          FACULTY_IDS.map((id) => [id, this.faculties[id]])
        ),
        composureMax: this.composureMax,
        fortitudeMax: this.fortitudeMax,
      },
      presetId:
        character.presetId === undefined ? null : character.presetId,
      createdAt:
        typeof character.createdAt === 'string' && character.createdAt
          ? character.createdAt
          : new Date().toISOString(),
    };

    const snapshot = this.getCharacter();
    if (this.eventBus) {
      this.eventBus.emit('characterCreated', { character: snapshot });
    }
    return snapshot;
  }

  /**
   * Returns a copy of the created character snapshot, or null.
   * @returns {Object|null}
   */
  getCharacter() {
    if (!this.character) return null;
    return {
      ...this.character,
      allocations: {
        faculties: { ...this.character.allocations.faculties },
        composureMax: this.character.allocations.composureMax,
        fortitudeMax: this.character.allocations.fortitudeMax,
      },
    };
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
      encountersResolved: { ...(this.caseState.encountersResolved || {}) },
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
   * Returns the episode zone layout (rooms, faculties, roles, encounters)
   * assigned by the runtime during shuffle.
   * @returns {Array<Object>}
   */
  getZoneLayout() {
    return this.zoneLayout.map((zone) => ({
      ...zone,
      encounters: Array.isArray(zone.encounters)
        ? zone.encounters.map((encounter) => ({ ...encounter }))
        : [],
    }));
  }

  /**
   * Stores the episode zone layout assigned by the runtime.
   * @param {Array<Object>} layout
   * @returns {void}
   */
  setZoneLayout(layout) {
    this.zoneLayout = Array.isArray(layout)
      ? layout.map((zone) => ({
          ...zone,
          encounters: Array.isArray(zone.encounters)
            ? zone.encounters.map((encounter) => ({ ...encounter }))
            : [],
        }))
      : [];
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
   * Returns the accumulated experience points.
   * @returns {number}
   */
  getExperience() {
    return this.experience;
  }

  /**
   * Returns the current level (1-based).
   * @returns {number}
   */
  getLevel() {
    return this.level;
  }

  /**
   * Returns the current unspent perk points.
   * @returns {number}
   */
  getPerkPoints() {
    return this.perkPoints;
  }

  /**
   * Returns a copy of the owned perk ids.
   * @returns {string[]}
   */
  getPerks() {
    return [...this.perks];
  }

  /**
   * Adds a positive integer amount of experience and applies any level-ups.
   * Each level-up grants one Editorial Calibration and one Perk Point and
   * emits `levelUp`; a single `experienceChanged` is emitted after the loop.
   * @param {number} amount
   * @returns {{ experience: number, level: number, levelsGained: number }}
   */
  addExperience(amount) {
    if (!Number.isInteger(amount) || amount < 1) {
      return { experience: this.experience, level: this.level, levelsGained: 0 };
    }

    this.experience += amount;
    let levelsGained = 0;

    while (
      this.level < LEVEL_THRESHOLDS.length &&
      this.experience >= LEVEL_THRESHOLDS[this.level]
    ) {
      this.level += 1;
      levelsGained += 1;
      this.grantCalibrations(1);
      this.perkPoints += 1;
      if (this.eventBus) {
        this.eventBus.emit('levelUp', {
          level: this.level,
          xp: this.experience,
          calibrationGranted: 1,
          perkPointsGranted: 1,
        });
      }
    }

    if (this.eventBus) {
      this.eventBus.emit('experienceChanged', {
        experience: this.experience,
        level: this.level,
      });
    }
    return { experience: this.experience, level: this.level, levelsGained };
  }

  /**
   * Spends a perk point to unlock a perk.
   * @param {string} perkId
   * @returns {{ ok: boolean, perkPoints?: number, error?: string }}
   */
  addPerk(perkId) {
    const perk = getPerk(perkId);
    if (!perk) {
      return { ok: false, error: 'UNKNOWN_PERK' };
    }
    if (this.perks.includes(perkId)) {
      return { ok: false, error: 'ALREADY_OWNED' };
    }
    if (this.perkPoints <= 0) {
      return { ok: false, error: 'NO_PERK_POINTS' };
    }
    this.perkPoints -= 1;
    this.perks.push(perkId);
    if (this.eventBus) {
      this.eventBus.emit('perkSelected', {
        perkId,
        perk,
        perkPoints: this.perkPoints,
      });
    }
    return { ok: true, perkPoints: this.perkPoints };
  }

  /**
   * Returns the total boon/detractor delta for a faculty from owned perks.
   * @param {string} facultyId
   * @returns {number}
   */
  getFacultyModifiers(facultyId) {
    return computeFacultyModifiers(this.perks)[facultyId] || 0;
  }

  /**
   * Returns the effective faculty value (base + perk modifiers), clamped 0..4.
   * @param {string} facultyId
   * @returns {number}
   */
  getEffectiveFaculty(facultyId) {
    const base = this.getFaculty(facultyId) ?? 0;
    const modifier = this.getFacultyModifiers(facultyId);
    return Math.max(0, Math.min(4, base + modifier));
  }

  /**
   * Returns an object of all effective faculty values.
   * @returns {Object<string, number>}
   */
  getEffectiveFaculties() {
    return Object.fromEntries(
      FACULTY_IDS.map((id) => [id, this.getEffectiveFaculty(id)])
    );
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

  /**
   * Serializes the full transient session state to a plain object suitable
   * for JSON persistence. All collections and maps are copied so the snapshot
   * can be mutated independently of the live state.
   * @returns {Object}
   */
  toSnapshot() {
    return {
      lives: this.lives,
      composureMax: this.composureMax,
      maxLives: this.maxLives,
      initialLives: this.initialLives,
      fortitude: this.fortitude,
      fortitudeMax: this.fortitudeMax,
      faculties: { ...this.faculties },
      facultyDrift: { ...this.facultyDrift },
      calibrations: this.calibrations,
      badTakes: this.badTakes.map((entry) => ({ ...entry })),
      inventory: [...this.inventory],
      solvedPuzzles: Array.from(this.solvedPuzzles),
      currentNodeId: this.currentNodeId,
      clues: this.getClues().map((clue) => ({
        ...clue,
        tags: Array.isArray(clue.tags) ? [...clue.tags] : [],
        links: Array.isArray(clue.links) ? [...clue.links] : [],
      })),
      hypotheses: this.getHypotheses().map((entry) => ({ ...entry })),
      terminal: this.getTerminalState(),
      caseState: this.getCaseState(),
      flags: { ...this.flags },
      character: this.getCharacter(),
      experience: this.experience,
      level: this.level,
      perkPoints: this.perkPoints,
      perks: [...this.perks],
    };
  }

  /**
   * Restores session state from a snapshot (either the nested `{ gameState }`
   * shape produced by SaveSystem, or the flat GameState shape directly).
   * Restores fields directly to avoid re-triggering gameOver/fainted side
   * effects, then emits a single `snapshotRestored` event for observers.
   * @param {Object} snapshot
   * @returns {GameState}
   */
  restoreSnapshot(snapshot) {
    if (!snapshot || typeof snapshot !== 'object') return this;

    const gs =
      snapshot.gameState && typeof snapshot.gameState === 'object'
        ? snapshot.gameState
        : snapshot;

    this.composureMax = clampComposureMax(gs.composureMax ?? this.composureMax);
    this.maxLives = this.composureMax;
    this.initialLives = Math.max(0, Math.floor(gs.initialLives ?? this.initialLives));
    this.lives = Math.max(
      0,
      Math.min(this.composureMax, Math.floor(gs.lives ?? this.composureMax))
    );
    this.fortitudeMax = clampFortitudeMax(gs.fortitudeMax ?? this.fortitudeMax);
    this.fortitude = Math.max(
      0,
      Math.min(this.fortitudeMax, Math.floor(gs.fortitude ?? this.fortitudeMax))
    );

    this.faculties = Object.fromEntries(FACULTY_IDS.map((id) => [id, 1]));
    if (gs.faculties && typeof gs.faculties === 'object') {
      for (const id of FACULTY_IDS) {
        const raw = gs.faculties[id];
        if (Number.isFinite(raw)) {
          this.faculties[id] = Math.max(0, Math.min(3, Math.floor(raw)));
        }
      }
    }

    this.facultyDrift = Object.fromEntries(FACULTY_IDS.map((id) => [id, 0]));
    if (gs.facultyDrift && typeof gs.facultyDrift === 'object') {
      for (const id of FACULTY_IDS) {
        const raw = gs.facultyDrift[id];
        if (Number.isFinite(raw)) {
          this.facultyDrift[id] = Math.max(0, Math.floor(raw));
        }
      }
    }

    this.calibrations = Math.max(
      0,
      Math.floor(gs.calibrations ?? 0)
    );
    this.badTakes = Array.isArray(gs.badTakes)
      ? gs.badTakes.map((entry) => ({ ...entry }))
      : [];

    this.inventory = Array.isArray(gs.inventory) ? [...gs.inventory] : [];
    this.solvedPuzzles = new Set(
      Array.isArray(gs.solvedPuzzles) ? gs.solvedPuzzles : []
    );
    this.currentNodeId =
      typeof gs.currentNodeId === 'string' ? gs.currentNodeId : null;

    this.clues = new Map();
    if (Array.isArray(gs.clues)) {
      for (const clue of gs.clues) {
        if (clue && typeof clue.id === 'string') {
          this.clues.set(clue.id, { ...clue });
        }
      }
    }

    this.hypotheses = Array.isArray(gs.hypotheses)
      ? gs.hypotheses.map((entry) => ({ ...entry }))
      : [];

    if (gs.terminal && typeof gs.terminal === 'object') {
      this.terminal = {
        coherence: gs.terminal.coherence === undefined ? 3 : gs.terminal.coherence,
        mode: gs.terminal.mode === undefined ? 'DETERMINISTIC' : gs.terminal.mode,
        dominantBias:
          gs.terminal.dominantBias === undefined
            ? null
            : gs.terminal.dominantBias,
        transcript: Array.isArray(gs.terminal.transcript)
          ? [...gs.terminal.transcript]
          : [],
      };
    }

    if (gs.caseState && typeof gs.caseState === 'object') {
      const npcs = gs.caseState.npcs && typeof gs.caseState.npcs === 'object'
        ? gs.caseState.npcs
        : {};
      const normalizedNpcs = {};
      for (const role of Object.keys(npcs)) {
        const npc = npcs[role] && typeof npcs[role] === 'object' ? npcs[role] : {};
        normalizedNpcs[role] = {
          ...npc,
          disclosed: Array.isArray(npc.disclosed) ? [...npc.disclosed] : [],
        };
      }
      this.caseState = {
        caseId: gs.caseState.caseId === undefined ? null : gs.caseState.caseId,
        stage: Math.max(0, Math.floor(gs.caseState.stage ?? 0)),
        npcs: normalizedNpcs,
        accusations: Array.isArray(gs.caseState.accusations)
          ? gs.caseState.accusations.map((entry) => ({ ...entry }))
          : [],
        encountersResolved:
          gs.caseState.encountersResolved &&
          typeof gs.caseState.encountersResolved === 'object'
            ? { ...gs.caseState.encountersResolved }
            : {},
      };
    }

    this.flags =
      gs.flags && typeof gs.flags === 'object' ? { ...gs.flags } : {};

    this.experience = Number.isFinite(gs.experience)
      ? Math.max(0, Math.floor(gs.experience))
      : 0;
    this.level = Number.isFinite(gs.level)
      ? Math.max(1, Math.min(LEVEL_THRESHOLDS.length, Math.floor(gs.level)))
      : 1;
    this.perkPoints = Number.isFinite(gs.perkPoints)
      ? Math.max(0, Math.floor(gs.perkPoints))
      : 0;
    this.perks = Array.isArray(gs.perks)
      ? gs.perks.filter((perkId) => Boolean(getPerk(perkId)))
      : [];

    this.character =
      gs.character && typeof gs.character === 'object'
        ? {
            allocations: {
              faculties:
                gs.character.allocations &&
                gs.character.allocations.faculties &&
                typeof gs.character.allocations.faculties === 'object'
                  ? { ...gs.character.allocations.faculties }
                  : {},
              composureMax:
                gs.character.allocations &&
                gs.character.allocations.composureMax !== undefined
                  ? gs.character.allocations.composureMax
                  : this.composureMax,
              fortitudeMax:
                gs.character.allocations &&
                gs.character.allocations.fortitudeMax !== undefined
                  ? gs.character.allocations.fortitudeMax
                  : this.fortitudeMax,
            },
            presetId:
              gs.character.presetId === undefined
                ? null
                : gs.character.presetId,
            createdAt:
              typeof gs.character.createdAt === 'string'
                ? gs.character.createdAt
                : null,
          }
        : null;

    if (this.eventBus) {
      this.eventBus.emit('snapshotRestored', {});
    }

    return this;
  }
}
