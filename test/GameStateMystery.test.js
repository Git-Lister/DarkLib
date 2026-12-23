import { describe, it, expect, vi, beforeEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import { FACULTY_IDS } from '../src/engine/mystery/Faculties.js';

describe('GameState mystery extensions', () => {
  let eventBus;
  let gameState;

  beforeEach(() => {
    eventBus = new EventBus();
    gameState = new GameState(eventBus, { initialLives: 3, maxLives: 3 });
  });

  it('initializes all faculties to 1 and mystery defaults', () => {
    const faculties = gameState.getFaculties();
    expect(Object.keys(faculties)).toEqual(FACULTY_IDS);
    for (const id of FACULTY_IDS) {
      expect(gameState.getFaculty(id)).toBe(1);
    }
    expect(gameState.getClues()).toEqual([]);
    expect(gameState.getHypotheses()).toEqual([]);
    expect(gameState.getTerminalState()).toEqual({
      coherence: 3,
      mode: 'DETERMINISTIC',
      dominantBias: null,
      transcript: [],
    });
    expect(gameState.getCaseState()).toEqual({
      caseId: null,
      stage: 0,
      npcs: {},
      accusations: [],
      encountersResolved: {},
    });
  });

  it('clamps setFaculty and adjustFaculty to 0-3 and emits facultyChanged', () => {
    const handler = vi.fn();
    eventBus.on('facultyChanged', handler);

    gameState.setFaculty('auteur', 5);
    expect(gameState.getFaculty('auteur')).toBe(3);
    expect(handler).toHaveBeenLastCalledWith({
      facultyId: 'auteur',
      value: 3,
      delta: 2,
    });

    gameState.adjustFaculty('auteur', 5);
    expect(gameState.getFaculty('auteur')).toBe(3);
    expect(handler).toHaveBeenLastCalledWith({
      facultyId: 'auteur',
      value: 3,
      delta: 0,
    });

    gameState.adjustFaculty('auteur', -10);
    expect(gameState.getFaculty('auteur')).toBe(0);
    expect(handler).toHaveBeenLastCalledWith({
      facultyId: 'auteur',
      value: 0,
      delta: -3,
    });

    expect(handler).toHaveBeenCalledTimes(3);
  });

  it('adds clues once and emits clueDiscovered only for new clues', () => {
    const handler = vi.fn();
    eventBus.on('clueDiscovered', handler);

    const clue = { id: 'clue-1', title: 'Notebook' };
    expect(gameState.hasClue('clue-1')).toBe(false);
    expect(gameState.addClue(clue)).toBe(true);
    expect(gameState.hasClue('clue-1')).toBe(true);
    expect(gameState.getClue('clue-1')).toEqual(clue);
    expect(gameState.getClues()).toEqual([clue]);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith({ clue });

    expect(gameState.addClue({ id: 'clue-1', title: 'Duplicate' })).toBe(false);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(gameState.getClues()).toHaveLength(1);
  });

  it('adds hypotheses and emits hypothesisChanged', () => {
    const handler = vi.fn();
    eventBus.on('hypothesisChanged', handler);

    const hypothesis = { id: 'h-1', text: 'The registrar filed the notice late.' };
    gameState.addHypothesis(hypothesis);

    expect(gameState.getHypotheses()).toEqual([hypothesis]);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith({
      hypothesis,
      hypotheses: [hypothesis],
    });
  });

  it('merges terminal state partial updates', () => {
    const initial = gameState.getTerminalState();
    const updated = gameState.setTerminalState({ coherence: 2, dominantBias: 'auteur' });
    expect(updated).toEqual({
      coherence: 2,
      mode: 'DETERMINISTIC',
      dominantBias: 'auteur',
      transcript: [],
    });
    expect(initial.coherence).toBe(3);
  });

  it('merges case state and emits caseStageChanged only on stage change', () => {
    const handler = vi.fn();
    eventBus.on('caseStageChanged', handler);

    gameState.setCaseState({ caseId: 'case-001' });
    expect(gameState.getCaseState().caseId).toBe('case-001');
    expect(handler).not.toHaveBeenCalled();

    gameState.setCaseState({ stage: 1 });
    expect(gameState.getCaseState().stage).toBe(1);
    expect(gameState.getCaseState().caseId).toBe('case-001');
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith({ stage: 1, previousStage: 0 });

    gameState.setCaseState({ stage: 1 });
    expect(handler).toHaveBeenCalledTimes(1);

    gameState.setCaseState({ npcs: { 'npc-registrar': { trust: 2 } }, accusations: [] });
    expect(gameState.getCaseState().npcs['npc-registrar'].trust).toBe(2);
  });
});
