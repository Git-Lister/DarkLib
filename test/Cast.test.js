import { describe, it, expect } from 'vitest';
import {
  CAST_IDS,
  CAST,
  SHUFFLABLE_CAST_IDS,
  PLAYER_CAST_ID,
} from '../src/engine/mystery/Cast.js';

describe('Cast', () => {
  it('defines the expected cast ids in order', () => {
    expect(CAST_IDS).toEqual([
      'dutyOfficer',
      'facilitiesManager',
      'writerInResidence',
      'registrarBursar',
      'headLibrarian',
    ]);
  });

  it('shufflable cast excludes the fixed boss headLibrarian', () => {
    expect(SHUFFLABLE_CAST_IDS).not.toContain('headLibrarian');
    expect(SHUFFLABLE_CAST_IDS).toEqual([
      'dutyOfficer',
      'facilitiesManager',
      'writerInResidence',
      'registrarBursar',
    ]);
  });

  it('keeps player reserved and outside CAST_IDS', () => {
    expect(PLAYER_CAST_ID).toBe('player');
    expect(CAST_IDS).not.toContain(PLAYER_CAST_ID);
    expect(CAST[PLAYER_CAST_ID]).toBeUndefined();
  });

  it('maps each cast member to a name and faculty lean', () => {
    expect(CAST.dutyOfficer.facultyLean).toBe('bluntForce');
    expect(CAST.facilitiesManager.facultyLean).toBe('deadpan');
    expect(CAST.writerInResidence.facultyLean).toBe('auteur');
    expect(CAST.registrarBursar.facultyLean).toBe('statute');
    expect(CAST.headLibrarian.facultyLean).toBe('statute');
    expect(CAST.headLibrarian.fixedRole).toBe('boss');
    for (const id of CAST_IDS) {
      expect(typeof CAST[id].name).toBe('string');
      expect(CAST[id].name.length).toBeGreaterThan(0);
    }
  });
});
