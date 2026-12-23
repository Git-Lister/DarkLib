import { describe, it, expect, vi, beforeEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import EpisodeRuntime from '../src/engine/episode/EpisodeRuntime.js';
import { MethodDrift } from '../src/engine/mystery/MethodDrift.js';
import { generateTakes } from '../src/engine/mystery/Dialectic.js';
import { resolveDialogueTake } from '../src/engine/episode/DialogueFlow.js';

function setup() {
  const eventBus = new EventBus();
  const gameState = new GameState(eventBus);
  const runtime = new EpisodeRuntime(eventBus, gameState);
  runtime.init({ seed: 21 });
  const methodDrift = new MethodDrift(eventBus, gameState);
  return { eventBus, gameState, runtime, methodDrift };
}

describe('DialogueFlow', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('a successful take reveals gated knowledge and its clue', () => {
    const { eventBus, gameState, runtime, methodDrift } = setup();
    runtime.setStage(2);
    const take = generateTakes({ kind: 'interrogate' }, gameState, {
      max: 3,
    })[0];
    expect(take.facultyId).toBe('statute');

    const result = resolveDialogueTake({
      role: 'culprit',
      take,
      runtime,
      methodDrift,
      eventBus,
      gameState,
    });

    expect(result.success).toBe(true);
    expect(result.clueId).toBe('clue_rota_anomaly');
    expect(result.revealed.id).toBe('culprit_rota');
    expect(result.text).toContain(take.name);
    expect(gameState.hasClue('clue_rota_anomaly')).toBe(true);
    expect(gameState.getCaseState().npcs.culprit.disclosed).toContain(
      'culprit_rota'
    );
    expect(gameState.getFacultyDrift(take.facultyId)).toBe(1);
  });

  it('an insufficient take logs a bad take and reveals nothing', () => {
    const { eventBus, gameState, runtime, methodDrift } = setup();
    runtime.setStage(2);
    gameState.setFaculty('statute', 0);
    const take = generateTakes({ kind: 'interrogate' }, gameState, {
      max: 3,
      facultyIds: ['statute'],
    })[0];
    const spy = vi.spyOn(methodDrift, 'recordFacultyUse');

    const result = resolveDialogueTake({
      role: 'culprit',
      take,
      runtime,
      methodDrift,
      eventBus,
      gameState,
    });

    expect(result.success).toBe(false);
    expect(result.text).toContain('BAD TAKE');
    expect(result.clueId).toBeNull();
    expect(spy).toHaveBeenCalledWith(take.facultyId);
    expect(gameState.hasClue('clue_rota_anomaly')).toBe(false);
    expect(gameState.getBadTakes()).toHaveLength(1);
    expect(gameState.getBadTakes()[0].reason).toBe('BAD_TAKE');
  });

  it('records Method Drift on every take and uses 2 difficulty for the boss', () => {
    const { eventBus, gameState, runtime, methodDrift } = setup();
    runtime.setStage(2);
    const spy = vi.spyOn(methodDrift, 'recordFacultyUse');
    const take = generateTakes({ kind: 'interrogate' }, gameState, {
      max: 3,
    })[0];

    const result = resolveDialogueTake({
      role: 'boss',
      take,
      runtime,
      methodDrift,
      eventBus,
      gameState,
    });

    expect(spy).toHaveBeenCalledWith(take.facultyId);
    expect(result.resolution.difficulty).toBe(2);
    expect(result.success).toBe(false);
    expect(gameState.getFacultyDrift(take.facultyId)).toBe(1);
  });

  it('boss failed take costs Fortitude instead of Composure/lives', () => {
    const { eventBus, gameState, runtime, methodDrift } = setup();
    runtime.setStage(2);
    const take = generateTakes({ kind: 'interrogate' }, gameState, {
      max: 3,
      facultyIds: ['statute'],
    })[0];
    expect(gameState.getFaculty('statute')).toBe(1);
    expect(gameState.getFortitude()).toBe(3);
    expect(gameState.getLives()).toBe(3);

    const result = resolveDialogueTake({
      role: 'boss',
      take,
      runtime,
      methodDrift,
      eventBus,
      gameState,
    });

    expect(result.success).toBe(false);
    expect(gameState.getFortitude()).toBe(2);
    expect(gameState.getFortitudeMax()).toBe(3);
    expect(gameState.getLives()).toBe(3);
  });

  it('non-boss failed take does not cost Fortitude or lives', () => {
    const { eventBus, gameState, runtime, methodDrift } = setup();
    runtime.setStage(2);
    gameState.setFaculty('statute', 0);
    const take = generateTakes({ kind: 'interrogate' }, gameState, {
      max: 3,
      facultyIds: ['statute'],
    })[0];

    const result = resolveDialogueTake({
      role: 'culprit',
      take,
      runtime,
      methodDrift,
      eventBus,
      gameState,
    });

    expect(result.success).toBe(false);
    expect(gameState.getFortitude()).toBe(3);
    expect(gameState.getLives()).toBe(3);
  });

  it('returns a no-take fallback without touching state', () => {
    const { eventBus, gameState, runtime, methodDrift } = setup();
    const result = resolveDialogueTake({
      role: 'culprit',
      take: null,
      runtime,
      methodDrift,
      eventBus,
      gameState,
    });
    expect(result.success).toBe(false);
    expect(result.text).toBe('NO TAKE SELECTED');
    expect(gameState.getBadTakes()).toEqual([]);
  });
});
