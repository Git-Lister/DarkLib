import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import EpisodeRuntime from '../src/engine/episode/EpisodeRuntime.js';
import EncounterPanel from '../src/engine/ui/EncounterPanel.js';

function setup(seed = 42) {
  const eventBus = new EventBus();
  const gameState = new GameState(eventBus);
  const runtime = new EpisodeRuntime(eventBus, gameState);
  runtime.init({ seed });
  return { eventBus, gameState, runtime };
}

function key(keyValue) {
  const event = new window.KeyboardEvent('keydown', {
    key: keyValue,
    code: keyValue === 'w' ? 'KeyW' : undefined,
    bubbles: true,
    cancelable: true,
  });
  window.dispatchEvent(event);
  return event;
}

describe('EncounterPanel', () => {
  let panel;
  let ctx;

  beforeEach(() => {
    document.body.innerHTML = '<div id="ui-root"></div>';
    ctx = setup();
  });

  afterEach(() => {
    if (panel) {
      panel.close(false);
      panel = null;
    }
    document.body.innerHTML = '';
  });

  it('opens with choice options and resolves through the onResolve callback', () => {
    const onResolve = vi.fn();
    panel = new EncounterPanel();
    panel.open({
      encounter: ctx.runtime.getEncounterById('stacks_encounter'),
      zoneFaculty: 'bluntForce',
      gameState: ctx.gameState,
      eventBus: ctx.eventBus,
      runtime: ctx.runtime,
      seed: 42,
      onResolve,
    });

    expect(document.querySelector('.encounter-overlay')).not.toBeNull();
    expect(document.querySelectorAll('.encounter-choice')).toHaveLength(2);

    document.querySelector('.encounter-choice').click();

    expect(onResolve).toHaveBeenCalledTimes(1);
    const result = onResolve.mock.calls[0][0];
    expect(typeof result.success).toBe('boolean');
    expect(result.encounterId).toBe('stacks_encounter');
    expect(document.querySelector('.encounter-log-line')).not.toBeNull();
  });

  it('renders Faculty takes for bureaucracy and resolves via a take click', () => {
    const onResolve = vi.fn();
    panel = new EncounterPanel();
    panel.open({
      encounter: ctx.runtime.getEncounterById('registry_encounter'),
      zoneFaculty: 'statute',
      gameState: ctx.gameState,
      eventBus: ctx.eventBus,
      runtime: ctx.runtime,
      seed: 42,
      onResolve,
    });

    expect(document.querySelectorAll('.encounter-take').length).toBeGreaterThan(0);
    document.querySelector('.encounter-take').click();
    expect(onResolve).toHaveBeenCalledTimes(1);
  });

  it('shows ENCOUNTER RESOLVED when the encounter is already resolved', () => {
    ctx.runtime.markEncounterResolved('stacks_encounter');
    panel = new EncounterPanel();
    panel.open({
      encounter: ctx.runtime.getEncounterById('stacks_encounter'),
      zoneFaculty: 'bluntForce',
      gameState: ctx.gameState,
      runtime: ctx.runtime,
    });

    expect(document.querySelector('.encounter-empty').textContent).toBe(
      'ENCOUNTER RESOLVED'
    );
    expect(document.querySelectorAll('.encounter-choice')).toHaveLength(0);
  });

  it('closes on ESC and blocks movement keys while open', () => {
    panel = new EncounterPanel();
    panel.open({
      encounter: ctx.runtime.getEncounterById('stacks_encounter'),
      zoneFaculty: 'bluntForce',
      gameState: ctx.gameState,
      runtime: ctx.runtime,
    });

    const movement = key('w');
    expect(movement.defaultPrevented).toBe(true);
    expect(document.querySelector('.encounter-overlay')).not.toBeNull();

    key('Escape');
    expect(document.querySelector('.encounter-overlay')).toBeNull();
    expect(panel.isOpen()).toBe(false);
  });

  it('CLOSE button removes the overlay', () => {
    panel = new EncounterPanel();
    panel.open({
      encounter: ctx.runtime.getEncounterById('stacks_encounter'),
      zoneFaculty: 'bluntForce',
      gameState: ctx.gameState,
      runtime: ctx.runtime,
    });

    document.querySelector('.encounter-continue').click();
    expect(document.querySelector('.encounter-overlay')).toBeNull();
  });
});
