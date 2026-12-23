import { describe, it, expect } from 'vitest';
import {
  ENCOUNTER_KINDS,
  ENCOUNTER_METADATA,
  isValidEncounterKind,
} from '../src/engine/mystery/EncounterRegistry.js';

describe('EncounterRegistry', () => {
  it('defines all seven encounter kinds', () => {
    expect(ENCOUNTER_KINDS).toEqual([
      'terminal',
      'bureaucracy',
      'buddy',
      'strangeHappening',
      'sillyGore',
      'action',
      'boss',
    ]);
    expect(ENCOUNTER_KINDS.length).toBe(7);
  });

  it('isValidEncounterKind accepts known kinds and rejects others', () => {
    for (const kind of ENCOUNTER_KINDS) {
      expect(isValidEncounterKind(kind)).toBe(true);
    }
    expect(isValidEncounterKind('unknown')).toBe(false);
    expect(isValidEncounterKind('')).toBe(false);
    expect(isValidEncounterKind(undefined)).toBe(false);
  });

  it('provides label and description metadata for every kind', () => {
    for (const kind of ENCOUNTER_KINDS) {
      expect(ENCOUNTER_METADATA[kind]).toBeDefined();
      expect(typeof ENCOUNTER_METADATA[kind].label).toBe('string');
      expect(typeof ENCOUNTER_METADATA[kind].description).toBe('string');
      expect(ENCOUNTER_METADATA[kind].label.length).toBeGreaterThan(0);
    }
  });
});
