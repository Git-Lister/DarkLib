import { describe, it, expect, afterEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import EpisodeRuntime from '../src/engine/episode/EpisodeRuntime.js';
import Consierge64 from '../src/engine/ui/Consierge64.js';
import {
  grantTutorialRewards,
  isTutorialComplete,
} from '../src/engine/episode/TutorialFlow.js';

describe('Consierge64 HUD gating', () => {
  let consierge;

  function setup() {
    const eventBus = new EventBus();
    const gameState = new GameState(eventBus);
    const runtime = new EpisodeRuntime(eventBus, gameState);
    runtime.init({ seed: 11 });
    consierge = new Consierge64(eventBus, gameState, runtime);
    return { eventBus, gameState, runtime };
  }

  afterEach(() => {
    if (consierge) {
      consierge.unmount();
      consierge = null;
    }
    document.body.innerHTML = '';
  });

  function key(keyValue) {
    return document.dispatchEvent(
      new window.KeyboardEvent('keydown', {
        key: keyValue,
        bubbles: true,
        cancelable: true,
      })
    );
  }

  it('is locked before tutorial: no HUD button and ~ does nothing', () => {
    const { gameState } = setup();
    expect(isTutorialComplete(gameState)).toBe(false);
    expect(consierge.mounted).toBe(false);
    expect(document.querySelector('.c64-hud-btn')).toBeNull();

    key('~');
    expect(document.querySelector('.c64-overlay')).toBeNull();
  });

  it('unlocks after tutorial grants library_card and mounts the HUD button', () => {
    const { gameState, runtime } = setup();
    grantTutorialRewards({ runtime, gameState });
    expect(isTutorialComplete(gameState)).toBe(true);

    consierge.mount();
    expect(document.querySelector('.c64-hud-btn')).not.toBeNull();
    expect(document.querySelector('.c64-hud-btn').textContent).toBe('CONSIRGE64');
  });

  it('~ toggles the terminal once unlocked', () => {
    const { gameState, runtime } = setup();
    grantTutorialRewards({ runtime, gameState });
    consierge.mount();

    key('~');
    expect(document.querySelector('.c64-overlay')).not.toBeNull();

    key('~');
    expect(document.querySelector('.c64-overlay')).toBeNull();
  });

  it('mounting twice does not duplicate the HUD button', () => {
    const { gameState, runtime } = setup();
    grantTutorialRewards({ runtime, gameState });
    consierge.mount();
    consierge.mount();

    expect(document.querySelectorAll('.c64-hud-btn')).toHaveLength(1);
  });

  it('unmount then remount keeps a single button and restores ~ behaviour', () => {
    const { gameState, runtime } = setup();
    grantTutorialRewards({ runtime, gameState });
    consierge.mount();
    consierge.unmount();
    expect(document.querySelector('.c64-hud-btn')).toBeNull();

    consierge.mount();
    expect(document.querySelectorAll('.c64-hud-btn')).toHaveLength(1);
    key('~');
    expect(document.querySelector('.c64-overlay')).not.toBeNull();
  });
});
