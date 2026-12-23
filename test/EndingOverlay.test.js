import { describe, it, expect, vi, afterEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import EndingOverlay from '../src/engine/ui/EndingOverlay.js';

function makeRuntime() {
  return {
    lastAccusation: null,
    getTruth() {
      return {
        method: 'Pulled the Necronomicon during migration.',
        motive: 'Cover unauthorised access.',
      };
    },
  };
}

describe('EndingOverlay', () => {
  let overlay;

  afterEach(() => {
    if (overlay) {
      overlay.dispose();
      overlay = null;
    }
    document.body.innerHTML = '';
  });

  function setup() {
    document.body.innerHTML = '<div id="ui-root"></div>';
    const eventBus = new EventBus();
    const gameState = new GameState(eventBus);
    const runtime = makeRuntime();
    const onRetry = vi.fn();
    const onClose = vi.fn();
    overlay = new EndingOverlay(eventBus, gameState, {
      runtime,
      onRetry,
      onClose,
    });
    return { eventBus, gameState, runtime, onRetry, onClose };
  }

  it('shows the good ending on endingReached good and closes on CLOSE', () => {
    const { eventBus, onClose, onRetry } = setup();

    eventBus.emit('endingReached', { kind: 'good' });

    const element = document.querySelector('.ending-overlay');
    expect(element).not.toBeNull();
    expect(element.textContent).toContain(
      'CASE CLOSED — DARKLIB: STATE OF THE ART'
    );
    expect(element.textContent).toContain(
      'Pulled the Necronomicon during migration.'
    );
    const button = element.querySelector('.ending-action');
    expect(button.textContent).toBe('CLOSE');

    button.click();
    expect(document.querySelector('.ending-overlay')).toBeNull();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onRetry).not.toHaveBeenCalled();
  });

  it('shows the bad ending and RETRY CASE resets Composure while keeping progress', () => {
    const { eventBus, gameState, runtime, onRetry, onClose } = setup();
    gameState.decrementLives();
    expect(gameState.getLives()).toBe(2);
    gameState.addClue({ id: 'clue_a', title: 'A' });
    gameState.addHypothesis({ id: 'h', title: 'H' });
    runtime.lastAccusation = { reason: 'WRONG_SUSPECT' };

    eventBus.emit('endingReached', { kind: 'bad' });

    const element = document.querySelector('.ending-overlay');
    expect(element.textContent).toContain(
      'CASE FAILED — WRONG ACCUSATION'
    );
    expect(element.textContent).toContain(
      'The accused does not match the evidence chain.'
    );
    const button = element.querySelector('.ending-action');
    expect(button.textContent).toBe('RETRY CASE');

    button.click();

    expect(document.querySelector('.ending-overlay')).toBeNull();
    expect(gameState.getLives()).toBe(3);
    expect(gameState.hasClue('clue_a')).toBe(true);
    expect(gameState.getHypotheses()).toHaveLength(1);
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('supports direct show and hide', () => {
    setup();
    overlay.show('bad', { reason: 'INSUFFICIENT_EVIDENCE' });
    expect(document.querySelector('.ending-overlay').textContent).toContain(
      'required evidence'
    );
    overlay.hide();
    expect(document.querySelector('.ending-overlay')).toBeNull();
  });
});
