import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import CharacterCreationPanel from '../src/engine/ui/CharacterCreationPanel.js';
import { BootFlow, STATES } from '../src/engine/boot/BootFlow.js';
import { buildCharacter, DEFAULT_ALLOCATION } from '../src/engine/creation/CharacterCreation.js';

describe('CharacterCreation integration with BootFlow', () => {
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

  it('drives to CREATION only after New Game and mounts the panel exactly once', () => {
    const flow = new BootFlow({ urlSearch: '' });
    flow.start();
    flow.afterIntro();

    // Not yet in CREATION: no panel should exist.
    expect(flow.getState()).toBe(STATES.MENU);
    expect(document.querySelector('.creation-overlay')).toBeNull();

    flow.onNewGame();
    expect(flow.getState()).toBe(STATES.CREATION);

    // Simulate main.js mounting the panel for the CREATION state.
    panel = new CharacterCreationPanel();
    panel.open({ onConfirm: () => {} });
    expect(document.querySelectorAll('.creation-overlay')).toHaveLength(1);
  });

  it('onConfirm applies the character and transitions to EPISODE_BOOT (no re-mount)', () => {
    const eventBus = new EventBus();
    const gameState = new GameState(eventBus);
    const flow = new BootFlow({ urlSearch: '' });
    flow.start();
    flow.afterIntro();
    flow.onNewGame();

    panel = new CharacterCreationPanel();
    panel.open({
      onConfirm: (character) => {
        gameState.applyCharacter(character);
        flow.onCreationComplete();
      },
    });

    expect(flow.getState()).toBe(STATES.CREATION);
    document.querySelector('.creation-confirm').click();

    expect(flow.getState()).toBe(STATES.EPISODE_BOOT);
    expect(gameState.getCharacter()).not.toBeNull();
    expect(document.querySelector('.creation-overlay')).toBeNull();
    expect(panel.isOpen()).toBe(false);

    // Re-triggering New Game from EPISODE_BOOT is a no-op (no flicker).
    flow.onNewGame();
    expect(flow.getState()).toBe(STATES.EPISODE_BOOT);
  });

  it('SKIP (DEFAULTS) applies the default character and transitions', () => {
    const eventBus = new EventBus();
    const gameState = new GameState(eventBus);
    const flow = new BootFlow({ urlSearch: '' });
    flow.start();
    flow.afterIntro();
    flow.onNewGame();

    panel = new CharacterCreationPanel();
    panel.open({
      onConfirm: (character) => {
        gameState.applyCharacter(character);
        flow.onCreationComplete();
      },
    });

    document.querySelector('.creation-skip').click();

    expect(flow.getState()).toBe(STATES.EPISODE_BOOT);
    expect(gameState.getCharacter()).not.toBeNull();
    for (const value of Object.values(gameState.getFaculties())) {
      expect(value).toBe(1);
    }
    expect(gameState.getComposureMax()).toBe(3);
    expect(gameState.getFortitudeMax()).toBe(3);
  });

  it('skipCreation routes New Game directly to EPISODE_BOOT without CREATION', () => {
    const flow = new BootFlow({ urlSearch: '?skipCreation=1' });
    flow.start();
    flow.afterIntro();
    expect(flow.onNewGame()).toBe(STATES.EPISODE_BOOT);

    // The default allocation is what EPISODE_BOOT would apply.
    const character = buildCharacter({ custom: DEFAULT_ALLOCATION });
    expect(character).not.toBeNull();
    expect(character.allocations.composureMax).toBe(3);
    expect(character.allocations.fortitudeMax).toBe(3);
  });
});
