import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import EpisodeRuntime from '../src/engine/episode/EpisodeRuntime.js';
import MainMenu from '../src/engine/ui/MainMenu.js';
import CharacterCreationPanel from '../src/engine/ui/CharacterCreationPanel.js';
import { BootFlow, STATES } from '../src/engine/boot/BootFlow.js';

/**
 * Mirrors the main.js boot routing (BootFlow + MainMenu + CharacterCreation +
 * GameState + EpisodeRuntime) without the Three.js/WebGL scene, so the
 * NEW GAME progression can be exercised end-to-end in jsdom.
 */
function createHarness(urlSearch = '') {
  const eventBus = new EventBus();
  const gameState = new GameState(eventBus);
  const episodeRuntime = new EpisodeRuntime(eventBus, gameState);
  const menu = new MainMenu(eventBus);
  const creation = new CharacterCreationPanel();
  const flow = new BootFlow({ urlSearch, eventBus });

  const state = {
    playReached: false,
    characterApplied: false,
    episodeBooted: false,
    bootError: false,
  };

  eventBus.on('bootStateChanged', (payload) => {
    const s = payload.state;
    if (s === STATES.MENU) {
      menu.open({
        saves: [],
        onNewGame: () => flow.onNewGame(),
        onContinue: () => flow.onContinue(),
      });
    } else if (s === STATES.CREATION) {
      menu.close();
      creation.open({
        onConfirm: (character) => {
          gameState.applyCharacter(character);
          state.characterApplied = true;
          flow.onCreationComplete();
        },
      });
    } else if (s === STATES.EPISODE_BOOT) {
      menu.close();
      episodeRuntime.init({ seed: 42 });
      state.episodeBooted = true;
      flow.onEpisodeBootComplete();
    } else if (s === STATES.PLAY) {
      menu.close();
      state.playReached = true;
    }
  });

  return { eventBus, gameState, episodeRuntime, menu, creation, flow, state };
}

describe('New Game flow', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="ui-root"></div>';
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('NEW GAME mounts CharacterCreation, removes the menu, and SKIP reaches PLAY', () => {
    const harness = createHarness();
    harness.flow.start();
    harness.flow.afterIntro();

    expect(document.querySelector('.main-menu-overlay')).not.toBeNull();
    document.querySelector('.menu-new-game').click();

    // The menu must be closed so the creation panel is visible, not hidden behind it.
    expect(document.querySelector('.main-menu-overlay')).toBeNull();
    expect(document.querySelector('.creation-overlay')).not.toBeNull();

    document.querySelector('.creation-skip').click();

    expect(harness.state.characterApplied).toBe(true);
    expect(harness.state.episodeBooted).toBe(true);
    expect(harness.state.playReached).toBe(true);
    expect(harness.flow.getState()).toBe(STATES.PLAY);
    expect(harness.gameState.getCharacter()).not.toBeNull();
    expect(document.querySelector('.creation-overlay')).toBeNull();
    expect(document.querySelector('.main-menu-overlay')).toBeNull();
  });

  it('NEW GAME then CONFIRM (valid default allocation) reaches PLAY', () => {
    const harness = createHarness();
    harness.flow.start();
    harness.flow.afterIntro();

    document.querySelector('.menu-new-game').click();
    expect(document.querySelector('.creation-confirm').disabled).toBe(false);

    document.querySelector('.creation-confirm').click();

    expect(harness.state.characterApplied).toBe(true);
    expect(harness.state.playReached).toBe(true);
    expect(harness.flow.getState()).toBe(STATES.PLAY);
    expect(harness.gameState.getCharacter()).not.toBeNull();
  });

  it('?skipCreation=1 routes NEW GAME straight to EPISODE_BOOT/PLAY with defaults applied', () => {
    const harness = createHarness('?skipCreation=1');
    harness.flow.start();
    harness.flow.afterIntro();

    document.querySelector('.menu-new-game').click();

    // No creation panel should ever mount.
    expect(document.querySelector('.creation-overlay')).toBeNull();
    expect(document.querySelector('.main-menu-overlay')).toBeNull();
    expect(harness.state.episodeBooted).toBe(true);
    expect(harness.state.playReached).toBe(true);
    expect(harness.flow.getState()).toBe(STATES.PLAY);
  });
});
