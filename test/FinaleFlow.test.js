import { describe, it, expect, vi } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import EpisodeRuntime from '../src/engine/episode/EpisodeRuntime.js';
import {
  FINALE_REPEL_MESSAGE,
  handleFinaleCabinetInteraction,
  hasFinaleCabinetAccess,
} from '../src/engine/episode/FinaleFlow.js';

function setup() {
  const eventBus = new EventBus();
  const gameState = new GameState(eventBus);
  const runtime = new EpisodeRuntime(eventBus, gameState);
  runtime.init({ seed: 17 });
  return { eventBus, gameState, runtime };
}

describe('FinaleFlow cabinet', () => {
  it('repels without clue_stacks_whisper, costs Fortitude and warns', () => {
    const { gameState, runtime } = setup();
    const warning = vi.fn();
    const briefing = vi.fn();
    expect(hasFinaleCabinetAccess(gameState)).toBe(false);

    const result = handleFinaleCabinetInteraction({
      runtime,
      gameState,
      openBriefing: briefing,
      showWarning: warning,
    });

    expect(result.opened).toBe(false);
    expect(result.message).toBe(FINALE_REPEL_MESSAGE);
    expect(warning).toHaveBeenCalledWith(FINALE_REPEL_MESSAGE);
    expect(briefing).not.toHaveBeenCalled();
    expect(gameState.getFortitude()).toBe(2);
    expect(gameState.getLives()).toBe(3);
    expect(gameState.hasClue('clue_necronomicon_slip')).toBe(false);
  });

  it('opens with clue_stacks_whisper, reveals the slip and advances 3 -> 4', () => {
    const { gameState, runtime } = setup();
    runtime.discoverClue('clue_stacks_whisper');
    runtime.setStage(3);
    const warning = vi.fn();
    const briefing = vi.fn();

    const result = handleFinaleCabinetInteraction({
      runtime,
      gameState,
      openBriefing: briefing,
      showWarning: warning,
    });

    expect(result.opened).toBe(true);
    expect(result.message).toBeNull();
    expect(warning).not.toHaveBeenCalled();
    expect(briefing).toHaveBeenCalledTimes(1);
    expect(gameState.hasClue('clue_necronomicon_slip')).toBe(true);
    expect(runtime.getStage()).toBe(4);
    expect(gameState.getFortitude()).toBe(3);
  });
});
