/**
 * Pure finale-cabinet resolution for the base scenario. The restricted
 * cabinet only opens once the player has heard what the Main Stacks are
 * whispering; failed attempts damage Fortitude instead of Composure.
 */

export const FINALE_CABINET_CLUE = 'clue_stacks_whisper';
export const FINALE_REPEL_MESSAGE =
  'THE CABINET REPELS YOU. FORTITUDE DAMAGED.';

/**
 * Checks whether the player has the clue needed to open the finale cabinet.
 * @param {import('../state/GameState.js').default|null} gameState
 * @returns {boolean}
 */
export function hasFinaleCabinetAccess(gameState) {
  return Boolean(
    gameState &&
      typeof gameState.hasClue === 'function' &&
      gameState.hasClue(FINALE_CABINET_CLUE)
  );
}

/**
 * Resolves one use of the Forbidden Collections cabinet.
 * Without the required stack clue, costs 1 Fortitude and shows a warning.
 * With the clue, reveals the Necronomicon slip, advances stage 3 -> 4 and
 * opens the finale briefing.
 * @param {{
 *   runtime?: import('./EpisodeRuntime.js').default|null,
 *   gameState?: import('../state/GameState.js').default|null,
 *   openBriefing?: (() => void)|null,
 *   showWarning?: ((message: string) => void)|null
 * }} params
 * @returns {{ opened: boolean, message: string|null, gameOver?: boolean }}
 */
export function handleFinaleCabinetInteraction({
  runtime = null,
  gameState = null,
  openBriefing = null,
  showWarning = null,
} = {}) {
  if (!hasFinaleCabinetAccess(gameState)) {
    let result = { value: 0, gameOver: false };
    if (gameState && typeof gameState.adjustFortitude === 'function') {
      result = gameState.adjustFortitude(-1);
    }
    if (typeof showWarning === 'function') {
      showWarning(FINALE_REPEL_MESSAGE);
    }
    return {
      opened: false,
      message: FINALE_REPEL_MESSAGE,
      gameOver: Boolean(result && result.gameOver),
    };
  }

  if (runtime && typeof runtime.discoverClue === 'function') {
    runtime.discoverClue('clue_necronomicon_slip');
  }
  if (
    runtime &&
    typeof runtime.getStage === 'function' &&
    typeof runtime.setStage === 'function' &&
    runtime.getStage() === 3
  ) {
    runtime.setStage(4);
  }
  if (typeof openBriefing === 'function') {
    openBriefing();
  }
  return { opened: true, message: null };
}

export default handleFinaleCabinetInteraction;
