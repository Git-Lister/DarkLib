import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import EpisodeRuntime from '../src/engine/episode/EpisodeRuntime.js';
import TutorialPanel from '../src/engine/ui/TutorialPanel.js';
import Consierge64 from '../src/engine/ui/Consierge64.js';
import {
  TUTORIAL_ACTION_LABEL,
  TUTORIAL_REMINDER,
  TUTORIAL_SCREEN_ONE,
  TUTORIAL_SCREEN_TWO,
  grantTutorialRewards,
  handleTutorialInteraction,
  isTutorialComplete,
} from '../src/engine/episode/TutorialFlow.js';
import { ENTRANCE_TERMINAL_USER_DATA } from '../src/engine/interior/InteriorScene.js';

function setup(seed = 11) {
  const eventBus = new EventBus();
  const gameState = new GameState(eventBus);
  const runtime = new EpisodeRuntime(eventBus, gameState);
  runtime.init({ seed });
  return { eventBus, gameState, runtime };
}

describe('TutorialFlow', () => {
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

  it('first interaction grants library_card, tutorial clues and stage 1 with events', () => {
    const { eventBus, gameState, runtime } = setup();
    const inventoryChanged = vi.fn();
    const clueDiscovered = vi.fn();
    const episodeStageChanged = vi.fn();
    const caseStageChanged = vi.fn();
    eventBus.on('inventoryChanged', inventoryChanged);
    eventBus.on('clueDiscovered', clueDiscovered);
    eventBus.on('episodeStageChanged', episodeStageChanged);
    eventBus.on('caseStageChanged', caseStageChanged);

    let tutorialOptions = null;
    const outcome = handleTutorialInteraction({
      runtime,
      gameState,
      openTutorial: (options) => {
        tutorialOptions = options;
      },
      openReminder: vi.fn(),
    });

    expect(outcome).toEqual({ mode: 'tutorial' });
    expect(tutorialOptions).not.toBeNull();
    expect(gameState.hasItem('library_card')).toBe(false);
    expect(runtime.getStage()).toBe(0);

    tutorialOptions.onAcknowledge();

    expect(gameState.hasItem('library_card')).toBe(true);
    expect(
      gameState.getInventory().filter((item) => item === 'library_card')
    ).toHaveLength(1);
    expect(gameState.hasClue('clue_library_card')).toBe(true);
    expect(gameState.hasClue('clue_intro_merger')).toBe(true);
    expect(runtime.getStage()).toBe(1);
    expect(isTutorialComplete(gameState)).toBe(true);

    expect(inventoryChanged).toHaveBeenCalledTimes(1);
    expect(inventoryChanged.mock.calls[0][0].item).toBe('library_card');
    expect(clueDiscovered).toHaveBeenCalledTimes(2);
    expect(clueDiscovered.mock.calls.map((call) => call[0].clue.id)).toEqual([
      'clue_library_card',
      'clue_intro_merger',
    ]);
    expect(episodeStageChanged).toHaveBeenCalledWith({
      stage: 1,
      previousStage: 0,
    });
    expect(caseStageChanged).toHaveBeenCalledWith({
      stage: 1,
      previousStage: 0,
    });
  });

  it('repeat interaction shows the reminder path without duplicating grants', () => {
    const { eventBus, gameState, runtime } = setup();
    let tutorialOptions = null;
    handleTutorialInteraction({
      runtime,
      gameState,
      openTutorial: (options) => {
        tutorialOptions = options;
      },
    });
    tutorialOptions.onAcknowledge();

    const inventoryChanged = vi.fn();
    const clueDiscovered = vi.fn();
    const episodeStageChanged = vi.fn();
    eventBus.on('inventoryChanged', inventoryChanged);
    eventBus.on('clueDiscovered', clueDiscovered);
    eventBus.on('episodeStageChanged', episodeStageChanged);

    const openTutorial = vi.fn();
    const openReminder = vi.fn();
    const outcome = handleTutorialInteraction({
      runtime,
      gameState,
      openTutorial,
      openReminder,
    });

    expect(outcome).toEqual({
      mode: 'reminder',
      text: TUTORIAL_REMINDER,
    });
    expect(openTutorial).not.toHaveBeenCalled();
    expect(openReminder).toHaveBeenCalledWith({ text: TUTORIAL_REMINDER });
    expect(
      gameState.getInventory().filter((item) => item === 'library_card')
    ).toHaveLength(1);
    expect(gameState.getClues()).toHaveLength(2);
    expect(runtime.getStage()).toBe(1);
    expect(inventoryChanged).not.toHaveBeenCalled();
    expect(clueDiscovered).not.toHaveBeenCalled();
    expect(episodeStageChanged).not.toHaveBeenCalled();
  });

  it('granting rewards twice is idempotent', () => {
    const { eventBus, gameState, runtime } = setup();
    grantTutorialRewards({ runtime, gameState });
    const clueDiscovered = vi.fn();
    const episodeStageChanged = vi.fn();
    eventBus.on('clueDiscovered', clueDiscovered);
    eventBus.on('episodeStageChanged', episodeStageChanged);

    grantTutorialRewards({ runtime, gameState });

    expect(gameState.getInventory()).toEqual(['library_card']);
    expect(gameState.getClues()).toHaveLength(2);
    expect(runtime.getStage()).toBe(1);
    expect(clueDiscovered).not.toHaveBeenCalled();
    expect(episodeStageChanged).not.toHaveBeenCalled();
  });

  it('Consierge64 footer shows objective hint at stage 1 until stacks entry', () => {
    const { eventBus, gameState, runtime } = setup();
    grantTutorialRewards({ runtime, gameState });
    const consierge = new Consierge64(eventBus, gameState, runtime);
    try {
      consierge.mount();
      consierge.open();
      expect(document.querySelector('.c64-footer').textContent).toContain(
        'OBJECTIVE: PROCEED TO MAIN STACKS'
      );

      gameState.setCurrentNodeId('stacks');
      expect(document.querySelector('.c64-footer').textContent).not.toContain(
        'OBJECTIVE: PROCEED TO MAIN STACKS'
      );
    } finally {
      consierge.unmount();
    }
  });

  it('guards missing runtime gracefully', () => {
    const eventBus = new EventBus();
    const gameState = new GameState(eventBus);

    expect(() =>
      grantTutorialRewards({ runtime: null, gameState })
    ).not.toThrow();
    expect(gameState.hasItem('library_card')).toBe(true);
    expect(() =>
      handleTutorialInteraction({ runtime: null, gameState: null })
    ).not.toThrow();
  });

  it('TutorialPanel runs the two-screen sequence and acknowledges once', () => {
    const onAcknowledge = vi.fn();
    panel = new TutorialPanel();
    panel.openTutorial({ onAcknowledge });

    const overlay = document.querySelector('.tutorial-overlay');
    expect(overlay).not.toBeNull();
    expect(overlay.textContent).toContain(TUTORIAL_SCREEN_ONE);
    expect(overlay.textContent).not.toContain(TUTORIAL_ACTION_LABEL);

    const continueButton = overlay.querySelector('.tutorial-action');
    expect(continueButton.textContent).toBe('CONTINUE');
    continueButton.click();

    const secondScreen = document.querySelector('.tutorial-overlay');
    expect(secondScreen.textContent).toContain('John Dalton West');
    expect(secondScreen.textContent).toContain('All Saints Library');
    expect(secondScreen.textContent).toContain('Mancunian Way');
    expect(secondScreen.textContent).toContain('Main Stacks');
    expect(secondScreen.textContent).toContain(TUTORIAL_SCREEN_TWO);
    const issueButton = secondScreen.querySelector('.tutorial-action');
    expect(issueButton.textContent).toBe(TUTORIAL_ACTION_LABEL);

    issueButton.click();
    expect(onAcknowledge).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.tutorial-overlay')).toBeNull();
  });

  it('TutorialPanel reminder shows the exact line and closes on ESC', () => {
    panel = new TutorialPanel();
    panel.openReminder({ text: TUTORIAL_REMINDER });
    expect(document.querySelector('.tutorial-overlay').textContent).toContain(
      TUTORIAL_REMINDER
    );

    window.dispatchEvent(
      new window.KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
    );
    expect(document.querySelector('.tutorial-overlay')).toBeNull();
    expect(panel.isOpen()).toBe(false);
  });

  it('entrance terminal desk is tutorial episode-terminal only', () => {
    expect(ENTRANCE_TERMINAL_USER_DATA).toEqual({
      isEpisodeTerminal: true,
      episodeTerminalKind: 'tutorial',
    });
    expect(ENTRANCE_TERMINAL_USER_DATA.isTerminal).toBeUndefined();
    expect(ENTRANCE_TERMINAL_USER_DATA.puzzleId).toBeUndefined();
  });
});
