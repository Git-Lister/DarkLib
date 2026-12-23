import { describe, it, expect, vi, beforeEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import {
  generateTakes,
  resolveTake,
  logContinuityFlub,
} from '../src/engine/mystery/Dialectic.js';
import { FACULTY_IDS } from '../src/engine/mystery/Faculties.js';

describe('Dialectic', () => {
  let eventBus;
  let gameState;

  beforeEach(() => {
    eventBus = new EventBus();
    gameState = new GameState(eventBus);
  });

  it('generateTakes returns valid takes for all-1 faculties in canonical tie order', () => {
    const takes = generateTakes({ kind: 'interrogate' }, gameState);

    expect(takes).toHaveLength(3);
    expect(takes.map((take) => take.facultyId)).toEqual(['statute', 'forensics', 'auteur']);
    for (const take of takes) {
      expect(FACULTY_IDS).toContain(take.facultyId);
      expect(typeof take.name).toBe('string');
      expect(take.name.length).toBeGreaterThan(0);
      expect(typeof take.label).toBe('string');
      expect(take.label.length).toBeGreaterThan(0);
      expect(typeof take.text).toBe('string');
      expect(take.text.length).toBeGreaterThan(0);
      expect(typeof take.risk).toBe('string');
      expect(take.risk.length).toBeGreaterThan(0);
    }
    expect(takes[0]).toMatchObject({
      facultyId: 'statute',
      name: 'Statute',
      label: 'CITE PROCEDURE',
    });
  });

  it('respects facultyIds override, filters invalid ids and removes duplicates', () => {
    const takes = generateTakes(
      { kind: 'inspect' },
      gameState,
      { facultyIds: ['auteur', 'statute', 'nope', 'auteur'] }
    );

    expect(takes.map((take) => take.facultyId)).toEqual(['auteur', 'statute']);
    expect(takes[0].label).toBe('SCENE READ');
  });

  it('falls back to the generic template for an unknown kind', () => {
    gameState.setFaculty('deadpan', 3);
    const takes = generateTakes({ kind: 'unknown-kind' }, gameState, {
      facultyIds: ['deadpan'],
    });
    expect(takes[0].label).toBe('DEFLATE THE MOMENT');
  });

  it('resolveTake succeeds when facultyValue meets difficulty without logging a bad take', () => {
    const resolvedHandler = vi.fn();
    eventBus.on('dialecticResolved', resolvedHandler);
    gameState.setFaculty('statute', 2);

    const take = { facultyId: 'statute', label: 'CITE PROCEDURE' };
    const result = resolveTake(take, { difficulty: 2 }, eventBus, gameState);

    expect(result).toEqual({
      success: true,
      facultyValue: 2,
      difficulty: 2,
      margin: 0,
    });
    expect(resolvedHandler).toHaveBeenCalledWith({
      facultyId: 'statute',
      success: true,
      difficulty: 2,
      margin: 0,
    });
    expect(gameState.getBadTakes()).toEqual([]);
    expect(gameState.getLives()).toBe(3);
  });

  it('resolveTake failure logs a bad take and only penalizes when penalty is true', () => {
    const resolvedHandler = vi.fn();
    eventBus.on('dialecticResolved', resolvedHandler);
    const take = { facultyId: 'deadpan', label: 'FLAT CONTRADICTION' };

    const noPenalty = resolveTake(
      take,
      { difficulty: 2, penalty: false },
      eventBus,
      gameState
    );
    expect(noPenalty).toEqual({
      success: false,
      facultyValue: 1,
      difficulty: 2,
      margin: -1,
    });
    expect(gameState.getLives()).toBe(3);
    expect(gameState.getBadTakes()).toHaveLength(1);
    expect(gameState.getBadTakes()[0]).toEqual({
      facultyId: 'deadpan',
      reason: 'BAD_TAKE',
      context: 'FLAT CONTRADICTION',
      detail: null,
    });
    expect(resolvedHandler).toHaveBeenLastCalledWith({
      facultyId: 'deadpan',
      success: false,
      difficulty: 2,
      margin: -1,
    });

    const withPenalty = resolveTake(
      take,
      { difficulty: 2, penalty: true },
      eventBus,
      gameState
    );
    expect(withPenalty.success).toBe(false);
    expect(gameState.getLives()).toBe(2);
    expect(gameState.getBadTakes()).toHaveLength(2);
  });

  it('logContinuityFlub logs a bad take with the given reason', () => {
    const entry = logContinuityFlub('TIMELINE_SLIP', 'archive', eventBus, gameState);
    expect(entry).toEqual({
      facultyId: null,
      reason: 'TIMELINE_SLIP',
      context: 'archive',
      detail: null,
    });
    expect(gameState.getBadTakes()).toEqual([entry]);
  });
});
