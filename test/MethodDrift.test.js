import { describe, it, expect, vi, beforeEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import { MethodDrift } from '../src/engine/mystery/MethodDrift.js';

describe('MethodDrift', () => {
  let eventBus;
  let gameState;
  let methodDrift;

  beforeEach(() => {
    eventBus = new EventBus();
    gameState = new GameState(eventBus);
    methodDrift = new MethodDrift(eventBus, gameState);
  });

  it('returns an error for an unknown faculty', () => {
    expect(methodDrift.recordFacultyUse('unknown')).toEqual({
      changed: false,
      error: 'UNKNOWN_FACULTY',
    });
  });

  it('accumulates drift for two uses without changing the faculty', () => {
    const driftHandler = vi.fn();
    eventBus.on('facultyDrift', driftHandler);

    const first = methodDrift.recordFacultyUse('statute');
    const second = methodDrift.recordFacultyUse('statute');

    expect(first).toEqual({
      changed: false,
      facultyValue: 1,
      driftPoints: 1,
      raised: false,
      caricature: false,
    });
    expect(second).toEqual({
      changed: false,
      facultyValue: 1,
      driftPoints: 2,
      raised: false,
      caricature: false,
    });
    expect(gameState.getFaculty('statute')).toBe(1);
    expect(gameState.getFacultyDrift('statute')).toBe(2);
    expect(driftHandler).toHaveBeenCalledTimes(2);
    expect(driftHandler).toHaveBeenLastCalledWith({
      facultyId: 'statute',
      driftPoints: 2,
      facultyValue: 1,
      raised: false,
      caricature: false,
    });
  });

  it('raises the faculty on the third use and resets drift', () => {
    const facultyHandler = vi.fn();
    const driftHandler = vi.fn();
    eventBus.on('facultyChanged', facultyHandler);
    eventBus.on('facultyDrift', driftHandler);

    methodDrift.recordFacultyUse('auteur');
    methodDrift.recordFacultyUse('auteur');
    const third = methodDrift.recordFacultyUse('auteur');

    expect(third).toEqual({
      changed: true,
      facultyValue: 2,
      driftPoints: 0,
      raised: true,
      caricature: false,
    });
    expect(gameState.getFaculty('auteur')).toBe(2);
    expect(gameState.getFacultyDrift('auteur')).toBe(0);
    expect(facultyHandler).toHaveBeenCalledTimes(1);
    expect(facultyHandler).toHaveBeenCalledWith({
      facultyId: 'auteur',
      value: 2,
      delta: 1,
    });
    expect(driftHandler).toHaveBeenLastCalledWith({
      facultyId: 'auteur',
      driftPoints: 0,
      facultyValue: 2,
      raised: true,
      caricature: false,
    });
  });

  it('emits a caricature and logs a bad take at faculty 3', () => {
    gameState.setFaculty('bluntForce', 3);
    const caricatureHandler = vi.fn();
    const driftHandler = vi.fn();
    eventBus.on('facultyCaricature', caricatureHandler);
    eventBus.on('facultyDrift', driftHandler);

    methodDrift.recordFacultyUse('bluntForce');
    methodDrift.recordFacultyUse('bluntForce');
    const third = methodDrift.recordFacultyUse('bluntForce');

    expect(third).toEqual({
      changed: false,
      facultyValue: 3,
      driftPoints: 0,
      raised: false,
      caricature: true,
    });
    expect(gameState.getFaculty('bluntForce')).toBe(3);
    expect(gameState.getFacultyDrift('bluntForce')).toBe(0);
    expect(caricatureHandler).toHaveBeenCalledWith({ facultyId: 'bluntForce' });
    expect(driftHandler).toHaveBeenLastCalledWith({
      facultyId: 'bluntForce',
      driftPoints: 0,
      facultyValue: 3,
      raised: false,
      caricature: true,
    });
    expect(gameState.getBadTakes()).toEqual([
      {
        facultyId: 'bluntForce',
        reason: 'CARICATURE_OVERREACH',
        context: 'method_drift',
        detail: null,
      },
    ]);
  });

  it('applyCalibration spends a calibration and returns false when none remain', () => {
    gameState.grantCalibrations(1);

    expect(methodDrift.applyCalibration('forensics')).toBe(true);
    expect(gameState.getFaculty('forensics')).toBe(2);
    expect(gameState.getCalibrations()).toBe(0);

    expect(methodDrift.applyCalibration('forensics')).toBe(false);
    expect(gameState.getFaculty('forensics')).toBe(2);
  });
});
