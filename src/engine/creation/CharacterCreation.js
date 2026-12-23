/**
 * Pure character-creation rules for the DarkLib two-health system: presets,
 * default allocation, point-budget validation and character snapshot builder.
 * No DOM, no network, no LLM calls.
 */
import { FACULTY_IDS } from '../mystery/Faculties.js';

export const POINTS_BUDGET = Object.freeze({
  faculties: 10,
  health: 6,
});

export const PRESETS = Object.freeze({
  bureaucrat: Object.freeze({
    faculties: Object.freeze({
      statute: 3,
      forensics: 2,
      auteur: 0,
      deadpan: 2,
      bluntForce: 0,
      reception: 1,
      paranoidSignal: 2,
    }),
    composureMax: 4,
    fortitudeMax: 2,
  }),
  brawler: Object.freeze({
    faculties: Object.freeze({
      statute: 1,
      forensics: 0,
      auteur: 1,
      deadpan: 0,
      bluntForce: 3,
      reception: 2,
      paranoidSignal: 3,
    }),
    composureMax: 2,
    fortitudeMax: 4,
  }),
  investigator: Object.freeze({
    faculties: Object.freeze({
      statute: 2,
      forensics: 3,
      auteur: 1,
      deadpan: 1,
      bluntForce: 0,
      reception: 1,
      paranoidSignal: 2,
    }),
    composureMax: 3,
    fortitudeMax: 3,
  }),
});

export const DEFAULT_ALLOCATION = Object.freeze({
  faculties: Object.freeze({
    statute: 1,
    forensics: 1,
    auteur: 1,
    deadpan: 1,
    bluntForce: 1,
    reception: 1,
    paranoidSignal: 1,
  }),
  composureMax: 3,
  fortitudeMax: 3,
});

function facultiesOf(allocations) {
  if (
    allocations &&
    allocations.faculties &&
    typeof allocations.faculties === 'object'
  ) {
    return allocations.faculties;
  }
  return allocations && typeof allocations === 'object' ? allocations : {};
}

/**
 * Validates an allocation against the character-creation budgets.
 * Faculty values must be integers 0..3 with a total no greater than the
 * faculty budget (DEFAULT_ALLOCATION deliberately leaves 3 points unspent).
 * Health maxima must be integers 1..6 whose sum equals the health budget.
 * @param {Object} allocations
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateAllocation(allocations) {
  const errors = [];
  if (!allocations || typeof allocations !== 'object') {
    return { valid: false, errors: ['Allocation must be an object'] };
  }

  const faculties = facultiesOf(allocations);
  let facultySum = 0;
  for (const id of FACULTY_IDS) {
    const value = faculties[id];
    if (!Number.isInteger(value)) {
      errors.push(`Faculty ${id} must be an integer`);
      continue;
    }
    if (value < 0 || value > 3) {
      errors.push(`Faculty ${id} must be between 0 and 3`);
    }
    facultySum += value;
  }
  if (facultySum > POINTS_BUDGET.faculties) {
    errors.push(
      `Faculty points ${facultySum} exceed budget ${POINTS_BUDGET.faculties}`
    );
  }

  const composureMax = allocations.composureMax;
  const fortitudeMax = allocations.fortitudeMax;
  const composureValid =
    Number.isInteger(composureMax) && composureMax >= 1 && composureMax <= 6;
  const fortitudeValid =
    Number.isInteger(fortitudeMax) && fortitudeMax >= 1 && fortitudeMax <= 6;
  if (!composureValid) {
    errors.push('Composure max must be an integer between 1 and 6');
  }
  if (!fortitudeValid) {
    errors.push('Fortitude max must be an integer between 1 and 6');
  }
  if (
    composureValid &&
    fortitudeValid &&
    composureMax + fortitudeMax !== POINTS_BUDGET.health
  ) {
    errors.push(
      `Health split must equal ${POINTS_BUDGET.health} (got ${composureMax + fortitudeMax})`
    );
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Builds a character snapshot from a preset id and/or a custom allocation.
 * Returns null when the resolved allocation is invalid.
 * @param {{ preset?: string|null, custom?: Object|null }} [options]
 * @returns {{
 *   allocations: {
 *     faculties: Object<string, number>,
 *     composureMax: number,
 *     fortitudeMax: number
 *   },
 *   presetId: string|null,
 *   createdAt: string
 * }|null}
 */
export function buildCharacter({ preset = null, custom = null } = {}) {
  let source;
  let presetId = null;

  if (custom) {
    source = custom;
    if (preset && PRESETS[preset]) {
      presetId = preset;
    }
  } else if (preset) {
    if (!PRESETS[preset]) {
      return null;
    }
    source = PRESETS[preset];
    presetId = preset;
  } else {
    source = DEFAULT_ALLOCATION;
  }

  const validation = validateAllocation(source);
  if (!validation.valid) return null;

  const faculties = facultiesOf(source);
  return {
    allocations: {
      faculties: Object.fromEntries(
        FACULTY_IDS.map((id) => [id, faculties[id]])
      ),
      composureMax: source.composureMax,
      fortitudeMax: source.fortitudeMax,
    },
    presetId,
    createdAt: new Date().toISOString(),
  };
}

export default buildCharacter;
