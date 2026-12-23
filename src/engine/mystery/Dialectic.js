/**
 * Deterministic Dialectic takes and resolution for the mystery layer. No DOM,
 * no network, no LLM calls.
 */
import { FACULTY_IDS, FACULTIES } from './Faculties.js';

export const DIALECTIC_TEMPLATES = {
  generic: {
    statute: {
      label: 'CITE PROCEDURE',
      text: 'The record is admissible only if the procedure was followed to the letter.',
    },
    forensics: {
      label: 'CROSS-REFERENCE',
      text: 'Compare the document against its duplicate; the anomaly is in the discrepancy.',
    },
    auteur: {
      label: 'THEATRICAL FRAMING',
      text: 'Frame the scene so the culprit entrance is already a confession.',
    },
    deadpan: {
      label: 'DEFLATE THE MOMENT',
      text: 'State the obvious logistics and let the melodrama collapse under its own weight.',
    },
    bluntForce: {
      label: 'DIRECT PRESSURE',
      text: 'Ask the question directly and refuse to move until it is answered.',
    },
    reception: {
      label: 'READ THE ROOM',
      text: 'Watch what they avoid saying and offer the trust they are desperate for.',
    },
    paranoidSignal: {
      label: 'PATTERN TRACE',
      text: 'Follow the coincidence until the hidden signal repeats.',
    },
  },
  interrogate: {
    statute: {
      label: 'CITE PROCEDURE',
      text: 'Ask for the official register and read the exact wording back to them.',
    },
    forensics: {
      label: 'DOCUMENT AUDIT',
      text: 'Challenge each timestamp against the microfilm index and note the gaps.',
    },
    auteur: {
      label: 'THEATRICAL FRAMING',
      text: 'Cast the suspect as the lead in your version of events and watch for the flinch.',
    },
    deadpan: {
      label: 'FLAT CONTRADICTION',
      text: 'Repeat their claim without emphasis and wait for the silence to do the work.',
    },
    bluntForce: {
      label: 'DIRECT PRESSURE',
      text: 'Put the question on the table and refuse to let them step around it.',
    },
    reception: {
      label: 'SOFT DISCLOSURE',
      text: 'Acknowledge their worry first; the useful detail usually follows the trust.',
    },
    paranoidSignal: {
      label: 'SIGNAL PROBE',
      text: 'Ask about the small repetition they mentioned; the pattern will either hold or break.',
    },
  },
  inspect: {
    statute: {
      label: 'CHECK THE STAMP',
      text: 'Inspect the official marks, signatures, and filing sequence.',
    },
    forensics: {
      label: 'MICROFILM COMPARE',
      text: 'Compare the physical record with its index entry for missing or altered details.',
    },
    auteur: {
      label: 'SCENE READ',
      text: 'Read the room as a stage set: entrances, props, and who benefits from the blocking.',
    },
    deadpan: {
      label: 'LOGISTICS CHECK',
      text: 'Check who had keys, shifts, and a plausible reason to be there.',
    },
    bluntForce: {
      label: 'FORCE THE DRAWER',
      text: 'Open the obvious physical space and make the hidden object impossible to ignore.',
    },
    reception: {
      label: 'READ THE ATMOSPHERE',
      text: 'Notice what the room is trying not to show you.',
    },
    paranoidSignal: {
      label: 'ANOMALY SCAN',
      text: 'Look for the detail that repeats when it should not.',
    },
  },
  accuse_preview: {
    statute: {
      label: 'CHARGE IN WRITING',
      text: 'Draft the accusation in exact procedural language and cite each required record.',
    },
    forensics: {
      label: 'EVIDENCE CHAIN',
      text: 'Present the audited sequence of documents before naming the culprit.',
    },
    auteur: {
      label: 'GRAND FINALE',
      text: 'Deliver the accusation as a closing scene with the culprit already cornered.',
    },
    deadpan: {
      label: 'PLAIN STATEMENT',
      text: 'State the conclusion without flourish and let the evidence stand.',
    },
    bluntForce: {
      label: 'DIRECT ACCUSATION',
      text: 'Name the culprit plainly and demand an explanation.',
    },
    reception: {
      label: 'TRUST APPEAL',
      text: 'Give the culprit a chance to explain; the confession may come from being heard.',
    },
    paranoidSignal: {
      label: 'EXPOSE THE PATTERN',
      text: 'Lay out the repeating signal and show why only one culprit fits it.',
    },
  },
  combine: {
    statute: {
      label: 'FILE THE LINK',
      text: 'Enter the connection as a formal cross-reference in the record.',
    },
    forensics: {
      label: 'MATCH THE RECORDS',
      text: 'Join the two records where their details corroborate each other.',
    },
    auteur: {
      label: 'CUT THE SCENE',
      text: 'Edit the two clues into one narrative beat that points to the truth.',
    },
    deadpan: {
      label: 'PRACTICAL LINK',
      text: 'Connect the two facts by their plainest shared cause.',
    },
    bluntForce: {
      label: 'NAIL THEM TOGETHER',
      text: 'Force the two clues into the same frame until the contradiction shows.',
    },
    reception: {
      label: 'HEARD BETWEEN LINES',
      text: 'Combine what was said with what was left unsaid.',
    },
    paranoidSignal: {
      label: 'JOIN THE SIGNAL',
      text: 'Cross the two anomalies until the repeating pattern becomes visible.',
    },
  },
};

/**
 * Generates deterministic Dialectic takes for the current context.
 * @param {Object} context
 * @param {import('../state/GameState.js').default} gameState
 * @param {{ max?: number, facultyIds?: string[]|null }} [options]
 * @returns {Array<Object>}
 */
export function generateTakes(context = {}, gameState, { max = 3, facultyIds = null } = {}) {
  const kind = (context && context.kind) || 'generic';
  const limit = Number.isInteger(max) && max > 0 ? max : 3;

  let chosen;
  if (Array.isArray(facultyIds)) {
    chosen = facultyIds
      .filter((id, index, list) => FACULTY_IDS.includes(id) && list.indexOf(id) === index)
      .slice(0, limit);
  } else {
    chosen = [...FACULTY_IDS]
      .sort((a, b) => {
        const valueDiff = gameState.getFaculty(b) - gameState.getFaculty(a);
        if (valueDiff !== 0) return valueDiff;
        return FACULTY_IDS.indexOf(a) - FACULTY_IDS.indexOf(b);
      })
      .slice(0, limit);
  }

  const templates = DIALECTIC_TEMPLATES[kind] || DIALECTIC_TEMPLATES.generic;
  return chosen.map((facultyId) => {
    const template = templates[facultyId] || DIALECTIC_TEMPLATES.generic[facultyId];
    const faculty = FACULTIES[facultyId];
    return {
      facultyId,
      name: faculty.name,
      label: template.label,
      text: template.text,
      risk: faculty.risk,
    };
  });
}

/**
 * Resolves a Dialectic take deterministically against the faculty value.
 * @param {Object} take
 * @param {{ difficulty?: number, penalty?: boolean }} [options]
 * @param {import('../events/EventBus.js').default} eventBus
 * @param {import('../state/GameState.js').default} gameState
 * @returns {{ success: boolean, facultyValue: number, difficulty: number, margin: number }}
 */
export function resolveTake(
  take,
  { difficulty = 1, penalty = false } = {},
  eventBus,
  gameState
) {
  const facultyValue = gameState.getEffectiveFaculty
    ? gameState.getEffectiveFaculty(take.facultyId)
    : gameState.getFaculty(take.facultyId) ?? 0;
  const success = facultyValue >= difficulty;
  const margin = facultyValue - difficulty;

  if (eventBus) {
    eventBus.emit('dialecticResolved', {
      facultyId: take.facultyId,
      success,
      difficulty,
      margin,
    });
  }

  if (!success) {
    gameState.logBadTake({
      facultyId: take.facultyId,
      reason: 'BAD_TAKE',
      context: take.label || 'take',
    });
    if (penalty && gameState.getLives() > 0) {
      gameState.decrementLives();
    }
  }

  return { success, facultyValue, difficulty, margin };
}

/**
 * Logs a Continuity Flub in the Bad Take log.
 * @param {string} reason
 * @param {string|null} context
 * @param {import('../events/EventBus.js').default} eventBus
 * @param {import('../state/GameState.js').default} gameState
 * @returns {Object}
 */
export function logContinuityFlub(reason, context, eventBus, gameState) {
  void eventBus;
  return gameState.logBadTake({
    facultyId: null,
    reason: reason || 'CONTINUITY_FLUB',
    context: context || null,
  });
}
