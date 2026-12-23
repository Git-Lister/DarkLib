import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import CharacterCreationPanel from '../src/engine/ui/CharacterCreationPanel.js';
import {
  DEFAULT_ALLOCATION,
  POINTS_BUDGET,
  PRESETS,
  buildCharacter,
  validateAllocation,
} from '../src/engine/creation/CharacterCreation.js';
import { FACULTY_IDS } from '../src/engine/mystery/Faculties.js';

function cloneDefault() {
  return {
    faculties: { ...DEFAULT_ALLOCATION.faculties },
    composureMax: DEFAULT_ALLOCATION.composureMax,
    fortitudeMax: DEFAULT_ALLOCATION.fortitudeMax,
  };
}

describe('CharacterCreation helpers', () => {
  it('validateAllocation accepts default and all presets', () => {
    expect(validateAllocation(DEFAULT_ALLOCATION).valid).toBe(true);
    for (const preset of Object.values(PRESETS)) {
      expect(validateAllocation(preset).valid).toBe(true);
    }
    expect(POINTS_BUDGET).toEqual({ faculties: 10, health: 6 });
  });

  it('validateAllocation rejects budget overruns and out-of-range faculties', () => {
    const overrun = cloneDefault();
    for (const id of FACULTY_IDS) overrun.faculties[id] = 2;
    const overrunResult = validateAllocation(overrun);
    expect(overrunResult.valid).toBe(false);
    expect(overrunResult.errors.join(' ')).toContain('exceed budget');

    const tooHigh = cloneDefault();
    tooHigh.faculties.statute = 4;
    expect(validateAllocation(tooHigh).valid).toBe(false);
  });

  it('validateAllocation rejects bad health splits and zero maxima', () => {
    const splitFive = cloneDefault();
    splitFive.composureMax = 2;
    splitFive.fortitudeMax = 3;
    expect(validateAllocation(splitFive).valid).toBe(false);

    const splitSeven = cloneDefault();
    splitSeven.composureMax = 4;
    splitSeven.fortitudeMax = 3;
    expect(validateAllocation(splitSeven).valid).toBe(false);

    const zeroComposure = cloneDefault();
    zeroComposure.composureMax = 0;
    zeroComposure.fortitudeMax = 6;
    expect(validateAllocation(zeroComposure).valid).toBe(false);

    const zeroFortitude = cloneDefault();
    zeroFortitude.composureMax = 6;
    zeroFortitude.fortitudeMax = 0;
    expect(validateAllocation(zeroFortitude).valid).toBe(false);
  });

  it('buildCharacter builds valid characters for each preset and the default', () => {
    for (const [presetId, preset] of Object.entries(PRESETS)) {
      const character = buildCharacter({ preset: presetId });
      expect(character).not.toBeNull();
      expect(character.presetId).toBe(presetId);
      expect(validateAllocation(character.allocations).valid).toBe(true);
      expect(typeof character.createdAt).toBe('string');
      expect(character.allocations.composureMax).toBe(preset.composureMax);
      expect(character.allocations.fortitudeMax).toBe(preset.fortitudeMax);
      const sum = FACULTY_IDS.reduce(
        (total, id) => total + character.allocations.faculties[id],
        0
      );
      expect(sum).toBe(10);
    }

    const defaultCharacter = buildCharacter({ custom: DEFAULT_ALLOCATION });
    expect(defaultCharacter).not.toBeNull();
    expect(defaultCharacter.presetId).toBeNull();
    expect(validateAllocation(defaultCharacter.allocations).valid).toBe(true);
    for (const id of FACULTY_IDS) {
      expect(defaultCharacter.allocations.faculties[id]).toBe(1);
    }
    expect(defaultCharacter.allocations.composureMax).toBe(3);
    expect(defaultCharacter.allocations.fortitudeMax).toBe(3);
  });

  it('buildCharacter returns null for invalid allocations or unknown presets', () => {
    expect(buildCharacter({ preset: 'unknown' })).toBeNull();
    const invalid = cloneDefault();
    invalid.faculties.statute = 9;
    expect(buildCharacter({ custom: invalid })).toBeNull();
  });
});

describe('GameState two-health + character application', () => {
  let eventBus;
  let gameState;

  beforeEach(() => {
    eventBus = new EventBus();
    gameState = new GameState(eventBus);
  });

  it('initializes fortitude and composure ceilings with defaults', () => {
    expect(gameState.getFortitude()).toBe(3);
    expect(gameState.getFortitudeMax()).toBe(3);
    expect(gameState.getComposureMax()).toBe(3);
    expect(gameState.getCharacter()).toBeNull();
  });

  it('setFortitude and adjustFortitude clamp and emit with gameOver at 0', () => {
    const fortitudeHandler = vi.fn();
    const gameOverHandler = vi.fn();
    eventBus.on('fortitudeChanged', fortitudeHandler);
    eventBus.on('gameOver', gameOverHandler);

    expect(gameState.setFortitude(99)).toBe(3);
    expect(fortitudeHandler).toHaveBeenLastCalledWith({ value: 3, max: 3 });

    expect(gameState.adjustFortitude(-1)).toEqual({
      value: 2,
      gameOver: false,
    });
    expect(gameState.getFortitude()).toBe(2);
    expect(gameState.getLives()).toBe(3);
    expect(gameOverHandler).not.toHaveBeenCalled();

    gameState.setFortitude(1);
    fortitudeHandler.mockClear();
    const events = [];
    eventBus.on('fortitudeChanged', () => events.push('fortitudeChanged'));
    eventBus.on('gameOver', () => events.push('gameOver'));

    const result = gameState.adjustFortitude(-1);
    expect(result).toEqual({ value: 0, gameOver: true });
    expect(gameState.getFortitude()).toBe(0);
    expect(gameState.getLives()).toBe(3);
    expect(gameOverHandler).toHaveBeenCalledTimes(1);
    expect(events).toEqual(['fortitudeChanged', 'gameOver']);
  });

  it('setComposureMax clamps 1..6 and bounds lives', () => {
    const maxHandler = vi.fn();
    const livesHandler = vi.fn();
    eventBus.on('composureMaxChanged', maxHandler);
    eventBus.on('livesChanged', livesHandler);

    expect(gameState.setComposureMax(2)).toBe(2);
    expect(gameState.getComposureMax()).toBe(2);
    expect(gameState.getLives()).toBe(2);
    expect(maxHandler).toHaveBeenLastCalledWith({ value: 2 });

    gameState.setLives(5);
    expect(gameState.getLives()).toBe(2);

    expect(gameState.setComposureMax(9)).toBe(6);
    expect(gameState.getComposureMax()).toBe(6);
    expect(gameState.setComposureMax(0)).toBe(1);
    expect(gameState.getComposureMax()).toBe(1);
    expect(gameState.getLives()).toBe(1);
    expect(livesHandler).toHaveBeenCalled();
  });

  it('decrementLives emits fainted instead of gameOver while setLives(0) keeps gameOver', () => {
    const faintHandler = vi.fn();
    const gameOverHandler = vi.fn();
    eventBus.on('fainted', faintHandler);
    eventBus.on('gameOver', gameOverHandler);

    gameState.decrementLives();
    gameState.decrementLives();
    gameState.decrementLives();

    expect(gameState.getLives()).toBe(0);
    expect(faintHandler).toHaveBeenCalledTimes(1);
    expect(gameOverHandler).not.toHaveBeenCalled();

    gameState.resetLives();
    gameState.setLives(0);
    expect(gameState.getLives()).toBe(0);
    expect(gameOverHandler).toHaveBeenCalledTimes(1);
  });

  it('applyCharacter sets faculties, health, snapshot and emits characterCreated', () => {
    const handler = vi.fn();
    eventBus.on('characterCreated', handler);
    const character = buildCharacter({ preset: 'bureaucrat' });

    gameState.applyCharacter(character);

    expect(gameState.getFaculty('statute')).toBe(3);
    expect(gameState.getFaculty('forensics')).toBe(2);
    expect(gameState.getFaculty('bluntForce')).toBe(0);
    expect(gameState.getComposureMax()).toBe(4);
    expect(gameState.getLives()).toBe(4);
    expect(gameState.getFortitudeMax()).toBe(2);
    expect(gameState.getFortitude()).toBe(2);
    expect(gameState.getCharacter()).toMatchObject({
      presetId: 'bureaucrat',
      allocations: {
        composureMax: 4,
        fortitudeMax: 2,
        faculties: character.allocations.faculties,
      },
    });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0].character.presetId).toBe('bureaucrat');
  });
});

describe('CharacterCreationPanel', () => {
  let panel;

  beforeEach(() => {
    document.body.innerHTML = '<div id="ui-root"></div>';
  });

  afterEach(() => {
    if (panel) {
      panel.close(false);
      panel = null;
    }
    document.body.innerHTML = '';
  });

  it('renders presets and steppers; CONFIRM enables only for valid allocations', () => {
    panel = new CharacterCreationPanel();
    const onConfirm = vi.fn();
    panel.open({ onConfirm });

    const presetButtons = Array.from(
      document.querySelectorAll('.creation-preset')
    );
    expect(presetButtons.map((button) => button.textContent)).toEqual([
      'BUREAUCRAT',
      'BRAWLER',
      'INVESTIGATOR',
    ]);
    expect(
      document.querySelector('.creation-faculty-remaining').textContent
    ).toContain('3 / 10');
    expect(
      document.querySelector('.creation-health-remaining').textContent
    ).toContain('6 / 6');
    expect(document.querySelector('.creation-confirm').disabled).toBe(false);

    // Break the health split (3+3 -> 4+3) and confirm disables.
    document
      .querySelector(
        '.creation-health-row[data-health="composureMax"] .creation-inc'
      )
      .click();
    expect(
      document.querySelector('.creation-health-remaining').textContent
    ).toContain('7 / 6');
    expect(document.querySelector('.creation-confirm').disabled).toBe(true);

    // Restore it and confirm re-enables.
    document
      .querySelector(
        '.creation-health-row[data-health="composureMax"] .creation-dec'
      )
      .click();
    expect(document.querySelector('.creation-confirm').disabled).toBe(false);

    // Preset prefill and a manual faculty step update counters.
    document.querySelector('[data-preset="brawler"]').click();
    expect(
      document.querySelector('.creation-faculty-remaining').textContent
    ).toContain('0 / 10');
    document
      .querySelector(
        '.creation-faculty-row[data-faculty-id="bluntForce"] .creation-dec'
      )
      .click();
    expect(
      document.querySelector('.creation-faculty-remaining').textContent
    ).toContain('1 / 10');

    document.querySelector('.creation-confirm').click();
    expect(onConfirm).toHaveBeenCalledTimes(1);
    const character = onConfirm.mock.calls[0][0];
    expect(character.presetId).toBe('brawler');
    expect(character.allocations.faculties.bluntForce).toBe(2);
    expect(character.allocations.composureMax).toBe(2);
    expect(character.allocations.fortitudeMax).toBe(4);
    expect(panel.isOpen()).toBe(false);
  });

  it('SKIP (DEFAULTS) confirms the default allocation and ESC does not close', () => {
    panel = new CharacterCreationPanel();
    const onConfirm = vi.fn();
    panel.open({ onConfirm });

    window.dispatchEvent(
      new window.KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
    );
    expect(panel.isOpen()).toBe(true);
    expect(onConfirm).not.toHaveBeenCalled();

    const movementEvent = new window.KeyboardEvent('keydown', {
      key: 'w',
      code: 'KeyW',
      cancelable: true,
    });
    window.dispatchEvent(movementEvent);
    expect(movementEvent.defaultPrevented).toBe(true);
    expect(panel.isOpen()).toBe(true);

    document.querySelector('.creation-skip').click();
    expect(onConfirm).toHaveBeenCalledTimes(1);
    const character = onConfirm.mock.calls[0][0];
    for (const id of FACULTY_IDS) {
      expect(character.allocations.faculties[id]).toBe(1);
    }
    expect(character.allocations.composureMax).toBe(3);
    expect(character.allocations.fortitudeMax).toBe(3);
    expect(panel.isOpen()).toBe(false);
  });
});
