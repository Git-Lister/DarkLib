/**
 * Metadata-only registry of deterministic encounter kinds. Factories/content
 * arrive in later tranches.
 */

export const ENCOUNTER_KINDS = [
  'terminal',
  'bureaucracy',
  'buddy',
  'strangeHappening',
  'sillyGore',
  'action',
  'boss',
];

export const ENCOUNTER_METADATA = {
  terminal: {
    label: 'Terminal',
    description: 'Consierge64 terminal or archive interaction.',
  },
  bureaucracy: {
    label: 'Bureaucracy',
    description: 'Forms, procedure and institutional obstruction.',
  },
  buddy: {
    label: 'Buddy',
    description: 'Check-in with the Duty Officer or another ally.',
  },
  strangeHappening: {
    label: 'Strange Happening',
    description: 'Uncanny library anomaly or possessed caricature.',
  },
  sillyGore: {
    label: 'Silly Gore',
    description: 'Comic-caricature horror set piece.',
  },
  action: {
    label: 'Action',
    description: 'Physical pressure, chase or confrontation.',
  },
  boss: {
    label: 'Boss',
    description: 'Head Librarian boss encounter.',
  },
};

export function isValidEncounterKind(kind) {
  return ENCOUNTER_KINDS.includes(kind);
}
