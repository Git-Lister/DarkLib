import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import EpisodeRuntime from '../src/engine/episode/EpisodeRuntime.js';
import { loadEpisodeFromYaml } from '../src/engine/mystery/EpisodeLoader.js';
import { SHUFFLABLE_ROLES } from '../src/engine/mystery/Roles.js';

const episodeYamlPath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'content/cases/darklib-state-of-the-art.yaml'
);

function setup(seed = 42) {
  const eventBus = new EventBus();
  const gameState = new GameState(eventBus);
  const runtime = new EpisodeRuntime(eventBus, gameState);
  runtime.init({ seed });
  return { eventBus, gameState, runtime };
}

function setNpcTrust(gameState, role, trust) {
  const caseState = gameState.getCaseState();
  const npcs = { ...caseState.npcs };
  npcs[role] = { ...npcs[role], trust };
  gameState.setCaseState({ npcs });
}

describe('EpisodeRuntime', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('loads and validates the authored episode YAML from content/cases', () => {
    const raw = readFileSync(episodeYamlPath, 'utf8');
    const result = loadEpisodeFromYaml(raw);
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
    expect(result.def.id).toBe('darklib-state-of-the-art');
    expect(result.def.title).toBe('DARKLIB: STATE OF THE ART');
    expect(result.def.clues).toHaveLength(11);
    expect(result.def.roleDialogue.culprit).toBeDefined();
    expect(result.def.roleDialogue.boss).toBeDefined();
  });

  it('seeded init is deterministic for cast and zone order', () => {
    const first = setup(1234);
    const second = setup(1234);

    expect(first.runtime.getSeed()).toBe(1234);
    expect(first.runtime.getInstance().cast).toEqual(
      second.runtime.getInstance().cast
    );
    expect(first.runtime.getInstance().zones).toEqual(
      second.runtime.getInstance().zones
    );
    expect(first.runtime.getTruth()).toEqual(second.runtime.getTruth());
  });

  it('emits episodeStarted with episodeId, seed, cast and zones', () => {
    const eventBus = new EventBus();
    const gameState = new GameState(eventBus);
    const runtime = new EpisodeRuntime(eventBus, gameState);
    const handler = vi.fn();
    eventBus.on('episodeStarted', handler);

    runtime.init({ seed: 99 });

    expect(handler).toHaveBeenCalledTimes(1);
    const payload = handler.mock.calls[0][0];
    expect(payload.episodeId).toBe('darklib-state-of-the-art');
    expect(payload.seed).toBe(99);
    expect(payload.cast).toEqual(runtime.getInstance().cast);
    expect(payload.zones).toEqual(runtime.getInstance().zones);
  });

  it('hydrates caseState caseId, stage and NPCs', () => {
    const { gameState, runtime } = setup(5);
    const caseState = gameState.getCaseState();

    expect(caseState.caseId).toBe('darklib-state-of-the-art');
    expect(caseState.stage).toBe(0);

    const roles = ['boss', ...SHUFFLABLE_ROLES];
    expect(Object.keys(caseState.npcs).sort()).toEqual([...roles].sort());
    for (const role of roles) {
      const npc = caseState.npcs[role];
      expect(npc.castId).toBe(runtime.getRoleCast(role));
      expect(typeof npc.name).toBe('string');
      expect(npc.name.length).toBeGreaterThan(0);
      expect(npc.trust).toBe(1);
      expect(npc.patience).toBe(3);
      expect(npc.disclosed).toEqual([]);
      expect(npc.mood).toBe('guarded');
    }
    expect(caseState.npcs.boss.castId).toBe('headLibrarian');
    expect(caseState.npcs.boss.name).toBe('Head Librarian');
  });

  it('discoverClue adds a clue, emits clueDiscovered and guards duplicates', () => {
    const { eventBus, gameState, runtime } = setup();
    const handler = vi.fn();
    eventBus.on('clueDiscovered', handler);

    expect(runtime.discoverClue('clue_library_card')).toBe(true);
    expect(gameState.hasClue('clue_library_card')).toBe(true);
    expect(gameState.getClue('clue_library_card').title).toBe(
      'New Starter Library Card'
    );
    expect(handler).toHaveBeenCalledTimes(1);

    expect(runtime.discoverClue('clue_library_card')).toBe(false);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(runtime.discoverClue('missing_clue')).toBe(false);
  });

  it('getAvailableKnowledge gates by stage, trust and required clue', () => {
    const { gameState, runtime } = setup();

    expect(runtime.getAvailableKnowledge('culprit')).toEqual([]);

    runtime.setStage(1);
    expect(
      runtime.getAvailableKnowledge('culprit').map((entry) => entry.id)
    ).toEqual(['culprit_alibi']);

    runtime.setStage(2);
    expect(
      runtime.getAvailableKnowledge('culprit').map((entry) => entry.id)
    ).toEqual(['culprit_alibi', 'culprit_rota']);

    setNpcTrust(gameState, 'culprit', 2);
    expect(
      runtime.getAvailableKnowledge('culprit').map((entry) => entry.id)
    ).toEqual(['culprit_alibi', 'culprit_rota']);

    runtime.discoverClue('clue_rota_anomaly');
    expect(
      runtime.getAvailableKnowledge('culprit').map((entry) => entry.id)
    ).toEqual(['culprit_alibi', 'culprit_rota', 'culprit_motive']);
  });

  it('revealKnowledge marks disclosed and discovers the attached clue', () => {
    const { gameState, runtime } = setup();
    runtime.setStage(2);

    const available = runtime.getAvailableKnowledge('culprit');
    const rotaEntry = available.find((entry) => entry.id === 'culprit_rota');
    const revealed = runtime.revealKnowledge('culprit', rotaEntry);

    expect(revealed.clueId).toBe('clue_rota_anomaly');
    expect(revealed.text).toBe(rotaEntry.text);
    expect(gameState.hasClue('clue_rota_anomaly')).toBe(true);
    expect(gameState.getCaseState().npcs.culprit.disclosed).toContain(
      'culprit_rota'
    );

    const alibiEntry = available.find((entry) => entry.id === 'culprit_alibi');
    const noClue = runtime.revealKnowledge('culprit', alibiEntry);
    expect(noClue.clueId).toBeNull();
    expect(gameState.getCaseState().npcs.culprit.disclosed).toContain(
      'culprit_alibi'
    );
  });

  it('tryCombine resolves unordered recipes and adds clue plus hypothesis', () => {
    const { eventBus, gameState, runtime } = setup();
    const linked = vi.fn();
    eventBus.on('clueLinked', linked);
    runtime.discoverClue('clue_intro_merger');
    runtime.discoverClue('clue_catalogue_gap');

    const result = runtime.tryCombine(
      'clue_catalogue_gap',
      'clue_intro_merger'
    );

    expect(result.success).toBe(true);
    expect(result.outputClueId).toBe('clue_recipe_daemon_link');
    expect(result.message).toContain('Daemon Migration Link');
    expect(gameState.hasClue('clue_recipe_daemon_link')).toBe(true);
    expect(gameState.getHypotheses()).toHaveLength(1);
    const hypothesis = gameState.getHypotheses()[0];
    expect(hypothesis.id).toBe('recipe_daemon_link');
    expect(hypothesis.title).toBe('DEDUCTION: Daemon Migration Link');
    expect(hypothesis.source).toBe('recipe');
    expect(hypothesis.inputs).toEqual([
      'clue_catalogue_gap',
      'clue_intro_merger',
    ]);
    expect(linked).toHaveBeenCalledWith({
      inputs: ['clue_catalogue_gap', 'clue_intro_merger'],
      output: 'clue_recipe_daemon_link',
    });
  });

  it('tryCombine rejects non-matches, duplicate inputs and undiscovered clues', () => {
    const { gameState, runtime } = setup();
    runtime.discoverClue('clue_library_card');
    runtime.discoverClue('clue_demolition_manifest');

    const nonMatch = runtime.tryCombine(
      'clue_library_card',
      'clue_demolition_manifest'
    );
    expect(nonMatch.success).toBe(false);
    expect(nonMatch.outputClueId).toBeNull();
    expect(nonMatch.message).toBe('NO MATCHING RECIPE');

    expect(runtime.tryCombine('clue_library_card', 'clue_library_card')).toEqual(
      {
        success: false,
        outputClueId: null,
        message: 'SELECT TWO DISTINCT CLUES',
      }
    );
    expect(runtime.tryCombine('clue_library_card', 'clue_intro_merger')).toEqual(
      {
        success: false,
        outputClueId: null,
        message: 'CLUE NOT FOUND',
      }
    );
    expect(gameState.getHypotheses()).toEqual([]);
  });

  it('submitAccusation accepts the culprit plus required evidence and emits good ending', () => {
    const { eventBus, runtime } = setup();
    const submitted = vi.fn();
    const ended = vi.fn();
    eventBus.on('accusationSubmitted', submitted);
    eventBus.on('endingReached', ended);

    const result = runtime.submitAccusation({
      suspectRole: 'culprit',
      evidenceIds: runtime.getTruth().requiredEvidence,
    });

    expect(result).toEqual({ correct: true, reason: 'ACCUSATION_UPHELD' });
    expect(submitted).toHaveBeenCalledWith({
      correct: true,
      culpritCast: runtime.getRoleCast('culprit'),
      evidenceIds: runtime.getTruth().requiredEvidence,
    });
    expect(ended).toHaveBeenCalledWith({ kind: 'good' });
  });

  it('submitAccusation rejects wrong culprit and missing evidence with bad ending', () => {
    const { eventBus, runtime } = setup();
    const ended = vi.fn();
    eventBus.on('endingReached', ended);

    const wrong = runtime.submitAccusation({
      suspectRole: 'rival',
      evidenceIds: runtime.getTruth().requiredEvidence,
    });
    expect(wrong).toEqual({ correct: false, reason: 'WRONG_SUSPECT' });

    const enough = runtime.submitAccusation({
      suspectRole: 'culprit',
      evidenceIds: ['clue_catalogue_gap'],
    });
    expect(enough).toEqual({
      correct: false,
      reason: 'INSUFFICIENT_EVIDENCE',
    });
    expect(ended).toHaveBeenNthCalledWith(1, { kind: 'bad' });
    expect(ended).toHaveBeenNthCalledWith(2, { kind: 'bad' });
  });

  it('setStage updates caseState and emits stage events', () => {
    const { eventBus, gameState, runtime } = setup();
    const gameHandler = vi.fn();
    const episodeHandler = vi.fn();
    eventBus.on('caseStageChanged', gameHandler);
    eventBus.on('episodeStageChanged', episodeHandler);

    expect(runtime.setStage(2)).toBe(2);
    expect(runtime.getStage()).toBe(2);
    expect(gameState.getCaseState().stage).toBe(2);
    expect(episodeHandler).toHaveBeenCalledWith({
      stage: 2,
      previousStage: 0,
    });
    expect(gameHandler).toHaveBeenCalledWith({
      stage: 2,
      previousStage: 0,
    });

    runtime.setStage(2);
    expect(episodeHandler).toHaveBeenCalledTimes(1);
  });

  it('exposes role helpers and zone lookup', () => {
    const { runtime } = setup();
    expect(runtime.getAllRoles().sort()).toEqual(
      ['boss', ...SHUFFLABLE_ROLES].sort()
    );
    expect(runtime.getCastName('boss')).toBe('Head Librarian');
    expect(runtime.getRoleDialogue('boss').greeting).toContain('state-of-the-art');
    expect(runtime.getZoneByRole('boss').isBoss).toBe(true);
    expect(runtime.getZoneByRole('culprit').id).toBe('stacks');
    expect(runtime.getZoneByRole('player').isTutorial).toBe(true);
    expect(runtime.getZoneByRole('forbidden').isFinale).toBe(true);
  });

  it('throws and logs on invalid YAML definitions', () => {
    const eventBus = new EventBus();
    const gameState = new GameState(eventBus);
    const runtime = new EpisodeRuntime(eventBus, gameState, {
      yamlText: 'id: broken\ntitle: Missing Everything\n',
    });
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => runtime.init({ seed: 1 })).toThrow(/Invalid episode definition/);
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
