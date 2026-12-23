import { describe, it, expect, vi } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import { BootFlow, STATES, parseBootFlags } from '../src/engine/boot/BootFlow.js';

describe('parseBootFlags', () => {
  it('parses skip flags and an integer seed', () => {
    expect(parseBootFlags('?skipIntro=1&skipCreation=1&skipMenu=1&seed=42')).toEqual({
      skipIntro: true,
      skipCreation: true,
      skipMenu: true,
      seed: 42,
    });
  });

  it('defaults everything off and ignores malformed seed', () => {
    expect(parseBootFlags('')).toEqual({
      skipIntro: false,
      skipCreation: false,
      skipMenu: false,
      seed: null,
    });
    expect(parseBootFlags('?seed=nope&skipIntro=0')).toEqual({
      skipIntro: false,
      skipCreation: false,
      skipMenu: false,
      seed: null,
    });
  });
});

describe('BootFlow', () => {
  function makeFlow(urlSearch = '') {
    const eventBus = new EventBus();
    const flow = new BootFlow({ urlSearch, eventBus });
    return { eventBus, flow };
  }

  it('runs the full default sequence INTRO -> MENU -> CREATION -> EPISODE_BOOT -> PLAY', () => {
    const { flow } = makeFlow();
    expect(flow.getState()).toBeNull();

    expect(flow.start()).toBe(STATES.INTRO);
    expect(flow.afterIntro()).toBe(STATES.MENU);
    expect(flow.onNewGame()).toBe(STATES.CREATION);
    expect(flow.onCreationComplete()).toBe(STATES.EPISODE_BOOT);
    expect(flow.onEpisodeBootComplete()).toBe(STATES.PLAY);
  });

  it('emits bootStateChanged once per state change', () => {
    const { eventBus, flow } = makeFlow();
    const handler = vi.fn();
    eventBus.on('bootStateChanged', handler);

    flow.start();
    flow.afterIntro();
    flow.onNewGame();
    flow.onCreationComplete();
    flow.onEpisodeBootComplete();

    expect(handler.mock.calls.map((call) => call[0].state)).toEqual([
      STATES.INTRO,
      STATES.MENU,
      STATES.CREATION,
      STATES.EPISODE_BOOT,
      STATES.PLAY,
    ]);
  });

  it('skipMenu jumps straight to CREATION, and skipCreation skips to EPISODE_BOOT', () => {
    const { flow } = makeFlow('?skipMenu=1');
    expect(flow.start()).toBe(STATES.CREATION);

    const { flow: flow2 } = makeFlow('?skipMenu=1&skipCreation=1');
    expect(flow2.start()).toBe(STATES.EPISODE_BOOT);
  });

  it('skipIntro lands on MENU', () => {
    const { flow } = makeFlow('?skipIntro=1');
    expect(flow.start()).toBe(STATES.MENU);
  });

  it('onNewGame with skipCreation goes straight to EPISODE_BOOT from MENU', () => {
    const { flow } = makeFlow('?skipCreation=1');
    flow.start();
    flow.afterIntro();
    expect(flow.onNewGame()).toBe(STATES.EPISODE_BOOT);
  });

  it('does not double-transition (single-fire)', () => {
    const { eventBus, flow } = makeFlow();
    const handler = vi.fn();
    eventBus.on('bootStateChanged', handler);

    flow.start();
    flow.afterIntro();
    // Calling afterIntro again from MENU must not fire or change state.
    expect(flow.afterIntro()).toBe(STATES.MENU);

    flow.onNewGame();
    expect(flow.getState()).toBe(STATES.CREATION);
    // onNewGame from CREATION is ignored (transition guard).
    expect(flow.onNewGame()).toBe(STATES.CREATION);
    // Re-setting the current state is idempotent and does not re-emit.
    flow.setState(STATES.CREATION);

    expect(handler.mock.calls.map((call) => call[0].state)).toEqual([
      STATES.INTRO,
      STATES.MENU,
      STATES.CREATION,
    ]);
  });

  it('exposes parsed flags via getFlags', () => {
    const { flow } = makeFlow('?seed=7&skipIntro=1');
    expect(flow.getFlags()).toEqual({
      skipIntro: true,
      skipCreation: false,
      skipMenu: false,
      seed: 7,
    });
  });
});
