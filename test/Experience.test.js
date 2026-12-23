import { describe, it, expect, vi, beforeEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import {
  XP_REWARDS,
  LEVEL_THRESHOLDS,
  MAX_LEVEL,
  levelForXp,
  xpToNext,
} from '../src/engine/progression/Experience.js';

describe('Experience curve', () => {
  it('computes levels from thresholds and caps at max level', () => {
    expect(MAX_LEVEL).toBe(5);
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(59)).toBe(1);
    expect(levelForXp(60)).toBe(2);
    expect(levelForXp(139)).toBe(2);
    expect(levelForXp(140)).toBe(3);
    expect(levelForXp(249)).toBe(3);
    expect(levelForXp(250)).toBe(4);
    expect(levelForXp(399)).toBe(4);
    expect(levelForXp(400)).toBe(5);
    expect(levelForXp(9999)).toBe(5);
    expect(LEVEL_THRESHOLDS).toEqual([0, 60, 140, 250, 400]);
  });

  it('computes XP remaining to the next level', () => {
    expect(xpToNext(0, 1)).toBe(60);
    expect(xpToNext(60, 2)).toBe(80);
    expect(xpToNext(140, 3)).toBe(110);
    expect(xpToNext(400, 5)).toBe(0);
    expect(xpToNext(9999, 5)).toBe(0);
  });

  it('defines the XP reward catalogue', () => {
    expect(XP_REWARDS).toEqual({
      clue: 10,
      recipe: 10,
      encounter: 15,
      puzzle: 10,
      boss: 25,
      finale: 30,
    });
  });
});

describe('GameState experience & leveling', () => {
  let eventBus;
  let gameState;

  beforeEach(() => {
    eventBus = new EventBus();
    gameState = new GameState(eventBus);
  });

  it('starts at level 1 with zero XP, perk points and perks', () => {
    expect(gameState.getExperience()).toBe(0);
    expect(gameState.getLevel()).toBe(1);
    expect(gameState.getPerkPoints()).toBe(0);
    expect(gameState.getPerks()).toEqual([]);
  });

  it('addExperience level-ups grant a calibration and a perk point each', () => {
    const levelUp = vi.fn();
    eventBus.on('levelUp', levelUp);

    const result = gameState.addExperience(60);

    expect(result).toEqual({ experience: 60, level: 2, levelsGained: 1 });
    expect(gameState.getLevel()).toBe(2);
    expect(gameState.getPerkPoints()).toBe(1);
    expect(gameState.getCalibrations()).toBe(1);
    expect(levelUp).toHaveBeenCalledTimes(1);
    expect(levelUp).toHaveBeenCalledWith({
      level: 2,
      xp: 60,
      calibrationGranted: 1,
      perkPointsGranted: 1,
    });
  });

  it('handles multiple level-ups in one award', () => {
    const result = gameState.addExperience(400);

    expect(result).toEqual({ experience: 400, level: 5, levelsGained: 4 });
    expect(gameState.getLevel()).toBe(5);
    expect(gameState.getPerkPoints()).toBe(4);
    expect(gameState.getCalibrations()).toBe(4);
  });

  it('ignores non-positive or non-integer amounts and caps at max level', () => {
    expect(gameState.addExperience(-10)).toEqual({
      experience: 0,
      level: 1,
      levelsGained: 0,
    });
    expect(gameState.addExperience(2.5)).toEqual({
      experience: 0,
      level: 1,
      levelsGained: 0,
    });

    gameState.addExperience(1000);
    expect(gameState.getLevel()).toBe(MAX_LEVEL);
    expect(gameState.getPerkPoints()).toBe(4);
  });

  it('emits experienceChanged once after level-ups', () => {
    const handler = vi.fn();
    eventBus.on('experienceChanged', handler);

    gameState.addExperience(200);

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith({ experience: 200, level: 3 });
  });
});
