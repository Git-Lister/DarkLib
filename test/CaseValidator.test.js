import { describe, it, expect } from 'vitest';
import { validateCase } from '../src/engine/mystery/CaseValidator.js';

function makeValidCase() {
  return {
    id: 'case-001',
    title: 'The Overdue Notice',
    truth: {
      culprit: 'npc-registrar',
      method: 'Filed the reading room notice after hours',
      motive: 'To bury the missing microfilm record',
      requiredEvidence: ['clue-notice', 'clue-microfilm'],
    },
    npcs: [
      {
        id: 'npc-registrar',
        name: 'The Registrar',
        knowledge: [
          {
            id: 'know-registrar-1',
            kind: 'document',
            text: 'The notice was stamped late.',
            disclosure: {
              minTrust: 2,
              requiresClue: 'clue-notice',
              notBeforeStage: 1,
            },
          },
        ],
        fallback: {
          unknown: 'I cannot help you with that.',
          tooEarly: 'Not yet.',
          lowTrust: 'Why should I tell you?',
        },
      },
    ],
    clues: [
      {
        id: 'clue-notice',
        title: 'Stamped Notice',
        summary: 'A notice stamped after closing.',
        detail: 'The timestamp does not match the ledger.',
        tags: ['document'],
        links: ['clue-microfilm'],
        isHyperclue: false,
      },
      {
        id: 'clue-microfilm',
        title: 'Missing Microfilm',
        summary: 'A reel is missing from the cabinet.',
        detail: 'The index card remains.',
        tags: ['anomaly'],
        links: [],
        isHyperclue: true,
      },
    ],
    recipes: [
      {
        id: 'recipe-1',
        inputs: ['clue-notice', 'clue-microfilm'],
        output: 'clue-notice',
      },
    ],
    puzzles: [
      {
        id: 'puzzle-1',
        type: 'terminal',
        answer: 'OVERDUE',
      },
    ],
  };
}

describe('validateCase', () => {
  it('accepts a valid fixture', () => {
    const result = validateCase(makeValidCase());
    expect(result).toEqual({ valid: true, errors: [] });
  });

  it('does not throw on malformed input', () => {
    expect(() => validateCase(null)).not.toThrow();
    expect(validateCase(null).valid).toBe(false);
    expect(validateCase([]).valid).toBe(false);
    expect(validateCase({}).valid).toBe(false);
  });

  it('fails when truth is missing', () => {
    const data = makeValidCase();
    delete data.truth;
    const result = validateCase(data);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.includes('truth'))).toBe(true);
  });

  it('fails on duplicate clue ids', () => {
    const data = makeValidCase();
    data.clues.push({ ...data.clues[0] });
    const result = validateCase(data);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.includes('Duplicate clue id'))).toBe(true);
  });

  it('fails when the culprit is not an NPC', () => {
    const data = makeValidCase();
    data.truth.culprit = 'npc-missing';
    const result = validateCase(data);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.includes('truth.culprit'))).toBe(true);
  });

  it('fails when requiredEvidence is empty or references an unknown clue', () => {
    const empty = makeValidCase();
    empty.truth.requiredEvidence = [];
    expect(validateCase(empty).valid).toBe(false);

    const unknown = makeValidCase();
    unknown.truth.requiredEvidence = ['clue-missing'];
    const result = validateCase(unknown);
    expect(result.valid).toBe(false);
    expect(
      result.errors.some((error) => error.includes('requiredEvidence references unknown clue id'))
    ).toBe(true);
  });

  it('fails when a disclosure requires an unknown clue or invalid trust/stage', () => {
    const unknownClue = makeValidCase();
    unknownClue.npcs[0].knowledge[0].disclosure.requiresClue = 'clue-missing';
    expect(validateCase(unknownClue).valid).toBe(false);

    const badTrust = makeValidCase();
    badTrust.npcs[0].knowledge[0].disclosure.minTrust = 4;
    expect(validateCase(badTrust).valid).toBe(false);

    const badStage = makeValidCase();
    badStage.npcs[0].knowledge[0].disclosure.notBeforeStage = -1;
    expect(validateCase(badStage).valid).toBe(false);
  });

  it('fails when an NPC fallback.unknown is missing or empty', () => {
    const data = makeValidCase();
    data.npcs[0].fallback.unknown = '';
    const result = validateCase(data);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.includes('fallback.unknown'))).toBe(true);
  });

  it('fails on duplicate recipe and puzzle ids', () => {
    const data = makeValidCase();
    data.recipes.push({ ...data.recipes[0] });
    data.puzzles.push({ ...data.puzzles[0] });
    const result = validateCase(data);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.includes('Duplicate recipe id'))).toBe(true);
    expect(result.errors.some((error) => error.includes('Duplicate puzzle id'))).toBe(true);
  });

  it('fails on an unknown recipe clue reference', () => {
    const data = makeValidCase();
    data.recipes[0].inputs = ['clue-missing'];
    data.recipes[0].output = 'clue-missing';
    const result = validateCase(data);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('fails on an invalid puzzle type', () => {
    const data = makeValidCase();
    data.puzzles[0].type = 'riddle';
    const result = validateCase(data);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.includes('puzzles[0].type'))).toBe(true);
  });

  it('fails when optional fields are present with the wrong type', () => {
    const data = makeValidCase();
    data.clues[0].tags = 'document';
    data.clues[0].isHyperclue = 'no';
    data.recipes[0].inputs = 'clue-notice';
    const result = validateCase(data);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.includes('tags'))).toBe(true);
    expect(result.errors.some((error) => error.includes('isHyperclue'))).toBe(true);
    expect(result.errors.some((error) => error.includes('inputs'))).toBe(true);
  });
});
