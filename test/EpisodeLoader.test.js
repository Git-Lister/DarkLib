import { describe, it, expect } from 'vitest';
import fixtureRaw from './fixtures/episode-base.yaml?raw';
import {
  parseEpisodeYaml,
  loadEpisodeFromYaml,
} from '../src/engine/mystery/EpisodeLoader.js';

describe('EpisodeLoader', () => {
  it('parses the base fixture YAML and validates as valid', () => {
    const def = parseEpisodeYaml(fixtureRaw);
    expect(def.id).toBe('test-episode');
    expect(def.title).toBe('Test Episode');

    const result = loadEpisodeFromYaml(fixtureRaw);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.def.id).toBe('test-episode');
  });

  it('returns valid:false with errors for invalid YAML definitions', () => {
    const invalidYaml = `
id: broken-episode
title: ""
zones: []
truth:
  culpritRole: culprit
`;
    const result = loadEpisodeFromYaml(invalidYaml);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.def).toBeDefined();
  });

  it('reports malformed YAML as invalid instead of throwing', () => {
    const result = loadEpisodeFromYaml('id: [unterminated');
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatch(/YAML parse error/);
    expect(result.def).toBeNull();
  });
});
