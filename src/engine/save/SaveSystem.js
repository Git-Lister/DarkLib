/**
 * SaveSystem is the serialization + localStorage persistence layer for the
 * meta game. It is pure (no Three.js objects) and degrades gracefully when
 * storage is unavailable (tests / SSR). GameState and EpisodeRuntime expose
 * snapshot/restore hooks that this module composes into a single save object.
 */

export const SAVE_KEY_PREFIX = 'darklib:save:v1:';
export const SAVE_VERSION = 1;
export const MANUAL_SLOTS = Object.freeze(['slot1', 'slot2', 'slot3']);
export const AUTO_SLOT = 'auto';
export const ALL_SLOTS = Object.freeze([...MANUAL_SLOTS, AUTO_SLOT]);

function defaultStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function normalizeInteger(value, fallback) {
  return Number.isFinite(value) ? Math.floor(value) : fallback;
}

function normalizeString(value) {
  return typeof value === 'string' ? value : null;
}

function normalizeCaseState(caseState) {
  const source = caseState && typeof caseState === 'object' ? caseState : {};
  const npcs = source.npcs && typeof source.npcs === 'object' ? source.npcs : {};
  const normalizedNpcs = {};
  for (const key of Object.keys(npcs)) {
    const npc = npcs[key] && typeof npcs[key] === 'object' ? npcs[key] : {};
    normalizedNpcs[key] = {
      ...npc,
      disclosed: Array.isArray(npc.disclosed) ? [...npc.disclosed] : [],
    };
  }
  return {
    caseId: source.caseId === undefined ? null : source.caseId,
    stage: normalizeInteger(source.stage, 0),
    npcs: normalizedNpcs,
    accusations: Array.isArray(source.accusations)
      ? source.accusations.map((entry) => ({ ...entry }))
      : [],
    encountersResolved:
      source.encountersResolved && typeof source.encountersResolved === 'object'
        ? { ...source.encountersResolved }
        : {},
  };
}

function normalizeCharacter(character) {
  if (!character || typeof character !== 'object') return null;
  const allocations =
    character.allocations && typeof character.allocations === 'object'
      ? character.allocations
      : {};
  const faculties =
    allocations.faculties && typeof allocations.faculties === 'object'
      ? { ...allocations.faculties }
      : {};
  return {
    allocations: {
      faculties,
      composureMax: allocations.composureMax,
      fortitudeMax: allocations.fortitudeMax,
    },
    presetId:
      character.presetId === undefined ? null : character.presetId,
    createdAt:
      typeof character.createdAt === 'string' ? character.createdAt : null,
  };
}

/**
 * Normalizes a raw GameState snapshot into a known, safe shape. Unknown fields
 * are dropped; missing fields fall back to sensible defaults.
 * @param {Object} gs
 * @returns {Object}
 */
export function normalizeGameState(gs) {
  const source = gs && typeof gs === 'object' ? gs : {};
  return {
    lives: normalizeInteger(source.lives, 3),
    composureMax: normalizeInteger(source.composureMax, 3),
    maxLives: normalizeInteger(source.maxLives, 3),
    initialLives: normalizeInteger(source.initialLives, 3),
    fortitude: normalizeInteger(source.fortitude, 3),
    fortitudeMax: normalizeInteger(source.fortitudeMax, 3),
    faculties:
      source.faculties && typeof source.faculties === 'object'
        ? { ...source.faculties }
        : {},
    facultyDrift:
      source.facultyDrift && typeof source.facultyDrift === 'object'
        ? { ...source.facultyDrift }
        : {},
    calibrations: normalizeInteger(source.calibrations, 0),
    badTakes: Array.isArray(source.badTakes)
      ? source.badTakes.map((entry) => ({ ...entry }))
      : [],
    inventory: Array.isArray(source.inventory) ? [...source.inventory] : [],
    solvedPuzzles: Array.isArray(source.solvedPuzzles)
      ? [...source.solvedPuzzles]
      : [],
    currentNodeId: normalizeString(source.currentNodeId),
    clues: Array.isArray(source.clues)
      ? source.clues.map((clue) => ({
          ...(clue && typeof clue === 'object' ? clue : {}),
          tags: Array.isArray(clue && clue.tags) ? [...clue.tags] : [],
          links: Array.isArray(clue && clue.links) ? [...clue.links] : [],
        }))
      : [],
    hypotheses: Array.isArray(source.hypotheses)
      ? source.hypotheses.map((entry) => ({ ...entry }))
      : [],
    terminal: normalizeTerminal(source.terminal),
    caseState: normalizeCaseState(source.caseState),
    flags: source.flags && typeof source.flags === 'object' ? { ...source.flags } : {},
    character: normalizeCharacter(source.character),
    experience: normalizeInteger(source.experience, 0),
    level: normalizeInteger(source.level, 1),
    perkPoints: normalizeInteger(source.perkPoints, 0),
    perks: Array.isArray(source.perks) ? [...source.perks] : [],
  };
}

function normalizeTerminal(terminal) {
  const source = terminal && typeof terminal === 'object' ? terminal : {};
  return {
    coherence: source.coherence === undefined ? 3 : source.coherence,
    mode: source.mode === undefined ? 'DETERMINISTIC' : source.mode,
    dominantBias: source.dominantBias === undefined ? null : source.dominantBias,
    transcript: Array.isArray(source.transcript) ? [...source.transcript] : [],
  };
}

/**
 * Builds a plain-object save snapshot from the live game objects.
 * @param {{
 *   gameState?: import('../state/GameState.js').default|null,
 *   episodeRuntime?: import('../episode/EpisodeRuntime.js').default|null,
 *   sceneMeta?: Object|null,
 *   tutorial?: Object|null
 * }} [params]
 * @returns {Object}
 */
export function serializeGame({ gameState = null, episodeRuntime = null, sceneMeta = null, tutorial = null } = {}) {
  const gs =
    gameState && typeof gameState.toSnapshot === 'function'
      ? gameState.toSnapshot()
      : {};

  const caseState = gs.caseState || {};
  const seed =
    episodeRuntime && typeof episodeRuntime.getSeed === 'function'
      ? episodeRuntime.getSeed()
      : null;
  const episodeStage = normalizeInteger(caseState.stage, 0);
  const caseId = caseState.caseId === undefined ? null : caseState.caseId;

  const resolvedTutorial = tutorial || {
    complete: Boolean(
      (Array.isArray(gs.inventory) && gs.inventory.includes('library_card')) ||
        (Array.isArray(gs.clues) &&
          gs.clues.some((clue) => clue && clue.id === 'clue_library_card')) ||
        (Number.isInteger(episodeStage) && episodeStage >= 1)
    ),
    libraryCard: Boolean(
      Array.isArray(gs.inventory) && gs.inventory.includes('library_card')
    ),
  };

  return {
    version: SAVE_VERSION,
    timestamp: Date.now(),
    caseId,
    seed,
    episodeStage,
    gameState: gs,
    sceneMeta: sceneMeta || {
      scene: 'map',
      roomId: null,
      currentNodeId: null,
      player: { x: 0, z: 10.5 },
    },
    tutorial: {
      complete: Boolean(resolvedTutorial.complete),
      libraryCard: Boolean(resolvedTutorial.libraryCard),
    },
  };
}

/**
 * Validates and normalizes a raw (parsed) save snapshot, dropping unknown
 * fields and filling safe defaults. Returns null for non-object input.
 * @param {Object} snapshot
 * @returns {Object|null}
 */
export function deserializeGame(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return null;

  const gs =
    snapshot.gameState && typeof snapshot.gameState === 'object'
      ? snapshot.gameState
      : {};
  const caseState =
    gs.caseState && typeof gs.caseState === 'object' ? gs.caseState : {};
  const sceneMeta =
    snapshot.sceneMeta && typeof snapshot.sceneMeta === 'object'
      ? snapshot.sceneMeta
      : {};
  const player =
    sceneMeta.player && typeof sceneMeta.player === 'object'
      ? sceneMeta.player
      : {};
  const tutorial =
    snapshot.tutorial && typeof snapshot.tutorial === 'object'
      ? snapshot.tutorial
      : {};

  return {
    version: normalizeInteger(snapshot.version, SAVE_VERSION),
    timestamp: normalizeInteger(snapshot.timestamp, Date.now()),
    caseId:
      typeof snapshot.caseId === 'string'
        ? snapshot.caseId
        : caseState.caseId === undefined
          ? null
          : caseState.caseId,
    seed: Number.isInteger(snapshot.seed) ? snapshot.seed : null,
    episodeStage: Number.isInteger(snapshot.episodeStage)
      ? snapshot.episodeStage
      : normalizeInteger(caseState.stage, 0),
    gameState: normalizeGameState(gs),
    sceneMeta: {
      scene: sceneMeta.scene === 'interior' ? 'interior' : 'map',
      roomId: normalizeString(sceneMeta.roomId),
      currentNodeId: normalizeString(sceneMeta.currentNodeId),
      player: {
        x: Number.isFinite(player.x) ? player.x : 0,
        z: Number.isFinite(player.z) ? player.z : 10.5,
      },
    },
    tutorial: {
      complete: Boolean(tutorial.complete),
      libraryCard: Boolean(tutorial.libraryCard),
    },
  };
}

function keyFor(slot) {
  return `${SAVE_KEY_PREFIX}${slot}`;
}

/**
 * Lists all save slots (3 manual + auto) with their metadata and `isEmpty`.
 * @param {Storage|null} [storage]
 * @returns {Array<{slot: string, timestamp: number|null, caseId: string|null, stage: number|null, composure: number|null, fortitude: number|null, seed: number|null, isEmpty: boolean}>}
 */
export function listSaves(storage = defaultStorage()) {
  const target = storage || defaultStorage();
  if (!target) return ALL_SLOTS.map((slot) => emptySlotEntry(slot));

  return ALL_SLOTS.map((slot) => {
    const result = loadSlot(slot, target);
    const snapshot = result.ok ? result.snapshot : null;
    if (!snapshot) return emptySlotEntry(slot);
    const gs = snapshot.gameState || {};
    return {
      slot,
      timestamp: snapshot.timestamp,
      caseId: snapshot.caseId,
      stage: snapshot.episodeStage,
      composure: gs.lives,
      fortitude: gs.fortitude,
      seed: snapshot.seed,
      isEmpty: false,
    };
  });
}

function emptySlotEntry(slot) {
  return {
    slot,
    timestamp: null,
    caseId: null,
    stage: null,
    composure: null,
    fortitude: null,
    seed: null,
    isEmpty: true,
  };
}

/**
 * Writes a snapshot to a slot. Never throws; returns `{ ok, error? }`.
 * @param {string} slot
 * @param {Object} snapshot
 * @param {Storage|null} [storage]
 * @returns {{ ok: boolean, error?: string }}
 */
export function saveSlot(slot, snapshot, storage = defaultStorage()) {
  const target = storage || defaultStorage();
  if (!target) return { ok: false, error: 'STORAGE_UNAVAILABLE' };
  try {
    target.setItem(keyFor(slot), JSON.stringify(snapshot));
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error && error.message ? error.message : 'SAVE_FAILED' };
  }
}

/**
 * Reads and validates a slot. Never throws; `snapshot` is null for empty.
 * @param {string} slot
 * @param {Storage|null} [storage]
 * @returns {{ ok: boolean, snapshot?: Object|null, error?: string }}
 */
export function loadSlot(slot, storage = defaultStorage()) {
  const target = storage || defaultStorage();
  if (!target) return { ok: false, snapshot: null, error: 'STORAGE_UNAVAILABLE' };
  try {
    const raw = target.getItem(keyFor(slot));
    if (!raw) return { ok: true, snapshot: null };
    const parsed = JSON.parse(raw);
    const snapshot = deserializeGame(parsed);
    if (!snapshot) return { ok: false, snapshot: null, error: 'CORRUPT SAVE' };
    return { ok: true, snapshot };
  } catch (error) {
    return {
      ok: false,
      snapshot: null,
      error: error && error.message ? error.message : 'CORRUPT SAVE',
    };
  }
}

/**
 * Deletes a slot. Never throws.
 * @param {string} slot
 * @param {Storage|null} [storage]
 * @returns {{ ok: boolean, error?: string }}
 */
export function deleteSlot(slot, storage = defaultStorage()) {
  const target = storage || defaultStorage();
  if (!target) return { ok: false, error: 'STORAGE_UNAVAILABLE' };
  try {
    target.removeItem(keyFor(slot));
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error && error.message ? error.message : 'DELETE_FAILED' };
  }
}

/**
 * Writes the auto-save slot.
 * @param {Object} snapshot
 * @param {Storage|null} [storage]
 * @returns {{ ok: boolean, error?: string }}
 */
export function saveAuto(snapshot, storage = defaultStorage()) {
  return saveSlot(AUTO_SLOT, snapshot, storage);
}

/**
 * Reads the auto-save slot.
 * @param {Storage|null} [storage]
 * @returns {{ ok: boolean, snapshot?: Object|null, error?: string }}
 */
export function loadAuto(storage = defaultStorage()) {
  return loadSlot(AUTO_SLOT, storage);
}

/**
 * Returns the most recent non-empty save snapshot, or null.
 * @param {Storage|null} [storage]
 * @returns {Object|null}
 */
export function getLatestSave(storage = defaultStorage()) {
  const target = storage || defaultStorage();
  if (!target) return null;
  const saves = listSaves(target).filter((save) => !save.isEmpty);
  if (saves.length === 0) return null;
  saves.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  const result = loadSlot(saves[0].slot, target);
  return result.ok ? result.snapshot : null;
}

export default {
  SAVE_KEY_PREFIX,
  SAVE_VERSION,
  MANUAL_SLOTS,
  AUTO_SLOT,
  ALL_SLOTS,
  serializeGame,
  deserializeGame,
  normalizeGameState,
  listSaves,
  saveSlot,
  loadSlot,
  deleteSlot,
  saveAuto,
  loadAuto,
  getLatestSave,
};
