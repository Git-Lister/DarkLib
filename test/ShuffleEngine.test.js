import { describe, it, expect } from 'vitest';
import fixtureRaw from './fixtures/episode-base.yaml?raw';
import { parseEpisodeYaml } from '../src/engine/mystery/EpisodeLoader.js';
import {
  mulberry32,
  shuffleEpisode,
} from '../src/engine/mystery/ShuffleEngine.js';
import { SHUFFLABLE_CAST_IDS } from '../src/engine/mystery/Cast.js';

function baseDef() {
  return parseEpisodeYaml(fixtureRaw);
}

describe('ShuffleEngine', () => {
  it('mulberry32 produces deterministic numbers in [0, 1)', () => {
    const a = mulberry32(123);
    const b = mulberry32(123);
    for (let i = 0; i < 10; i += 1) {
      const value = a();
      expect(value).toBe(b());
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('same definition and seed yield deep-equal instances', () => {
    const def = baseDef();
    expect(shuffleEpisode(def, { seed: 42 })).toEqual(
      shuffleEpisode(def, { seed: 42 })
    );
  });

  it('different seeds can yield different cast assignments and order', () => {
    const def = baseDef();
    const a = shuffleEpisode(def, { seed: 1 });
    const b = shuffleEpisode(def, { seed: 9999 });
    expect(a).not.toEqual(b);
  });

  it('assigns all roles without duplicates and fixes player and boss', () => {
    const instance = shuffleEpisode(baseDef(), { seed: 7 });
    expect(instance.cast.player).toBe('player');
    expect(instance.cast.boss).toBe('headLibrarian');

    const assigned = [
      instance.cast.rival,
      instance.cast.witness,
      instance.cast.culprit,
      instance.cast.redHerring,
    ];
    expect(new Set(assigned).size).toBe(4);
    for (const castId of assigned) {
      expect(SHUFFLABLE_CAST_IDS).toContain(castId);
    }

    for (const [role, castId] of Object.entries(instance.cast)) {
      expect(instance.roleToCast[role]).toBe(castId);
      expect(instance.castToRole[castId]).toBe(role);
    }
  });

  it('orders zones tutorial -> shufflePool -> boss -> finale', () => {
    const instance = shuffleEpisode(baseDef(), { seed: 5 });
    const ids = instance.zones.map((z) => z.id);
    expect(ids[0]).toBe('tutorial');
    expect(new Set(ids.slice(1, 3))).toEqual(new Set(['upper', 'lower']));
    expect(ids[3]).toBe('boss');
    expect(ids[4]).toBe('forbidden');
    expect(instance.zones[0].isTutorial).toBe(true);
    expect(instance.zones[3].isBoss).toBe(true);
    expect(instance.zones[4].isFinale).toBe(true);
  });

  it('assigns faculty from configured pools and tiers by position', () => {
    const instance = shuffleEpisode(baseDef(), { seed: 3 });
    const byId = Object.fromEntries(instance.zones.map((z) => [z.id, z]));

    expect(byId.tutorial.faculty).toBe('reception');
    expect(byId.tutorial.tier).toBe(0);
    expect(['bluntForce', 'deadpan']).toContain(byId.upper.faculty);
    expect(['auteur', 'reception']).toContain(byId.lower.faculty);
    const middle = instance.zones.filter(
      (z) => !z.isTutorial && !z.isBoss && !z.isFinale
    );
    expect(middle.map((z) => z.tier)).toEqual([1, 2]);
    expect(byId.boss.faculty).toBe('statute');
    expect(byId.boss.tier).toBe(3);
    expect(byId.forbidden.faculty).toBe('paranoidSignal');
    expect(byId.forbidden.tier).toBe(4);

    expect(byId.upper.encounters.length).toBeGreaterThan(0);
    expect(byId.forbidden.encounters.length).toBeGreaterThan(0);
  });

  it('resolves truth.culpritCastId from the culprit role', () => {
    const instance = shuffleEpisode(baseDef(), { seed: 11 });
    expect(instance.truth.culpritRole).toBe('culprit');
    expect(instance.truth.culpritCastId).toBe(instance.cast.culprit);
    expect(instance.truth.requiredEvidence).toEqual(['clue_a', 'clue_b']);
    expect(instance.episodeId).toBe('test-episode');
    expect(instance.seed).toBe(11);
  });

  it('throws on an invalid definition', () => {
    const def = baseDef();
    def.zones = [];
    expect(() => shuffleEpisode(def, { seed: 1 })).toThrow(/Invalid episode definition/);
  });
});
