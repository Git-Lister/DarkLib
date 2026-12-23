import { describe, it, expect, beforeEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import { getDaemonBias, biasLine } from '../src/engine/mystery/DaemonBias.js';
import { FACULTY_IDS } from '../src/engine/mystery/Faculties.js';

describe('DaemonBias', () => {
  let gameState;

  beforeEach(() => {
    gameState = new GameState(new EventBus());
  });

  it('reports balanced bias when all faculties are equal', () => {
    const bias = getDaemonBias(gameState);
    expect(bias.allEqual).toBe(true);
    expect(bias.dominant).toEqual(FACULTY_IDS);
    expect(bias.weak).toEqual(FACULTY_IDS);
    expect(bias.toneFaculty).toBe('statute');
    expect(biasLine(bias)).toBe('BALANCED');
  });

  it('reports auteur as dominant after raising it and includes AUTEUR in biasLine', () => {
    gameState.adjustFaculty('auteur', 2);
    const bias = getDaemonBias(gameState);

    expect(bias.allEqual).toBe(false);
    expect(bias.dominant).toEqual(['auteur']);
    expect(bias.toneFaculty).toBe('auteur');
    expect(bias.weak).not.toContain('auteur');
    expect(biasLine(bias)).toContain('DAEMON BIAS: AUTEUR /');
    expect(biasLine(bias)).toContain('AUTEUR');
  });

  it('computes weak faculties from the minimum value in canonical order', () => {
    gameState.adjustFaculty('statute', -1);
    gameState.adjustFaculty('deadpan', -1);
    const bias = getDaemonBias(gameState);

    expect(bias.weak).toEqual(['statute', 'deadpan']);
    expect(bias.dominant).not.toContain('statute');
    expect(biasLine(bias)).toContain('/ STATUTE/DEADPAN');
  });
});
