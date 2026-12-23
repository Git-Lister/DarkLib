import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import PuzzleRuntime from '../src/engine/puzzle-runtime/PuzzleRuntime.js';

function makePuzzle(overrides = {}) {
  return {
    id: 'p',
    title: 'Test Puzzle',
    prompt: 'Enter the answer.',
    validation: { type: 'exact', answer: 'right' },
    penalty: true,
    failText: 'FAIL TEXT',
    ...overrides,
  };
}

describe('PuzzleModal close behaviour', () => {
  let runtime;
  let now;
  let nowSpy;

  beforeEach(() => {
    document.body.innerHTML = '<div id="ui-root"></div>';
    now = 1000;
    nowSpy = vi.spyOn(performance, 'now').mockImplementation(() => now);
  });

  afterEach(() => {
    if (runtime) {
      runtime.modal.close();
      runtime = null;
    }
    document.body.innerHTML = '';
    if (nowSpy) {
      nowSpy.mockRestore();
      nowSpy = null;
    }
  });

  function setup(puzzle = makePuzzle()) {
    const eventBus = new EventBus();
    const gameState = new GameState(eventBus);
    runtime = new PuzzleRuntime(eventBus, gameState);
    runtime.puzzles = { p: puzzle };
    return { eventBus, gameState };
  }

  it('closes on ESC without penalty, clears wrongCount and emits no puzzleFailed', () => {
    const { eventBus, gameState } = setup();
    const failedHandler = vi.fn();
    eventBus.on('puzzleFailed', failedHandler);

    runtime.openPuzzle('p');
    expect(document.querySelector('.puzzle-close-hint').textContent).toBe(
      '[ESC] CLOSE'
    );
    runtime.submitAnswer('p', 'wrong');
    expect(runtime.getWrongCount('p')).toBe(1);

    window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));

    expect(runtime.modal.element).toBeNull();
    expect(runtime.getCurrentPuzzleId()).toBeNull();
    expect(runtime.getWrongCount('p')).toBe(0);
    expect(gameState.getLives()).toBe(3);
    expect(failedHandler).not.toHaveBeenCalled();
    expect(document.activeElement && document.activeElement.tagName).not.toBe(
      'INPUT'
    );
  });

  it('closes on the close button without penalty or puzzleFailed', () => {
    const { eventBus, gameState } = setup();
    const failedHandler = vi.fn();
    eventBus.on('puzzleFailed', failedHandler);

    runtime.openPuzzle('p');
    const closeButton = document.querySelector('.puzzle-close');
    expect(closeButton).not.toBeNull();
    closeButton.click();

    expect(runtime.modal.element).toBeNull();
    expect(runtime.getCurrentPuzzleId()).toBeNull();
    expect(runtime.getWrongCount('p')).toBe(0);
    expect(gameState.getLives()).toBe(3);
    expect(failedHandler).not.toHaveBeenCalled();
  });

  it('resets wrongCount on close so reopening starts clean after a warning', () => {
    const { gameState } = setup();

    runtime.openPuzzle('p');
    runtime.submitAnswer('p', 'wrong');
    expect(runtime.getWrongCount('p')).toBe(1);
    expect(gameState.getLives()).toBe(3);

    runtime.closePuzzle();
    expect(runtime.getWrongCount('p')).toBe(0);
    expect(runtime.modal.element).toBeNull();
    expect(gameState.getLives()).toBe(3);

    now += 300;
    runtime.openPuzzle('p');
    expect(runtime.modal.element).not.toBeNull();
    expect(runtime.getWrongCount('p')).toBe(0);

    runtime.submitAnswer('p', 'still-wrong');
    expect(runtime.getWrongCount('p')).toBe(1);
    expect(gameState.getLives()).toBe(3);
  });

  it('guards against immediate re-open after close', () => {
    setup();

    runtime.openPuzzle('p');
    runtime.closePuzzle();

    now += 100;
    runtime.openPuzzle('p');
    expect(runtime.modal.element).toBeNull();
    expect(runtime.getCurrentPuzzleId()).toBeNull();

    now += 200;
    runtime.openPuzzle('p');
    expect(runtime.modal.element).not.toBeNull();
    expect(runtime.getCurrentPuzzleId()).toBe('p');
  });
});
