import { describe, it, expect, vi, beforeEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import { FACULTY_IDS } from '../src/engine/mystery/Faculties.js';

describe('GameState progression extensions', () => {
  let eventBus;
  let gameState;

  beforeEach(() => {
    eventBus = new EventBus();
    gameState = new GameState(eventBus);
  });

  it('initializes calibrations, facultyDrift and badTakes defaults', () => {
    expect(gameState.getCalibrations()).toBe(0);
    for (const id of FACULTY_IDS) {
      expect(gameState.getFacultyDrift(id)).toBe(0);
    }
    expect(gameState.getBadTakes()).toEqual([]);
  });

  it('grants positive integer calibrations and emits calibrationGranted', () => {
    const handler = vi.fn();
    eventBus.on('calibrationGranted', handler);

    expect(gameState.grantCalibrations(2)).toBe(true);
    expect(gameState.getCalibrations()).toBe(2);
    expect(handler).toHaveBeenCalledWith({ amount: 2, total: 2 });

    expect(gameState.grantCalibrations(0)).toBe(false);
    expect(gameState.grantCalibrations(-1)).toBe(false);
    expect(gameState.grantCalibrations(1.5)).toBe(false);
    expect(gameState.grantCalibrations('1')).toBe(false);
    expect(gameState.getCalibrations()).toBe(2);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('spends calibrations with events and fails at zero, max or unknown faculty', () => {
    const spentHandler = vi.fn();
    eventBus.on('calibrationSpent', spentHandler);

    expect(gameState.spendCalibration('statute')).toBe(false);

    gameState.grantCalibrations(2);
    expect(gameState.spendCalibration('statute')).toBe(true);
    expect(gameState.getCalibrations()).toBe(1);
    expect(gameState.getFaculty('statute')).toBe(2);
    expect(spentHandler).toHaveBeenLastCalledWith({
      facultyId: 'statute',
      remaining: 1,
    });

    expect(gameState.spendCalibration('unknown')).toBe(false);
    expect(gameState.getCalibrations()).toBe(1);

    gameState.setFaculty('auteur', 3);
    expect(gameState.spendCalibration('auteur')).toBe(false);
    expect(gameState.getFaculty('auteur')).toBe(3);
    expect(gameState.getCalibrations()).toBe(1);

    expect(gameState.spendCalibration('forensics')).toBe(true);
    expect(gameState.getCalibrations()).toBe(0);
    expect(spentHandler).toHaveBeenLastCalledWith({
      facultyId: 'forensics',
      remaining: 0,
    });
  });

  it('gets and sets faculty drift with non-negative integer clamping', () => {
    expect(gameState.setFacultyDrift('statute', -4)).toBe(0);
    expect(gameState.getFacultyDrift('statute')).toBe(0);

    expect(gameState.setFacultyDrift('statute', 2.9)).toBe(2);
    expect(gameState.getFacultyDrift('statute')).toBe(2);

    expect(gameState.setFacultyDrift('unknown', 5)).toBe(0);
    expect(gameState.getFacultyDrift('unknown')).toBe(0);
  });

  it('logs bad takes with event payload, defaults and a copied list', () => {
    const handler = vi.fn();
    eventBus.on('badTakeLogged', handler);

    const defaultEntry = gameState.logBadTake();
    expect(defaultEntry).toEqual({
      facultyId: null,
      reason: 'BAD_TAKE',
      context: null,
      detail: null,
    });
    expect(handler).toHaveBeenLastCalledWith({ entry: defaultEntry });

    const entry = gameState.logBadTake({
      facultyId: 'auteur',
      reason: 'CARICATURE_OVERREACH',
      context: 'method_drift',
      detail: 'overplayed',
    });
    expect(entry).toEqual({
      facultyId: 'auteur',
      reason: 'CARICATURE_OVERREACH',
      context: 'method_drift',
      detail: 'overplayed',
    });
    expect(handler).toHaveBeenLastCalledWith({ entry });
    expect(gameState.getBadTakes()).toEqual([defaultEntry, entry]);

    const copy = gameState.getBadTakes();
    copy.push({ reason: 'MUTATED' });
    expect(gameState.getBadTakes()).toHaveLength(2);
  });
});
