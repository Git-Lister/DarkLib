/**
 * Pure onboarding flow for the entrance terminal desk: checks whether the
 * library card has already been issued, opens the first-time tutorial or a
 * short reminder, and performs the one-time grants.
 */

export const TUTORIAL_TITLE = 'DARKLIB :: CONSIRGE64 v1.0';
export const TUTORIAL_SCREEN_ONE =
  'DARKLIB :: CONSIRGE64 v1.0 — WELCOME, NEW COMPLIANCE OFFICER. ISSUING LIBRARY CARD...';
export const TUTORIAL_SCREEN_TWO =
  "DarkLib is the former John Dalton West building, running state-of-the-art (janky) systems. The old All Saints Library was demolished beyond Mancunian Way; something has been flooding under the Way into DarkLib's systems. Objective: proceed to Main Stacks, interview staff, and investigate anomalies.";
export const TUTORIAL_OBJECTIVE = 'OBJECTIVE: PROCEED TO MAIN STACKS';
export const TUTORIAL_ACTION_LABEL = 'ACKNOWLEDGE / ISSUE CARD';
export const TUTORIAL_REMINDER =
  'CONSIRGE64: WELCOME BACK, COMPLIANCE OFFICER. PROCEED TO MAIN STACKS.';

/**
 * Returns true once the entrance tutorial has granted the card/clue or the
 * case has advanced beyond stage 0.
 * @param {import('../state/GameState.js').default|null} gameState
 * @returns {boolean}
 */
export function isTutorialComplete(gameState) {
  if (!gameState) return false;
  if (
    typeof gameState.hasClue === 'function' &&
    gameState.hasClue('clue_library_card')
  ) {
    return true;
  }
  if (
    typeof gameState.hasItem === 'function' &&
    gameState.hasItem('library_card')
  ) {
    return true;
  }
  if (typeof gameState.getCaseState === 'function') {
    const caseState = gameState.getCaseState();
    if (caseState && typeof caseState.stage === 'number' && caseState.stage >= 1) {
      return true;
    }
  }
  return false;
}

/**
 * Grants the tutorial rewards idempotently. Guards against a missing runtime
 * or game state during tests/early boot.
 * @param {{
 *   runtime?: import('./EpisodeRuntime.js').default|null,
 *   gameState?: import('../state/GameState.js').default|null
 * }} params
 * @returns {{ itemGranted: boolean, clueResults: boolean[], stageSet: boolean }}
 */
export function grantTutorialRewards({ runtime = null, gameState = null } = {}) {
  const result = { itemGranted: false, clueResults: [], stageSet: false };
  if (!gameState) return result;

  const hadCard =
    typeof gameState.hasItem === 'function' &&
    gameState.hasItem('library_card');
  if (typeof gameState.addToInventory === 'function') {
    gameState.addToInventory('library_card');
    result.itemGranted = !hadCard;
  }

  if (runtime && typeof runtime.discoverClue === 'function') {
    result.clueResults.push(runtime.discoverClue('clue_library_card'));
    result.clueResults.push(runtime.discoverClue('clue_intro_merger'));
  }

  if (runtime && typeof runtime.setStage === 'function') {
    const stage =
      typeof runtime.getStage === 'function' ? runtime.getStage() : 0;
    if (!Number.isInteger(stage) || stage < 1) {
      runtime.setStage(1);
      result.stageSet = true;
    }
  }

  return result;
}

/**
 * Handles a tutorial terminal interaction: first-time click opens the tutorial
 * (with an acknowledge callback that grants rewards), later clicks open the
 * short reminder path without duplicating any grants.
 * @param {{
 *   runtime?: import('./EpisodeRuntime.js').default|null,
 *   gameState?: import('../state/GameState.js').default|null,
 *   openTutorial?: (options: { onAcknowledge: () => void }) => void,
 *   openReminder?: (options: { text: string }) => void
 * }} params
 * @returns {{ mode: 'tutorial'|'reminder', text?: string }}
 */
export function handleTutorialInteraction({
  runtime = null,
  gameState = null,
  openTutorial = null,
  openReminder = null,
} = {}) {
  if (isTutorialComplete(gameState)) {
    if (typeof openReminder === 'function') {
      openReminder({ text: TUTORIAL_REMINDER });
    }
    return { mode: 'reminder', text: TUTORIAL_REMINDER };
  }

  const options = {
    onAcknowledge: () => {
      grantTutorialRewards({ runtime, gameState });
    },
  };
  if (typeof openTutorial === 'function') {
    openTutorial(options);
  }
  return { mode: 'tutorial' };
}

export default handleTutorialInteraction;
