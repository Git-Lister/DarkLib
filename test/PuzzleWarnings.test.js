import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import PuzzleRuntime from '../src/engine/puzzle-runtime/PuzzleRuntime.js';
import PuzzleLoader from '../src/engine/puzzle-runtime/PuzzleLoader.js';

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

describe('PuzzleRuntime warning buffer', () => {
  let runtime;

  beforeEach(() => {
    document.body.innerHTML = '<div id="ui-root"></div>';
  });

  afterEach(() => {
    if (runtime) {
      runtime.modal.close();
      runtime = null;
    }
    document.body.innerHTML = '';
  });

  function setup(puzzle) {
    const eventBus = new EventBus();
    const gameState = new GameState(eventBus);
    runtime = new PuzzleRuntime(eventBus, gameState);
    runtime.puzzles = { p: puzzle };
    return { eventBus, gameState };
  }

  it('defaults to two warnings before penalty and uses the default warning text', () => {
    const { eventBus, gameState } = setup(makePuzzle());
    const warningHandler = vi.fn();
    const failedHandler = vi.fn();
    eventBus.on('puzzleWarning', warningHandler);
    eventBus.on('puzzleFailed', failedHandler);

    runtime.openPuzzle('p');
    expect(document.querySelector('.puzzle-hint')).toBeNull();

    runtime.submitAnswer('p', 'wrong-1');
    expect(runtime.getWrongCount('p')).toBe(1);
    expect(gameState.getLives()).toBe(3);
    expect(failedHandler).not.toHaveBeenCalled();
    expect(warningHandler).toHaveBeenLastCalledWith({
      puzzleId: 'p',
      wrongCount: 1,
      warning: 'THAT IS NOT CORRECT. COMPOSURE HELD.',
      remaining: 2,
    });

    runtime.submitAnswer('p', 'wrong-2');
    expect(runtime.getWrongCount('p')).toBe(2);
    expect(gameState.getLives()).toBe(3);
    expect(failedHandler).not.toHaveBeenCalled();
    expect(warningHandler).toHaveBeenLastCalledWith({
      puzzleId: 'p',
      wrongCount: 2,
      warning: 'THAT IS NOT CORRECT. COMPOSURE HELD.',
      remaining: 1,
    });

    runtime.submitAnswer('p', 'wrong-3');
    expect(runtime.getWrongCount('p')).toBe(3);
    expect(gameState.getLives()).toBe(2);
    expect(warningHandler).toHaveBeenCalledTimes(2);
    expect(failedHandler).toHaveBeenCalledTimes(1);
    expect(failedHandler).toHaveBeenCalledWith({
      puzzleId: 'p',
      failText: 'FAIL TEXT',
    });
  });

  it('uses thematic warnings in order', () => {
    const { eventBus, gameState } = setup(
      makePuzzle({ warnings: ['FIRST WARNING', 'SECOND WARNING'] })
    );
    const warningHandler = vi.fn();
    eventBus.on('puzzleWarning', warningHandler);

    runtime.openPuzzle('p');
    runtime.submitAnswer('p', 'a');
    runtime.submitAnswer('p', 'b');

    expect(gameState.getLives()).toBe(3);
    expect(warningHandler.mock.calls[0][0]).toMatchObject({
      warning: 'FIRST WARNING',
      remaining: 2,
    });
    expect(warningHandler.mock.calls[1][0]).toMatchObject({
      warning: 'SECOND WARNING',
      remaining: 1,
    });
  });

  it('warningsBeforePenalty 0 triggers penalty and fail on the first wrong answer', () => {
    const { eventBus, gameState } = setup(
      makePuzzle({ warningsBeforePenalty: 0 })
    );
    const warningHandler = vi.fn();
    const failedHandler = vi.fn();
    eventBus.on('puzzleWarning', warningHandler);
    eventBus.on('puzzleFailed', failedHandler);

    runtime.openPuzzle('p');
    runtime.submitAnswer('p', 'wrong');

    expect(warningHandler).not.toHaveBeenCalled();
    expect(gameState.getLives()).toBe(2);
    expect(failedHandler).toHaveBeenCalledTimes(1);
    expect(failedHandler).toHaveBeenCalledWith({
      puzzleId: 'p',
      failText: 'FAIL TEXT',
    });
  });

  it('warningsBeforePenalty 1 warns once then penalizes on the second wrong answer', () => {
    const { eventBus, gameState } = setup(
      makePuzzle({ warningsBeforePenalty: 1 })
    );
    const warningHandler = vi.fn();
    const failedHandler = vi.fn();
    eventBus.on('puzzleWarning', warningHandler);
    eventBus.on('puzzleFailed', failedHandler);

    runtime.openPuzzle('p');
    runtime.submitAnswer('p', 'wrong-1');
    expect(warningHandler).toHaveBeenCalledTimes(1);
    expect(warningHandler).toHaveBeenCalledWith({
      puzzleId: 'p',
      wrongCount: 1,
      warning: 'THAT IS NOT CORRECT. COMPOSURE HELD.',
      remaining: 1,
    });
    expect(gameState.getLives()).toBe(3);
    expect(failedHandler).not.toHaveBeenCalled();

    runtime.submitAnswer('p', 'wrong-2');
    expect(warningHandler).toHaveBeenCalledTimes(1);
    expect(gameState.getLives()).toBe(2);
    expect(failedHandler).toHaveBeenCalledTimes(1);
  });

  it('solves after one warning without ever applying a penalty', () => {
    const { eventBus, gameState } = setup(makePuzzle());
    const solvedHandler = vi.fn();
    const failedHandler = vi.fn();
    eventBus.on('puzzleSolved', solvedHandler);
    eventBus.on('puzzleFailed', failedHandler);

    runtime.openPuzzle('p');
    runtime.submitAnswer('p', 'wrong');
    expect(gameState.getLives()).toBe(3);

    runtime.submitAnswer('p', 'right');
    expect(gameState.isSolved('p')).toBe(true);
    expect(solvedHandler).toHaveBeenCalledWith({ puzzleId: 'p' });
    expect(failedHandler).not.toHaveBeenCalled();
    expect(gameState.getLives()).toBe(3);
    expect(runtime.modal.element).toBeNull();
    expect(runtime.getWrongCount('p')).toBe(0);
  });

  it('resets wrongCount when the modal closes or the puzzle reopens', () => {
    setup(makePuzzle());

    runtime.openPuzzle('p');
    runtime.submitAnswer('p', 'wrong');
    expect(runtime.getWrongCount('p')).toBe(1);

    runtime.openPuzzle('p');
    expect(runtime.getWrongCount('p')).toBe(0);

    runtime.submitAnswer('p', 'wrong');
    expect(runtime.getWrongCount('p')).toBe(1);
    runtime.modal.close();
    expect(runtime.getWrongCount('p')).toBe(0);
  });

  it('shows hint and amber warnings in the modal, keeps input, and clears warning on submit', () => {
    const { gameState } = setup(
      makePuzzle({
        hint: 'READ THE CATALOGUE SLIP',
        warnings: ['THE TERMINAL CHIDES YOU.'],
        warningsBeforePenalty: 2,
      })
    );

    runtime.openPuzzle('p');
    expect(document.querySelector('.puzzle-hint').textContent).toBe(
      'HINT: READ THE CATALOGUE SLIP'
    );
    const input = document.querySelector('input');
    const submitButton = document.querySelector('button');
    const warning = document.querySelector('.puzzle-warning');
    const fail = document.querySelector('.puzzle-fail');

    input.value = 'wrong';
    submitButton.click();

    expect(warning.style.display).toBe('block');
    expect(warning.style.color).toBe('rgb(138, 90, 0)');
    expect(warning.textContent).toContain('THE TERMINAL CHIDES YOU.');
    expect(warning.textContent).toContain('COMPOSURE HELD (2 WARNINGS REMAINING).');
    expect(input.value).toBe('wrong');
    expect(gameState.getLives()).toBe(3);

    submitButton.click();
    expect(warning.textContent).toContain('COMPOSURE HELD (1 WARNING REMAINING).');
    expect(input.value).toBe('wrong');
    expect(gameState.getLives()).toBe(3);

    submitButton.click();
    expect(gameState.getLives()).toBe(2);
    expect(fail.style.display).toBe('block');
    expect(fail.style.color).toBe('rgb(176, 0, 32)');
    expect(fail.textContent).toBe('FAIL TEXT');
    expect(warning.style.display).toBe('none');
  });

  it('library-card-catalogue YAML includes warningsBeforePenalty, hint and warnings', async () => {
    const loader = new PuzzleLoader();
    const puzzles = await loader.loadPuzzles();
    const puzzle = puzzles['library-card-catalogue'];

    expect(puzzle).toBeDefined();
    expect(puzzle.warningsBeforePenalty).toBe(2);
    expect(typeof puzzle.hint).toBe('string');
    expect(puzzle.hint.trim().length).toBeGreaterThan(0);
    expect(Array.isArray(puzzle.warnings)).toBe(true);
    expect(puzzle.warnings.length).toBeGreaterThanOrEqual(1);
    expect(puzzle.warnings.every((warning) => typeof warning === 'string')).toBe(true);
  });
});
