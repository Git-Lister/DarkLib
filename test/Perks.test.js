import { describe, it, expect, beforeEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import { FACULTY_IDS } from '../src/engine/mystery/Faculties.js';
import { resolveTake } from '../src/engine/mystery/Dialectic.js';
import {
  PERKS,
  TAROT_META,
  getPerk,
  getPerksForFaculty,
  computeFacultyModifiers,
  validatePerkIds,
} from '../src/engine/progression/Perks.js';

describe('Perks catalog', () => {
  it('defines exactly one double-edged perk per faculty with Tarot meta', () => {
    expect(PERKS).toHaveLength(7);
    const faculties = PERKS.map((perk) => perk.facultyId);
    expect(new Set(faculties).size).toBe(7);
    for (const perk of PERKS) {
      expect(perk.boon.facultyId).toBe(perk.facultyId);
      expect(perk.boon.delta).toBe(1);
      expect(perk.detractor.delta).toBe(-1);
      expect(FACULTY_IDS).toContain(perk.boon.facultyId);
      expect(FACULTY_IDS).toContain(perk.detractor.facultyId);
      expect(perk.boon.facultyId).not.toBe(perk.detractor.facultyId);
      expect(TAROT_META[perk.facultyId]).toBeDefined();
    }
  });

  it('getPerk and getPerksForFaculty resolve correctly', () => {
    expect(getPerk('statute_procedural').name).toBe("The Ledger's Edge");
    expect(getPerk('nope')).toBeNull();
    expect(getPerksForFaculty('auteur')[0].id).toBe('auteur_method');
    expect(getPerksForFaculty('auteur')).toHaveLength(1);
  });

  it('computeFacultyModifiers applies boons and detractors', () => {
    const mods = computeFacultyModifiers(['statute_procedural', 'blunt_shelver']);
    expect(mods.statute).toBe(0); // +1 statute, -1 statute from blunt_shelver
    expect(mods.reception).toBe(-1);
    expect(mods.bluntForce).toBe(1);

    const single = computeFacultyModifiers(['paranoid_static']);
    expect(single.paranoidSignal).toBe(1);
    expect(single.bluntForce).toBe(-1);
  });

  it('validatePerkIds flags unknown ids', () => {
    expect(validatePerkIds(['statute_procedural']).valid).toBe(true);
    const result = validatePerkIds(['statute_procedural', 'bogus']);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('Unknown perk id: bogus');
  });
});

describe('GameState perks & effective faculties', () => {
  let eventBus;
  let gameState;

  beforeEach(() => {
    eventBus = new EventBus();
    gameState = new GameState(eventBus);
  });

  function grantOnePerkPoint() {
    gameState.addExperience(60); // level 2 -> 1 perk point
  }

  it('addPerk validates unknown, duplicate and insufficient points', () => {
    expect(gameState.addPerk('bogus')).toEqual({ ok: false, error: 'UNKNOWN_PERK' });
    expect(gameState.addPerk('statute_procedural')).toEqual({
      ok: false,
      error: 'NO_PERK_POINTS',
    });

    grantOnePerkPoint();
    const result = gameState.addPerk('statute_procedural');
    expect(result.ok).toBe(true);
    expect(result.perkPoints).toBe(0);
    expect(gameState.getPerks()).toEqual(['statute_procedural']);
    expect(gameState.addPerk('statute_procedural')).toEqual({
      ok: false,
      error: 'ALREADY_OWNED',
    });
  });

  it('applies boon/detractor to effective faculties (clamped 0..4)', () => {
    gameState.setFaculty('statute', 2);
    gameState.setFaculty('reception', 1);
    grantOnePerkPoint();
    gameState.addPerk('statute_procedural');

    expect(gameState.getFacultyModifiers('statute')).toBe(1);
    expect(gameState.getFacultyModifiers('reception')).toBe(-1);
    expect(gameState.getEffectiveFaculty('statute')).toBe(3);
    expect(gameState.getEffectiveFaculty('reception')).toBe(0);
  });

  it('clamps effective faculty to a maximum of 4', () => {
    gameState.setFaculty('forensics', 3);
    grantOnePerkPoint();
    gameState.addPerk('forensics_microfilm');
    expect(gameState.getEffectiveFaculty('forensics')).toBe(4);

    const effective = gameState.getEffectiveFaculties();
    expect(effective.forensics).toBe(4);
    expect(effective.auteur).toBe(0); // 1 base - 1 detractor
  });

  it('resolveTake uses effective faculty so a boon can flip the outcome', () => {
    gameState.setFaculty('statute', 2);
    grantOnePerkPoint();
    gameState.addPerk('statute_procedural');

    const take = { facultyId: 'statute', label: 'CITE PROCEDURE' };
    const result = resolveTake(take, { difficulty: 3 }, eventBus, gameState);
    expect(result.success).toBe(true);
    expect(result.facultyValue).toBe(3);
  });

  it('resolveTake with a detractor lowers the effective faculty', () => {
    gameState.setFaculty('reception', 1);
    grantOnePerkPoint();
    gameState.addPerk('statute_procedural'); // detractor: reception -1

    const take = { facultyId: 'reception', label: 'SOFT DISCLOSURE' };
    const result = resolveTake(take, { difficulty: 1 }, eventBus, gameState);
    expect(result.facultyValue).toBe(0);
    expect(result.success).toBe(false);
  });
});
