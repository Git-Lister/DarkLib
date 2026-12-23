import { describe, it, expect, beforeEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import EpisodeRuntime from '../src/engine/episode/EpisodeRuntime.js';
import { buildCharacter } from '../src/engine/creation/CharacterCreation.js';
import {
  SAVE_KEY_PREFIX,
  AUTO_SLOT,
  serializeGame,
  deserializeGame,
  listSaves,
  saveSlot,
  loadSlot,
  deleteSlot,
  saveAuto,
  loadAuto,
  getLatestSave,
} from '../src/engine/save/SaveSystem.js';

function createMockStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    _size: () => map.size,
  };
}

function rawSnapshot(timestamp, stage = 0, composure = 3, fortitude = 3) {
  return {
    version: 1,
    timestamp,
    caseId: 'darklib-state-of-the-art',
    seed: 5,
    episodeStage: stage,
    gameState: {
      lives: composure,
      composureMax: 3,
      maxLives: 3,
      initialLives: 3,
      fortitude,
      fortitudeMax: 3,
      faculties: {},
      facultyDrift: {},
      calibrations: 0,
      badTakes: [],
      inventory: [],
      solvedPuzzles: [],
      currentNodeId: null,
      clues: [],
      hypotheses: [],
      terminal: { mode: 'DETERMINISTIC', transcript: [] },
      caseState: {
        caseId: 'darklib-state-of-the-art',
        stage,
        npcs: {},
        accusations: [],
      },
      flags: {},
      character: null,
    },
    sceneMeta: {
      scene: 'map',
      roomId: null,
      currentNodeId: null,
      player: { x: 0, z: 10.5 },
    },
    tutorial: { complete: false, libraryCard: false },
  };
}

describe('SaveSystem serialization', () => {
  let eventBus;
  let gameState;
  let runtime;

  beforeEach(() => {
    eventBus = new EventBus();
    gameState = new GameState(eventBus);
    runtime = new EpisodeRuntime(eventBus, gameState);
    runtime.init({ seed: 42 });
  });

  it('round-trips GameState fields, seed, stage, sceneMeta and tutorial', () => {
    gameState.applyCharacter(buildCharacter({ preset: 'bureaucrat' }));
    gameState.addClue({
      id: 'clue_x',
      title: 'Stacks Whisper',
      detail: 'detail',
      tags: ['observation'],
      links: ['clue_y'],
    });
    gameState.addToInventory('library_card');
    gameState.addHypothesis({ id: 'h1', title: 'Hypothesis' });
    gameState.setFortitude(1);
    gameState.grantCalibrations(2);
    gameState.markSolved('puzzle-a');
    gameState.setCaseState({
      npcs: { culprit: { name: 'c', trust: 2, disclosed: ['culprit_rota'] } },
      accusations: [{ reason: 'WRONG_SUSPECT' }],
    });

    const snapshot = serializeGame({
      gameState,
      episodeRuntime: runtime,
      sceneMeta: {
        scene: 'interior',
        roomId: 'stacks',
        currentNodeId: 'stacks',
        player: { x: 1.5, z: -3 },
      },
    });

    expect(snapshot.version).toBe(1);
    expect(snapshot.seed).toBe(42);
    expect(snapshot.caseId).toBe('darklib-state-of-the-art');
    expect(snapshot.episodeStage).toBe(0);
    expect(snapshot.sceneMeta.scene).toBe('interior');
    expect(snapshot.sceneMeta.roomId).toBe('stacks');
    expect(snapshot.tutorial).toEqual({ complete: true, libraryCard: true });

    const restored = deserializeGame(JSON.parse(JSON.stringify(snapshot)));
    expect(restored.seed).toBe(42);
    expect(restored.episodeStage).toBe(0);
    expect(restored.sceneMeta.player).toEqual({ x: 1.5, z: -3 });
    expect(restored.tutorial).toEqual({ complete: true, libraryCard: true });

    const gs = restored.gameState;
    expect(gs.fortitude).toBe(1);
    expect(gs.fortitudeMax).toBe(2); // bureaucrat fortitudeMax
    expect(gs.lives).toBe(4); // bureaucrat composureMax
    expect(gs.composureMax).toBe(4);
    expect(gs.calibrations).toBe(2);
    expect(gs.solvedPuzzles).toContain('puzzle-a');
    expect(gs.inventory).toContain('library_card');
    expect(gs.hypotheses).toHaveLength(1);
    expect(gs.clues).toHaveLength(1);
    expect(gs.clues[0].id).toBe('clue_x');
    expect(gs.caseState.npcs.culprit.disclosed).toContain('culprit_rota');
    expect(gs.character.presetId).toBe('bureaucrat');
    expect(gs.character.allocations.composureMax).toBe(4);
  });

  it('restores into a fresh GameState via restoreSnapshot', () => {
    gameState.applyCharacter(buildCharacter({ preset: 'investigator' }));
    gameState.addClue({ id: 'clue_a', title: 'A' });
    gameState.addToInventory('library_card');
    gameState.setFortitude(2);
    gameState.setCaseState({ stage: 2, npcs: { witness: { disclosed: ['witness_whisper'] } } });

    const snapshot = serializeGame({
      gameState,
      episodeRuntime: runtime,
      sceneMeta: { scene: 'map', roomId: null, currentNodeId: 'library', player: { x: 0, z: 9 } },
    });

    const freshEventBus = new EventBus();
    const fresh = new GameState(freshEventBus);
    fresh.restoreSnapshot(snapshot.gameState);

    expect(fresh.getCharacter().presetId).toBe('investigator');
    expect(fresh.getFortitude()).toBe(2);
    expect(fresh.getComposureMax()).toBe(3);
    expect(fresh.getLives()).toBe(3);
    expect(fresh.hasClue('clue_a')).toBe(true);
    expect(fresh.hasItem('library_card')).toBe(true);
    expect(fresh.getCaseState().stage).toBe(2);
    expect(fresh.getCaseState().npcs.witness.disclosed).toContain('witness_whisper');
  });

  it('deserializeGame ignores unknown fields and normalizes defaults', () => {
    const restored = deserializeGame({
      version: 1,
      timestamp: 123,
      caseId: 'case',
      seed: 9,
      episodeStage: 2,
      gameState: { lives: 2, unknownField: 'drop me' },
      sceneMeta: { scene: 'weird' },
      tutorial: { complete: true },
      extra: 'ignored',
    });
    expect(restored.seed).toBe(9);
    expect(restored.episodeStage).toBe(2);
    expect(restored.sceneMeta.scene).toBe('map');
    expect(restored.gameState.lives).toBe(2);
    expect(restored.gameState.composureMax).toBe(3);
    expect(restored.tutorial.complete).toBe(true);
    expect(restored.tutorial.libraryCard).toBe(false);
  });

  it('deserializeGame returns null for non-object input', () => {
    expect(deserializeGame(null)).toBeNull();
    expect(deserializeGame(undefined)).toBeNull();
    expect(deserializeGame('nope')).toBeNull();
  });

  it('preserves encountersResolved across serialize/deserialize and restore', () => {
    gameState.setCaseState({ encountersResolved: { registry_encounter: true } });
    const snapshot = serializeGame({
      gameState,
      episodeRuntime: runtime,
      sceneMeta: { scene: 'map', roomId: null, currentNodeId: null, player: { x: 0, z: 10.5 } },
    });

    const restored = deserializeGame(JSON.parse(JSON.stringify(snapshot)));
    expect(restored.gameState.caseState.encountersResolved).toEqual({
      registry_encounter: true,
    });

    const freshEventBus = new EventBus();
    const fresh = new GameState(freshEventBus);
    fresh.restoreSnapshot(snapshot.gameState);
    expect(fresh.getCaseState().encountersResolved).toEqual({
      registry_encounter: true,
    });
  });

  it('preserves experience, level, perk points and perks across round-trip', () => {
    gameState.addExperience(140); // level 3, 2 perk points
    gameState.addPerk('statute_procedural');
    const snapshot = serializeGame({
      gameState,
      episodeRuntime: runtime,
      sceneMeta: { scene: 'map', roomId: null, currentNodeId: null, player: { x: 0, z: 10.5 } },
    });

    const restored = deserializeGame(JSON.parse(JSON.stringify(snapshot)));
    expect(restored.gameState.experience).toBe(140);
    expect(restored.gameState.level).toBe(3);
    expect(restored.gameState.perkPoints).toBe(1);
    expect(restored.gameState.perks).toEqual(['statute_procedural']);

    const freshEventBus = new EventBus();
    const fresh = new GameState(freshEventBus);
    fresh.restoreSnapshot(snapshot.gameState);
    expect(fresh.getExperience()).toBe(140);
    expect(fresh.getLevel()).toBe(3);
    expect(fresh.getPerkPoints()).toBe(1);
    expect(fresh.getPerks()).toEqual(['statute_procedural']);
    expect(fresh.getEffectiveFaculty('statute')).toBe(2); // base 1 + boon
  });
});

describe('SaveSystem storage', () => {
  let storage;

  beforeEach(() => {
    storage = createMockStorage();
  });

  it('lists four empty slots when nothing is saved', () => {
    const saves = listSaves(storage);
    expect(saves).toHaveLength(4);
    expect(saves.every((save) => save.isEmpty)).toBe(true);
    expect(saves.map((save) => save.slot)).toEqual(['slot1', 'slot2', 'slot3', 'auto']);
  });

  it('saves, loads and deletes a slot', () => {
    const snapshot = rawSnapshot(1000, 1);
    expect(saveSlot('slot1', snapshot, storage)).toEqual({ ok: true });

    const saves = listSaves(storage);
    const slot1 = saves.find((save) => save.slot === 'slot1');
    expect(slot1.isEmpty).toBe(false);
    expect(slot1.stage).toBe(1);
    expect(slot1.seed).toBe(5);

    const loaded = loadSlot('slot1', storage);
    expect(loaded.ok).toBe(true);
    expect(loaded.snapshot.episodeStage).toBe(1);

    expect(deleteSlot('slot1', storage)).toEqual({ ok: true });
    expect(listSaves(storage).find((save) => save.slot === 'slot1').isEmpty).toBe(true);
  });

  it('returns a graceful error for corrupt JSON', () => {
    storage.setItem(`${SAVE_KEY_PREFIX}slot1`, 'not json');
    const result = loadSlot('slot1', storage);
    expect(result.ok).toBe(false);
    expect(result.error).toBeTruthy();
  });

  it('returns null snapshot for an empty slot', () => {
    const result = loadSlot('slot3', storage);
    expect(result.ok).toBe(true);
    expect(result.snapshot).toBeNull();
  });

  it('saveAuto / loadAuto round-trip and getLatestSave picks the newest', () => {
    saveSlot('slot1', rawSnapshot(1000, 1), storage);
    saveAuto(rawSnapshot(3000, 3, 2, 1), storage);

    const auto = loadAuto(storage);
    expect(auto.ok).toBe(true);
    expect(auto.snapshot.episodeStage).toBe(3);
    expect(auto.snapshot.gameState.fortitude).toBe(1);

    const latest = getLatestSave(storage);
    expect(latest.episodeStage).toBe(3);
    expect(latest.timestamp).toBe(3000);
  });

  it('getLatestSave returns null when there are no saves', () => {
    expect(getLatestSave(storage)).toBeNull();
  });

  it('saveAuto writes to the auto slot key', () => {
    saveAuto(rawSnapshot(1, 0), storage);
    expect(storage.getItem(`${SAVE_KEY_PREFIX}${AUTO_SLOT}`)).toBeTruthy();
  });
});
