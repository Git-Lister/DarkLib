/**
 * Structural validator for episode YAML definitions. Reports every problem
 * found and never throws on malformed input.
 */
import { FACULTY_IDS } from './Faculties.js';
import { CAST_IDS, SHUFFLABLE_CAST_IDS } from './Cast.js';
import { ROLE_IDS, SHUFFLABLE_ROLES } from './Roles.js';
import { ROOM_IDS } from '../interior/RoomData.js';
import {
  ENCOUNTER_KINDS,
  isValidEncounterKind,
} from './EncounterRegistry.js';

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Validates an episode definition object.
 * @param {any} def
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateEpisode(def) {
  const errors = [];

  if (!isPlainObject(def)) {
    return { valid: false, errors: ['Episode definition must be an object'] };
  }

  for (const field of ['id', 'title', 'roles', 'zones', 'truth', 'clues']) {
    if (def[field] === undefined || def[field] === null) {
      errors.push(`Missing required field: ${field}`);
    }
  }

  if (def.id !== undefined && def.id !== null && !isNonEmptyString(def.id)) {
    errors.push('id must be a non-empty string');
  }
  if (def.title !== undefined && def.title !== null && !isNonEmptyString(def.title)) {
    errors.push('title must be a non-empty string');
  }

  // Clues and their ids.
  const clueIds = new Set();
  if (def.clues !== undefined && def.clues !== null) {
    if (!Array.isArray(def.clues)) {
      errors.push('clues must be an array');
    } else {
      def.clues.forEach((clue, index) => {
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
        if (!isNonEmptyString(clue.title)) {
          errors.push(`clues[${index}].title must be a non-empty string`);
        }
        if (typeof clue.summary !== 'string') {
          errors.push(`clues[${index}].summary must be a string`);
        }
        if (typeof clue.detail !== 'string') {
          errors.push(`clues[${index}].detail must be a string`);
        }
        if (
          !Array.isArray(clue.tags) ||
          clue.tags.some((tag) => typeof tag !== 'string')
        ) {
          errors.push(`clues[${index}].tags must be an array of strings`);
        }
        if (
          !Array.isArray(clue.links) ||
          clue.links.some((link) => typeof link !== 'string')
        ) {
          errors.push(`clues[${index}].links must be an array of clue ids`);
        }
        if (typeof clue.isHyperclue !== 'boolean') {
          errors.push(`clues[${index}].isHyperclue must be a boolean`);
        }
      });

      def.clues.forEach((clue, index) => {
        if (
          isPlainObject(clue) &&
          Array.isArray(clue.links) &&
          clue.links.every((link) => typeof link === 'string')
        ) {
          for (const link of clue.links) {
            if (!clueIds.has(link)) {
              errors.push(
                `clues[${index}].links references unknown clue id: ${link}`
              );
            }
          }
        }
      });
    }
  }

  // Roles, shufflable pools and optional boss.
  if (def.roles !== undefined && def.roles !== null) {
    if (!isPlainObject(def.roles)) {
      errors.push('roles must be an object');
    } else {
      const rolePools = {};
      for (const role of SHUFFLABLE_ROLES) {
        const roleDef = def.roles[role];
        if (!isPlainObject(roleDef)) {
          errors.push(`roles.${role} must be an object`);
          continue;
        }
        if (!Array.isArray(roleDef.pool) || roleDef.pool.length === 0) {
          errors.push(`roles.${role}.pool must be a non-empty array`);
          continue;
        }
        rolePools[role] = roleDef.pool;
        roleDef.pool.forEach((castId, index) => {
          if (
            typeof castId !== 'string' ||
            !SHUFFLABLE_CAST_IDS.includes(castId)
          ) {
            errors.push(
              `roles.${role}.pool[${index}] must be a valid shufflable cast id: ${castId}`
            );
          }
        });
      }

      const pools = SHUFFLABLE_ROLES.map((role) => rolePools[role]);
      if (
        pools.length === SHUFFLABLE_ROLES.length &&
        pools.every((pool) => Array.isArray(pool) && pool.length === 1)
      ) {
        const unique = new Set(pools.map((pool) => pool[0]));
        if (unique.size !== pools.length) {
          errors.push(
            'Shufflable role pools must use distinct cast ids when all pools have size 1'
          );
        }
      }

      const bossDef = def.roles.boss;
      if (bossDef !== undefined && bossDef !== null) {
        if (!isPlainObject(bossDef)) {
          errors.push('roles.boss must be an object');
        } else {
          const hasFixed = bossDef.fixed !== undefined;
          const hasPool = bossDef.pool !== undefined;
          if (!hasFixed && !hasPool) {
            errors.push('roles.boss must define fixed or a non-empty pool');
          }
          if (hasFixed) {
            if (typeof bossDef.fixed !== 'string' || !CAST_IDS.includes(bossDef.fixed)) {
              errors.push('roles.boss.fixed must be a valid cast id');
            }
          }
          if (hasPool) {
            if (!Array.isArray(bossDef.pool) || bossDef.pool.length === 0) {
              errors.push('roles.boss.pool must be a non-empty array of cast ids');
            } else {
              bossDef.pool.forEach((castId, index) => {
                if (typeof castId !== 'string' || !CAST_IDS.includes(castId)) {
                  errors.push(
                    `roles.boss.pool[${index}] must be a valid cast id: ${castId}`
                  );
                }
              });
            }
          }
        }
      }
    }
  }

  // Zones.
  const zoneIds = new Set();
  if (def.zones !== undefined && def.zones !== null) {
    if (!Array.isArray(def.zones)) {
      errors.push('zones must be an array');
    } else {
      if (def.zones.length === 0) {
        errors.push('zones must not be empty');
      }
      let finaleCount = 0;
      let bossCount = 0;
      let hasPlayableZone = false;

      def.zones.forEach((zone, index) => {
        if (!isPlainObject(zone)) {
          errors.push(`zones[${index}] must be an object`);
          return;
        }
        if (!isNonEmptyString(zone.id)) {
          errors.push(`zones[${index}].id must be a non-empty string`);
        } else if (zoneIds.has(zone.id)) {
          errors.push(`Duplicate zone id: ${zone.id}`);
        } else {
          zoneIds.add(zone.id);
        }
        if (!isNonEmptyString(zone.name)) {
          errors.push(`zones[${index}].name must be a non-empty string`);
        }
        if (!isNonEmptyString(zone.area)) {
          errors.push(`zones[${index}].area must be a non-empty string`);
        }
        if (zone.roomId !== undefined && zone.roomId !== null) {
          if (
            typeof zone.roomId !== 'string' ||
            !ROOM_IDS.includes(zone.roomId)
          ) {
            errors.push(
              `zones[${index}].roomId must be a known room id: ${ROOM_IDS.join(', ')}`
            );
          }
        }

        for (const flag of ['isTutorial', 'isBoss', 'isFinale', 'shufflePool']) {
          if (zone[flag] !== undefined && typeof zone[flag] !== 'boolean') {
            errors.push(`zones[${index}].${flag} must be a boolean`);
          }
        }
        if (zone.tier !== undefined && (!Number.isInteger(zone.tier) || zone.tier < 0)) {
          errors.push(`zones[${index}].tier must be an integer >= 0`);
        }

        const isTutorial = zone.isTutorial === true;
        const isBoss = zone.isBoss === true;
        const isFinale = zone.isFinale === true;
        const isShufflePool = zone.shufflePool === true;
        if (isFinale) finaleCount += 1;
        if (isBoss) bossCount += 1;
        if (isTutorial || isShufflePool) hasPlayableZone = true;

        if (isShufflePool) {
          if (isBoss || isFinale) {
            errors.push(
              `zones[${index}] cannot be shufflePool and also isBoss or isFinale`
            );
          }
          if (!Array.isArray(zone.facultyPool) || zone.facultyPool.length === 0) {
            errors.push(
              `zones[${index}].facultyPool must be a non-empty array for shufflePool zones`
            );
          } else {
            zone.facultyPool.forEach((facultyId, facultyIndex) => {
              if (
                typeof facultyId !== 'string' ||
                !FACULTY_IDS.includes(facultyId)
              ) {
                errors.push(
                  `zones[${index}].facultyPool[${facultyIndex}] must be a valid faculty id: ${facultyId}`
                );
              }
            });
          }
        } else if (
          typeof zone.fixedFaculty !== 'string' ||
          !FACULTY_IDS.includes(zone.fixedFaculty)
        ) {
          errors.push(
            `zones[${index}].fixedFaculty must be a valid faculty id for non-shufflePool zones`
          );
        }
      });

      if (finaleCount !== 1) {
        errors.push(`Exactly one zone must be isFinale: true (found ${finaleCount})`);
      }
      if (bossCount < 1) {
        errors.push('At least one zone must be isBoss: true');
      }
      if (!hasPlayableZone) {
        errors.push(
          'At least one zone must be shufflePool: true or isTutorial: true'
        );
      }
    }
  }

  // Encounters.
  if (def.encounters !== undefined) {
    if (!Array.isArray(def.encounters)) {
      errors.push('encounters must be an array');
    } else {
      const encounterIds = new Set();
      def.encounters.forEach((encounter, index) => {
        if (!isPlainObject(encounter)) {
          errors.push(`encounters[${index}] must be an object`);
          return;
        }
        if (!isNonEmptyString(encounter.id)) {
          errors.push(`encounters[${index}].id must be a non-empty string`);
        } else if (encounterIds.has(encounter.id)) {
          errors.push(`Duplicate encounter id: ${encounter.id}`);
        } else {
          encounterIds.add(encounter.id);
        }
        if (typeof encounter.zoneId !== 'string' || !zoneIds.has(encounter.zoneId)) {
          errors.push(
            `encounters[${index}].zoneId references unknown zone id: ${encounter.zoneId}`
          );
        }
        if (!isValidEncounterKind(encounter.kind)) {
          errors.push(
            `encounters[${index}].kind must be one of: ${ENCOUNTER_KINDS.join(', ')}`
          );
        }
        if (!isNonEmptyString(encounter.label)) {
          errors.push(`encounters[${index}].label must be a non-empty string`);
        }
        if (
          encounter.difficulty !== undefined &&
          (!Number.isInteger(encounter.difficulty) || encounter.difficulty < 0)
        ) {
          errors.push(`encounters[${index}].difficulty must be an integer >= 0`);
        }
        if (encounter.clueOutput !== undefined) {
          if (
            typeof encounter.clueOutput !== 'string' ||
            !clueIds.has(encounter.clueOutput)
          ) {
            errors.push(
              `encounters[${index}].clueOutput references unknown clue id: ${encounter.clueOutput}`
            );
          }
        }
      });
    }
  }

  // Recipes.
  if (def.recipes !== undefined) {
    if (!Array.isArray(def.recipes)) {
      errors.push('recipes must be an array');
    } else {
      const recipeIds = new Set();
      def.recipes.forEach((recipe, index) => {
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
        if (!Array.isArray(recipe.inputs) || recipe.inputs.length !== 2) {
          errors.push(`recipes[${index}].inputs must be an array of exactly two clue ids`);
        } else {
          recipe.inputs.forEach((input, inputIndex) => {
            if (typeof input !== 'string' || !clueIds.has(input)) {
              errors.push(
                `recipes[${index}].inputs[${inputIndex}] references unknown clue id: ${input}`
              );
            }
          });
        }
        if (typeof recipe.output !== 'string' || !clueIds.has(recipe.output)) {
          errors.push(
            `recipes[${index}].output references unknown clue id: ${recipe.output}`
          );
        }
      });
    }
  }

  // Optional roleDialogue extension keyed by role (never by cast).
  if (def.roleDialogue !== undefined && def.roleDialogue !== null) {
    if (!isPlainObject(def.roleDialogue)) {
      errors.push('roleDialogue must be an object');
    } else {
      for (const role of Object.keys(def.roleDialogue)) {
        if (!ROLE_IDS.includes(role)) {
          errors.push(`roleDialogue contains unknown role: ${role}`);
          continue;
        }
        const roleEntry = def.roleDialogue[role];
        if (!isPlainObject(roleEntry)) {
          errors.push(`roleDialogue.${role} must be an object`);
          continue;
        }
        if (!isNonEmptyString(roleEntry.greeting)) {
          errors.push(`roleDialogue.${role}.greeting must be a non-empty string`);
        }
        if (!Array.isArray(roleEntry.knowledge)) {
          errors.push(`roleDialogue.${role}.knowledge must be an array`);
        } else {
          const knowledgeIds = new Set();
          roleEntry.knowledge.forEach((entry, index) => {
            const prefix = `roleDialogue.${role}.knowledge[${index}]`;
            if (!isPlainObject(entry)) {
              errors.push(`${prefix} must be an object`);
              return;
            }
            if (!isNonEmptyString(entry.id)) {
              errors.push(`${prefix}.id must be a non-empty string`);
            } else if (knowledgeIds.has(entry.id)) {
              errors.push(`Duplicate knowledge id in roleDialogue.${role}: ${entry.id}`);
            } else {
              knowledgeIds.add(entry.id);
            }
            if (!isNonEmptyString(entry.kind)) {
              errors.push(`${prefix}.kind must be a non-empty string`);
            }
            if (!isNonEmptyString(entry.text)) {
              errors.push(`${prefix}.text must be a non-empty string`);
            }
            if (entry.clueId !== undefined && entry.clueId !== null) {
              if (typeof entry.clueId !== 'string' || !clueIds.has(entry.clueId)) {
                errors.push(
                  `${prefix}.clueId references unknown clue id: ${entry.clueId}`
                );
              }
            }
            const disclosure = entry.disclosure;
            if (!isPlainObject(disclosure)) {
              errors.push(`${prefix}.disclosure must be an object`);
            } else {
              if (
                !Number.isInteger(disclosure.minTrust) ||
                disclosure.minTrust < 0
              ) {
                errors.push(
                  `${prefix}.disclosure.minTrust must be an integer >= 0`
                );
              }
              if (
                disclosure.requiresClue !== null &&
                disclosure.requiresClue !== undefined
              ) {
                if (
                  typeof disclosure.requiresClue !== 'string' ||
                  !clueIds.has(disclosure.requiresClue)
                ) {
                  errors.push(
                    `${prefix}.disclosure.requiresClue references unknown clue id: ${disclosure.requiresClue}`
                  );
                }
              }
              if (
                !Number.isInteger(disclosure.notBeforeStage) ||
                disclosure.notBeforeStage < 0
              ) {
                errors.push(
                  `${prefix}.disclosure.notBeforeStage must be an integer >= 0`
                );
              }
            }
          });
        }
        const fallback = roleEntry.fallback;
        if (!isPlainObject(fallback)) {
          errors.push(`roleDialogue.${role}.fallback must be an object`);
        } else {
          for (const fallbackKey of ['unknown', 'tooEarly', 'lowTrust']) {
            if (!isNonEmptyString(fallback[fallbackKey])) {
              errors.push(
                `roleDialogue.${role}.fallback.${fallbackKey} must be a non-empty string`
              );
            }
          }
        }
      }
    }
  }

  // Truth.
  if (def.truth !== undefined && def.truth !== null) {
    if (!isPlainObject(def.truth)) {
      errors.push('truth must be an object');
    } else {
      if (!SHUFFLABLE_ROLES.includes(def.truth.culpritRole)) {
        errors.push(
          `truth.culpritRole must be one of: ${SHUFFLABLE_ROLES.join(', ')}`
        );
      }
      if (!isNonEmptyString(def.truth.method)) {
        errors.push('truth.method must be a non-empty string');
      }
      if (!isNonEmptyString(def.truth.motive)) {
        errors.push('truth.motive must be a non-empty string');
      }
      const evidence = def.truth.requiredEvidence;
      if (!Array.isArray(evidence) || evidence.length === 0) {
        errors.push('truth.requiredEvidence must be a non-empty array of clue ids');
      } else {
        for (const clueId of evidence) {
          if (typeof clueId !== 'string' || !clueIds.has(clueId)) {
            errors.push(
              `truth.requiredEvidence references unknown clue id: ${clueId}`
            );
          }
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

export default validateEpisode;
