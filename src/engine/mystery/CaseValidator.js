/**
 * Structural validator for mystery case YAML data. It reports every structural
 * problem it finds and never throws on malformed input.
 */

const KNOWLEDGE_KINDS = ['fact', 'testimony', 'document', 'observation'];
const PUZZLE_TYPES = ['terminal', 'evidence'];
const MIN_TRUST_MIN = 0;
const MIN_TRUST_MAX = 3;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function checkOptionalString(errors, value, label) {
  if (value !== undefined && typeof value !== 'string') {
    errors.push(`${label} must be a string`);
  }
}

/**
 * Validates a mystery case object.
 * @param {any} caseData
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateCase(caseData) {
  const errors = [];

  if (!isPlainObject(caseData)) {
    return { valid: false, errors: ['Case data must be an object'] };
  }

  for (const field of ['id', 'title', 'truth', 'npcs', 'clues']) {
    if (caseData[field] === undefined || caseData[field] === null) {
      errors.push(`Missing required field: ${field}`);
    }
  }

  if (caseData.id !== undefined && caseData.id !== null && !isNonEmptyString(caseData.id)) {
    errors.push('id must be a non-empty string');
  }
  if (
    caseData.title !== undefined &&
    caseData.title !== null &&
    !isNonEmptyString(caseData.title)
  ) {
    errors.push('title must be a non-empty string');
  }

  // Clues: collect ids first so references elsewhere can be checked.
  const clueIds = new Set();
  if (caseData.clues !== undefined && caseData.clues !== null) {
    if (!Array.isArray(caseData.clues)) {
      errors.push('clues must be an array');
    } else {
      caseData.clues.forEach((clue, index) => {
        if (!isPlainObject(clue)) {
          errors.push(`clues[${index}] must be an object`);
          return;
        }
        if (!isNonEmptyString(clue.id)) {
          errors.push(`clues[${index}].id must be a non-empty string`);
        } else if (clueIds.has(clue.id)) {
          errors.push(`Duplicate clue id: ${clue.id}`);
        } else {
          clueIds.add(clue.id);
        }

        checkOptionalString(errors, clue.title, `clues[${index}].title`);
        checkOptionalString(errors, clue.summary, `clues[${index}].summary`);
        checkOptionalString(errors, clue.detail, `clues[${index}].detail`);

        if (clue.tags !== undefined) {
          if (!Array.isArray(clue.tags) || clue.tags.some((tag) => typeof tag !== 'string')) {
            errors.push(`clues[${index}].tags must be an array of strings`);
          }
        }

        if (clue.links !== undefined) {
          if (!Array.isArray(clue.links) || clue.links.some((link) => typeof link !== 'string')) {
            errors.push(`clues[${index}].links must be an array of clue ids`);
          }
        }

        if (clue.isHyperclue !== undefined && typeof clue.isHyperclue !== 'boolean') {
          errors.push(`clues[${index}].isHyperclue must be a boolean`);
        }
      });
    }
  }

  // Validate clue link references now that all clue ids are collected.
  if (Array.isArray(caseData.clues)) {
    caseData.clues.forEach((clue, index) => {
      if (
        isPlainObject(clue) &&
        Array.isArray(clue.links) &&
        clue.links.every((link) => typeof link === 'string')
      ) {
        for (const link of clue.links) {
          if (!clueIds.has(link)) {
            errors.push(`clues[${index}].links references unknown clue id: ${link}`);
          }
        }
      }
    });
  }

  // NPCs and their knowledge entries.
  const npcIds = new Set();
  const knowledgeIds = new Set();
  if (caseData.npcs !== undefined && caseData.npcs !== null) {
    if (!Array.isArray(caseData.npcs)) {
      errors.push('npcs must be an array');
    } else {
      caseData.npcs.forEach((npc, index) => {
        if (!isPlainObject(npc)) {
          errors.push(`npcs[${index}] must be an object`);
          return;
        }
        if (!isNonEmptyString(npc.id)) {
          errors.push(`npcs[${index}].id must be a non-empty string`);
        } else if (npcIds.has(npc.id)) {
          errors.push(`Duplicate npc id: ${npc.id}`);
        } else {
          npcIds.add(npc.id);
        }

        checkOptionalString(errors, npc.name, `npcs[${index}].name`);

        const fallback = npc.fallback;
        if (!isPlainObject(fallback)) {
          errors.push(`npcs[${index}].fallback must be an object`);
        } else {
          if (!isNonEmptyString(fallback.unknown)) {
            errors.push(`npcs[${index}].fallback.unknown must be a non-empty string`);
          }
          checkOptionalString(errors, fallback.tooEarly, `npcs[${index}].fallback.tooEarly`);
          checkOptionalString(errors, fallback.lowTrust, `npcs[${index}].fallback.lowTrust`);
        }

        if (npc.knowledge !== undefined) {
          if (!Array.isArray(npc.knowledge)) {
            errors.push(`npcs[${index}].knowledge must be an array`);
          } else {
            npc.knowledge.forEach((entry, entryIndex) => {
              const label = `npcs[${index}].knowledge[${entryIndex}]`;
              if (!isPlainObject(entry)) {
                errors.push(`${label} must be an object`);
                return;
              }
              if (!isNonEmptyString(entry.id)) {
                errors.push(`${label}.id must be a non-empty string`);
              } else if (knowledgeIds.has(entry.id)) {
                errors.push(`Duplicate knowledge id: ${entry.id}`);
              } else {
                knowledgeIds.add(entry.id);
              }

              if (!KNOWLEDGE_KINDS.includes(entry.kind)) {
                errors.push(`${label}.kind must be one of: ${KNOWLEDGE_KINDS.join(', ')}`);
              }
              checkOptionalString(errors, entry.text, `${label}.text`);

              if (entry.disclosure !== undefined) {
                if (!isPlainObject(entry.disclosure)) {
                  errors.push(`${label}.disclosure must be an object`);
                } else {
                  const disclosure = entry.disclosure;
                  if (disclosure.minTrust !== undefined) {
                    if (
                      typeof disclosure.minTrust !== 'number' ||
                      !Number.isFinite(disclosure.minTrust) ||
                      disclosure.minTrust < MIN_TRUST_MIN ||
                      disclosure.minTrust > MIN_TRUST_MAX
                    ) {
                      errors.push(`${label}.disclosure.minTrust must be between 0 and 3`);
                    }
                  }
                  if (disclosure.notBeforeStage !== undefined) {
                    if (
                      !Number.isInteger(disclosure.notBeforeStage) ||
                      disclosure.notBeforeStage < 0
                    ) {
                      errors.push(
                        `${label}.disclosure.notBeforeStage must be an integer >= 0`
                      );
                    }
                  }
                  if (disclosure.requiresClue !== undefined) {
                    if (typeof disclosure.requiresClue !== 'string') {
                      errors.push(`${label}.disclosure.requiresClue must be a clue id`);
                    } else if (!clueIds.has(disclosure.requiresClue)) {
                      errors.push(
                        `${label}.disclosure.requiresClue references unknown clue id: ${disclosure.requiresClue}`
                      );
                    }
                  }
                }
              }
            });
          }
        }
      });
    }
  }

  // Truth section.
  if (caseData.truth !== undefined && caseData.truth !== null) {
    if (!isPlainObject(caseData.truth)) {
      errors.push('truth must be an object');
    } else {
      const truth = caseData.truth;
      if (!isNonEmptyString(truth.culprit)) {
        errors.push('truth.culprit must be an NPC id');
      } else if (!npcIds.has(truth.culprit)) {
        errors.push(`truth.culprit references unknown npc id: ${truth.culprit}`);
      }

      checkOptionalString(errors, truth.method, 'truth.method');
      checkOptionalString(errors, truth.motive, 'truth.motive');

      if (!Array.isArray(truth.requiredEvidence)) {
        errors.push('truth.requiredEvidence must be a non-empty array of clue ids');
      } else if (truth.requiredEvidence.length === 0) {
        errors.push('truth.requiredEvidence must not be empty');
      } else {
        for (const clueId of truth.requiredEvidence) {
          if (typeof clueId !== 'string') {
            errors.push('truth.requiredEvidence entries must be clue ids');
          } else if (!clueIds.has(clueId)) {
            errors.push(`truth.requiredEvidence references unknown clue id: ${clueId}`);
          }
        }
      }
    }
  }

  // Recipes.
  if (caseData.recipes !== undefined) {
    if (!Array.isArray(caseData.recipes)) {
      errors.push('recipes must be an array');
    } else {
      const recipeIds = new Set();
      caseData.recipes.forEach((recipe, index) => {
        if (!isPlainObject(recipe)) {
          errors.push(`recipes[${index}] must be an object`);
          return;
        }
        if (!isNonEmptyString(recipe.id)) {
          errors.push(`recipes[${index}].id must be a non-empty string`);
        } else if (recipeIds.has(recipe.id)) {
          errors.push(`Duplicate recipe id: ${recipe.id}`);
        } else {
          recipeIds.add(recipe.id);
        }

        if (!Array.isArray(recipe.inputs)) {
          errors.push(`recipes[${index}].inputs must be an array of clue ids`);
        } else {
          for (const input of recipe.inputs) {
            if (typeof input !== 'string') {
              errors.push(`recipes[${index}].inputs entries must be clue ids`);
            } else if (!clueIds.has(input)) {
              errors.push(`recipes[${index}].inputs references unknown clue id: ${input}`);
            }
          }
        }

        if (typeof recipe.output !== 'string') {
          errors.push(`recipes[${index}].output must be a clue id`);
        } else if (!clueIds.has(recipe.output)) {
          errors.push(`recipes[${index}].output references unknown clue id: ${recipe.output}`);
        }
      });
    }
  }

  // Puzzles.
  if (caseData.puzzles !== undefined) {
    if (!Array.isArray(caseData.puzzles)) {
      errors.push('puzzles must be an array');
    } else {
      const puzzleIds = new Set();
      caseData.puzzles.forEach((puzzle, index) => {
        if (!isPlainObject(puzzle)) {
          errors.push(`puzzles[${index}] must be an object`);
          return;
        }
        if (!isNonEmptyString(puzzle.id)) {
          errors.push(`puzzles[${index}].id must be a non-empty string`);
        } else if (puzzleIds.has(puzzle.id)) {
          errors.push(`Duplicate puzzle id: ${puzzle.id}`);
        } else {
          puzzleIds.add(puzzle.id);
        }

        if (!PUZZLE_TYPES.includes(puzzle.type)) {
          errors.push(
            `puzzles[${index}].type must be one of: ${PUZZLE_TYPES.join(', ')}`
          );
        }
        checkOptionalString(errors, puzzle.answer, `puzzles[${index}].answer`);
      });
    }
  }

  return { valid: errors.length === 0, errors };
}

export default validateCase;
