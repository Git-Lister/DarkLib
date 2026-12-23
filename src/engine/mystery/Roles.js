/**
 * Semantic role slots for an episode. Roles are filled by Cast members during
 * shuffle, except for the fixed player and Head Librarian boss.
 */

export const ROLE_IDS = ['player', 'boss', 'rival', 'witness', 'culprit', 'redHerring'];

export const SHUFFLABLE_ROLES = ['rival', 'witness', 'culprit', 'redHerring'];

export const ROLES = {
  player: {
    id: 'player',
    label: 'Compliance Officer (New Starter)',
    fixedCast: 'player',
  },
  boss: {
    id: 'boss',
    label: 'Head Librarian',
    fixedCast: 'headLibrarian',
  },
  rival: {
    id: 'rival',
    label: 'The Rival',
  },
  witness: {
    id: 'witness',
    label: 'The Witness',
  },
  culprit: {
    id: 'culprit',
    label: 'The Culprit',
  },
  redHerring: {
    id: 'redHerring',
    label: 'The Red Herring',
  },
};
