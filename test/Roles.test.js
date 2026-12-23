import { describe, it, expect } from 'vitest';
import {
  ROLE_IDS,
  SHUFFLABLE_ROLES,
  ROLES,
} from '../src/engine/mystery/Roles.js';

describe('Roles', () => {
  it('defines all role ids', () => {
    expect(ROLE_IDS).toEqual([
      'player',
      'boss',
      'rival',
      'witness',
      'culprit',
      'redHerring',
    ]);
  });

  it('excludes fixed roles from shuffle roles', () => {
    expect(SHUFFLABLE_ROLES).toEqual([
      'rival',
      'witness',
      'culprit',
      'redHerring',
    ]);
    expect(SHUFFLABLE_ROLES).not.toContain('player');
    expect(SHUFFLABLE_ROLES).not.toContain('boss');
  });

  it('maps fixed roles to fixed cast ids', () => {
    expect(ROLES.player.fixedCast).toBe('player');
    expect(ROLES.boss.fixedCast).toBe('headLibrarian');
    expect(ROLES.player.label).toBe('Compliance Officer (New Starter)');
    expect(ROLES.boss.label).toBe('Head Librarian');
  });

  it('gives labels to shuffle roles', () => {
    expect(ROLES.rival.label).toBe('The Rival');
    expect(ROLES.witness.label).toBe('The Witness');
    expect(ROLES.culprit.label).toBe('The Culprit');
    expect(ROLES.redHerring.label).toBe('The Red Herring');
  });
});
