import { describe, it, expect } from 'vitest';
import fixtureRaw from './fixtures/episode-base.yaml?raw';
import { parseEpisodeYaml } from '../src/engine/mystery/EpisodeLoader.js';
import { validateEpisode } from '../src/engine/mystery/EpisodeValidator.js';

function baseDef() {
  return parseEpisodeYaml(fixtureRaw);
}

describe('EpisodeValidator', () => {
  it('accepts the valid base fixture', () => {
    const result = validateEpisode(baseDef());
    expect(result).toEqual({ valid: true, errors: [] });
  });

  it('rejects non-object input without throwing', () => {
    const result = validateEpisode(null);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBe(1);
  });

  it('rejects a missing id', () => {
    const def = baseDef();
    delete def.id;
    const result = validateEpisode(def);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('id'))).toBe(true);
  });

  it('rejects an empty role pool', () => {
    const def = baseDef();
    def.roles.culprit.pool = [];
    const result = validateEpisode(def);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('roles.culprit.pool'))).toBe(true);
  });

  it('rejects an unknown cast id in a pool', () => {
    const def = baseDef();
    def.roles.witness.pool = ['dutyOfficer', 'unknownCast'];
    const result = validateEpisode(def);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('unknownCast'))).toBe(true);
  });

  it('rejects a zone that is both shufflePool and boss/finale', () => {
    const def = baseDef();
    def.zones[1].isBoss = true;
    const result = validateEpisode(def);
    expect(result.valid).toBe(false);
    expect(
      result.errors.some((e) => e.includes('cannot be shufflePool and also isBoss'))
    ).toBe(true);
  });

  it('rejects a non-shufflePool zone missing fixedFaculty', () => {
    const def = baseDef();
    delete def.zones[0].fixedFaculty;
    const result = validateEpisode(def);
    expect(result.valid).toBe(false);
    expect(
      result.errors.some((e) =>
        e.includes('fixedFaculty must be a valid faculty id')
      )
    ).toBe(true);
  });

  it('rejects an episode with no finale zone', () => {
    const def = baseDef();
    def.zones.find((z) => z.id === 'forbidden').isFinale = false;
    const result = validateEpisode(def);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('Exactly one zone must be isFinale'))).toBe(
      true
    );
  });

  it('rejects an episode with no boss zone', () => {
    const def = baseDef();
    def.zones.find((z) => z.id === 'boss').isBoss = false;
    const result = validateEpisode(def);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('At least one zone must be isBoss'))).toBe(
      true
    );
  });

  it('rejects duplicate zone ids', () => {
    const def = baseDef();
    def.zones[1].id = 'tutorial';
    const result = validateEpisode(def);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('Duplicate zone id'))).toBe(true);
  });

  it('rejects an unknown encounter kind', () => {
    const def = baseDef();
    def.encounters[0].kind = 'karaoke';
    const result = validateEpisode(def);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('kind must be one of'))).toBe(true);
  });

  it('rejects an encounter referencing a missing zoneId', () => {
    const def = baseDef();
    def.encounters[0].zoneId = 'missing-zone';
    const result = validateEpisode(def);
    expect(result.valid).toBe(false);
    expect(
      result.errors.some((e) => e.includes('zoneId references unknown zone id'))
    ).toBe(true);
  });

  it('rejects requiredEvidence referencing a missing clue', () => {
    const def = baseDef();
    def.truth.requiredEvidence = ['clue_a', 'missing_clue'];
    const result = validateEpisode(def);
    expect(result.valid).toBe(false);
    expect(
      result.errors.some((e) =>
        e.includes('requiredEvidence references unknown clue id')
      )
    ).toBe(true);
  });

  it('rejects a recipe input referencing a missing clue', () => {
    const def = baseDef();
    def.recipes[0].inputs = ['clue_a', 'missing_clue'];
    const result = validateEpisode(def);
    expect(result.valid).toBe(false);
    expect(
      result.errors.some((e) => e.includes('references unknown clue id'))
    ).toBe(true);
  });

  it('rejects a clue link referencing a missing clue', () => {
    const def = baseDef();
    def.clues[0].links = ['missing_clue'];
    const result = validateEpisode(def);
    expect(result.valid).toBe(false);
    expect(
      result.errors.some((e) => e.includes('links references unknown clue id'))
    ).toBe(true);
  });
});
