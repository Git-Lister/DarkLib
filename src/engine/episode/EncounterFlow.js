/**
 * EncounterFlow is the deterministic resolver for the non-delegated encounter
 * kinds (bureaucracy, buddy, strangeHappening, sillyGore, action). It reuses
 * the Dialectic/MethodDrift patterns: Faculty takes resolve through
 * `resolveTake`, choices resolve through a deterministic seed hash, success
 * discovers the encounter's clueOutput and logs a small Faculty drift, and
 * failure logs a bad take and applies Composure/Fortitude costs. `boss` and
 * `terminal` encounters are delegated to DialogueFlow/PuzzleRuntime and are
 * never resolved here. No DOM, no network, no LLM.
 */
import { resolveTake, generateTakes } from '../mystery/Dialectic.js';

export const ENCOUNTER_CHOICES = {
  buddy: [
    { index: 0, label: 'OFFER TO HELP', text: 'Volunteer to carry the returns and ask who worked the late shift.' },
    { index: 1, label: 'ASK FOR THE ROTA', text: 'Ask to see the migration rota and check who is double-booked.' },
  ],
  sillyGore: [
    { index: 0, label: 'DUCK', text: 'Drop below the reels before the ink sprays.' },
    { index: 1, label: 'BLOCK', text: 'Hold up the microfilm tray as a shield.' },
    { index: 2, label: 'PAPER-CUT', text: 'Snatch the reel back bare-handed.' },
  ],
  action: [
    { index: 0, label: 'CONFRONT', text: 'Walk straight at whoever is shelving out of order.' },
    { index: 1, label: 'FLANK', text: 'Circle around behind the shelving rows.' },
    { index: 2, label: 'HOLD', text: 'Wait and watch which books they leave in the wrong order.' },
  ],
};

/**
 * Deterministic correct-choice index derived from the encounter id, the
 * zone faculty and the run seed.
 * @param {{ id: string }} encounter
 * @param {string|null} zoneFaculty
 * @param {number} seed
 * @param {number} optionCount
 * @returns {number}
 */
export function correctChoiceIndex(encounter, zoneFaculty, seed, optionCount) {
  const key = `${encounter && encounter.id ? encounter.id : ''}:${zoneFaculty || ''}`;
  let hash = Number.isFinite(seed) ? seed >>> 0 : 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  const count = Number.isInteger(optionCount) && optionCount > 0 ? optionCount : 1;
  return hash % count;
}

/**
 * Returns the options a panel should render for an encounter: Faculty takes
 * for bureaucracy/strangeHappening, or fixed choice buttons otherwise.
 * @param {Object} encounter
 * @param {import('../state/GameState.js').default} gameState
 * @param {string|null} zoneFaculty
 * @param {{ generateTakes?: Function }|null} [dialectic]
 * @returns {{ type: 'takes'|'choices', items: Array<Object> }}
 */
export function getEncounterOptions(encounter, gameState, zoneFaculty = null, dialectic = null) {
  const gen = dialectic && typeof dialectic.generateTakes === 'function'
    ? dialectic.generateTakes
    : generateTakes;
  const kind = encounter && encounter.kind;

  if (kind === 'bureaucracy' || kind === 'strangeHappening') {
    return {
      type: 'takes',
      items: gen({ kind, zoneFaculty }, gameState, { max: 3 }),
    };
  }
  const choices = ENCOUNTER_CHOICES[kind];
  if (Array.isArray(choices)) {
    return { type: 'choices', items: choices.map((choice) => ({ ...choice })) };
  }
  return { type: 'choices', items: [] };
}

/**
 * Resolves one attempt at an encounter.
 * @param {{
 *   encounter: Object,
 *   zoneFaculty?: string|null,
 *   gameState: import('../state/GameState.js').default,
 *   eventBus?: import('../events/EventBus.js').default|null,
 *   methodDrift?: import('../mystery/MethodDrift.js').MethodDrift|null,
 *   runtime?: import('./EpisodeRuntime.js').default|null,
 *   seed?: number,
 *   dialectic?: { resolveTake?: Function }|null
 * }} params
 * @param {{ take?: Object|null, choice?: number|null }} [input]
 * @returns {{
 *   success: boolean,
 *   encounterId: string|null,
 *   kind: string|null,
 *   clueOutput: string|null,
 *   message: string,
 *   alreadyResolved: boolean,
 *   tookFaculty: string|null,
 * }}
 */
export function resolveEncounter(params, { take = null, choice = null } = {}) {
  const {
    encounter,
    zoneFaculty = null,
    gameState,
    eventBus = null,
    methodDrift = null,
    runtime = null,
    seed = 0,
    dialectic = null,
  } = params || {};

  const resolve =
    dialectic && typeof dialectic.resolveTake === 'function'
      ? dialectic.resolveTake
      : resolveTake;

  const encounterId = encounter && encounter.id ? encounter.id : null;
  const kind = encounter && encounter.kind ? encounter.kind : null;
  const difficulty =
    encounter && Number.isInteger(encounter.difficulty) ? encounter.difficulty : 1;

  const noInput = (message) => ({
    success: false,
    encounterId,
    kind,
    clueOutput: null,
    message,
    alreadyResolved: false,
    tookFaculty: null,
  });

  if (!gameState || !encounter || !kind) {
    return noInput('NO ENCOUNTER');
  }

  if (
    runtime &&
    typeof runtime.isEncounterResolved === 'function' &&
    runtime.isEncounterResolved(encounterId)
  ) {
    return {
      success: false,
      encounterId,
      kind,
      clueOutput: null,
      message: 'ENCOUNTER RESOLVED',
      alreadyResolved: true,
      tookFaculty: null,
    };
  }

  let success = false;
  let message = '';
  let tookFaculty = null;

  if (kind === 'bureaucracy') {
    if (!take) return noInput('NO FORM FILED');
    const resolution = resolve(take, { difficulty, penalty: false }, eventBus, gameState);
    tookFaculty = take.facultyId || null;
    if (resolution.success) {
      success = true;
      message = 'FORMS IN ORDER. THE RECORD IS RELEASED WITH RELUCTANT RESPECT.';
    } else {
      message = 'REJECTED. THE FORM LACKS THE CORRECT STAMP.';
      if (difficulty > 0 && typeof gameState.decrementLives === 'function') {
        gameState.decrementLives();
      }
    }
  } else if (kind === 'buddy') {
    const correct = correctChoiceIndex(encounter, zoneFaculty, seed, 2);
    const picked = Number.isInteger(choice) ? choice : -1;
    if (picked === correct) {
      success = true;
      message = 'THE DUTY OFFICER WARMS TO YOU. THEY SLIP YOU WHAT THEY SAW.';
    } else {
      message = 'YOU FUMBLE THE CHECK-IN. THEY TALK ABOUT THE WEATHER INSTEAD.';
      gameState.logBadTake({
        facultyId: zoneFaculty,
        reason: 'BUDDY_FUMBLE',
        context: encounterId,
      });
      if (difficulty >= 2 && typeof gameState.decrementLives === 'function') {
        gameState.decrementLives();
      }
    }
  } else if (kind === 'strangeHappening') {
    if (!take) return noInput('NO INTERPRETATION');
    tookFaculty = take.facultyId || null;
    if (take.facultyId === zoneFaculty) {
      success = true;
      message = 'YOU READ THE ROOM CORRECTLY. THE PATTERN HOLDS.';
    } else {
      message = 'THE ANOMALY SLIPS PAST YOU. SOMETHING REPEATS WHEN IT SHOULD NOT.';
      gameState.logBadTake({
        facultyId: tookFaculty,
        reason: 'PARANOID_MISS',
        context: encounterId,
      });
      if (difficulty >= 1 && typeof gameState.decrementLives === 'function') {
        gameState.decrementLives();
      }
    }
  } else if (kind === 'sillyGore') {
    const correct = correctChoiceIndex(encounter, zoneFaculty, seed, 3);
    const picked = Number.isInteger(choice) ? choice : -1;
    if (picked === correct) {
      success = true;
      message = 'YOU SURVIVE THE INK BATH. THE REEL YIELDS ITS SECRET.';
    } else {
      message = 'THE INK CATCHES YOU SQUARE. THE REEL LAUGHS AT YOU.';
      if (typeof gameState.adjustFortitude === 'function') {
        gameState.adjustFortitude(-1);
      }
    }
  } else if (kind === 'action') {
    const correct = correctChoiceIndex(encounter, zoneFaculty, seed, 3);
    const picked = Number.isInteger(choice) ? choice : -1;
    const facultyValue = zoneFaculty ? gameState.getFaculty(zoneFaculty) ?? 0 : 0;
    if (picked === correct && facultyValue >= difficulty) {
      success = true;
      message = 'YOU MOVE FIRST AND THE SHELVER BACKS DOWN.';
    } else {
      message = 'THE SHELF TOPPLES. YOU CATCH THE WRONG END.';
      if (typeof gameState.adjustFortitude === 'function') {
        gameState.adjustFortitude(-1);
      }
      if (difficulty >= 2 && typeof gameState.decrementLives === 'function') {
        gameState.decrementLives();
      }
    }
  } else if (kind === 'boss' || kind === 'terminal') {
    return {
      success: false,
      encounterId,
      kind,
      clueOutput: null,
      message: 'DELEGATED',
      alreadyResolved: false,
      tookFaculty: null,
    };
  } else {
    return noInput('UNKNOWN ENCOUNTER KIND');
  }

  if (success) {
    const clueOutput = encounter.clueOutput || null;
    if (runtime && clueOutput && typeof runtime.discoverClue === 'function') {
      runtime.discoverClue(clueOutput);
    }
    if (methodDrift && typeof methodDrift.recordFacultyUse === 'function') {
      methodDrift.recordFacultyUse(tookFaculty || zoneFaculty);
    }
    if (runtime && typeof runtime.markEncounterResolved === 'function') {
      runtime.markEncounterResolved(encounterId);
    }
    if (eventBus) {
      eventBus.emit('encounterResolved', {
        encounterId,
        success: true,
        kind,
        clueOutput,
      });
    }
    return {
      success: true,
      encounterId,
      kind,
      clueOutput,
      message,
      alreadyResolved: false,
      tookFaculty,
    };
  }

  if (eventBus) {
    eventBus.emit('encounterResolved', {
      encounterId,
      success: false,
      kind,
      clueOutput: null,
    });
  }
  return {
    success: false,
    encounterId,
    kind,
    clueOutput: null,
    message,
    alreadyResolved: false,
    tookFaculty,
  };
}

export default resolveEncounter;
