import { describe, it, expect, vi } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import SceneManager from '../src/engine/scenes/SceneManager.js';
import { buildCharacter } from '../src/engine/creation/CharacterCreation.js';

describe('SceneManager faint reset', () => {
  it('reloads the current interior room, restores Composure and keeps progress', async () => {
    const eventBus = new EventBus();
    const gameState = new GameState(eventBus);
    gameState.applyCharacter(buildCharacter({ preset: 'bureaucrat' }));
    gameState.addClue({ id: 'clue_x', title: 'Kept Clue' });
    gameState.addHypothesis({ id: 'h1', title: 'Kept Hypothesis' });
    gameState.setCaseState({ caseId: 'case-1', stage: 2 });
    gameState.addToInventory('library_card');

    const manager = new SceneManager(eventBus, gameState);
    const loadRoom = vi.fn();
    manager.interiorScene = {
      scene: { id: 'interior' },
      currentRoomId: 'stacks',
      loadRoom,
    };
    manager.currentView = 'interior';
    manager.activeScene = manager.interiorScene.scene;
    const fadeOut = vi.fn().mockResolvedValue();
    const fadeIn = vi.fn().mockResolvedValue();
    manager.fadeOverlay = { fadeOut, fadeIn };
    const setLivesSpy = vi.spyOn(gameState, 'setLives');

    for (let i = 0; i < 4; i++) {
      gameState.decrementLives();
    }
    await manager._faintPromise;

    expect(fadeOut).toHaveBeenCalledWith(300);
    expect(loadRoom).toHaveBeenCalledWith('stacks');
    expect(setLivesSpy).toHaveBeenCalledWith(4);
    expect(gameState.getLives()).toBe(4);
    expect(fadeIn).toHaveBeenCalledWith(300);
    expect(gameState.hasClue('clue_x')).toBe(true);
    expect(gameState.getHypotheses()).toHaveLength(1);
    expect(gameState.getCaseState().caseId).toBe('case-1');
    expect(gameState.getCaseState().stage).toBe(2);
    expect(gameState.hasItem('library_card')).toBe(true);
  });

  it('guards against re-entrant fainted events during the fade', async () => {
    const eventBus = new EventBus();
    const gameState = new GameState(eventBus);
    const manager = new SceneManager(eventBus, gameState);
    const loadRoom = vi.fn();
    manager.interiorScene = {
      scene: { id: 'interior' },
      currentRoomId: 'entrance',
      loadRoom,
    };
    manager.currentView = 'interior';
    let resolveFadeOut;
    const fadeOut = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveFadeOut = resolve;
        })
    );
    const fadeIn = vi.fn().mockResolvedValue();
    manager.fadeOverlay = { fadeOut, fadeIn };

    eventBus.emit('fainted', {});
    eventBus.emit('fainted', {});
    expect(fadeOut).toHaveBeenCalledTimes(1);
    expect(loadRoom).not.toHaveBeenCalled();

    resolveFadeOut();
    await manager._faintPromise;
    expect(loadRoom).toHaveBeenCalledTimes(1);
    expect(loadRoom).toHaveBeenCalledWith('entrance');
    expect(fadeIn).toHaveBeenCalledTimes(1);
  });

  it('resets the map player position and restores Composure on the map', async () => {
    const eventBus = new EventBus();
    const gameState = new GameState(eventBus);
    const manager = new SceneManager(eventBus, gameState);
    const resetPlayerPosition = vi.fn();
    manager.mapScene = {
      scene: { id: 'map' },
      resetPlayerPosition,
    };
    manager.currentView = 'map';
    manager.activeScene = manager.mapScene.scene;
    const fadeOut = vi.fn().mockResolvedValue();
    const fadeIn = vi.fn().mockResolvedValue();
    manager.fadeOverlay = { fadeOut, fadeIn };

    gameState.decrementLives();
    gameState.decrementLives();
    gameState.decrementLives();
    await manager._faintPromise;

    expect(resetPlayerPosition).toHaveBeenCalledTimes(1);
    expect(gameState.getLives()).toBe(3);
    expect(fadeOut).toHaveBeenCalledWith(300);
    expect(fadeIn).toHaveBeenCalledWith(300);
  });
});
