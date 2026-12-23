import { describe, it, expect, beforeEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import EpisodeRuntime from '../src/engine/episode/EpisodeRuntime.js';
import { MethodDrift } from '../src/engine/mystery/MethodDrift.js';
import { FACULTY_IDS } from '../src/engine/mystery/Faculties.js';
import {
  resolveEncounter,
  correctChoiceIndex,
  getEncounterOptions,
} from '../src/engine/episode/EncounterFlow.js';

function setup(seed = 42) {
  const eventBus = new EventBus();
  const gameState = new GameState(eventBus);
  const runtime = new EpisodeRuntime(eventBus, gameState);
  runtime.init({ seed });
  const methodDrift = new MethodDrift(eventBus, gameState);
  return { eventBus, gameState, runtime, methodDrift };
}

describe('EncounterFlow', () => {
  let ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('bureaucracy success discovers clueOutput, marks resolved and records drift', () => {
    const { gameState, runtime, methodDrift } = ctx;
    const encounter = runtime.getEncounterById('registry_encounter');
    const result = resolveEncounter(
      {
        encounter,
        zoneFaculty: 'statute',
        gameState,
        runtime,
        methodDrift,
        seed: 42,
      },
      { take: { facultyId: 'statute' } }
    );

    expect(result.success).toBe(true);
    expect(result.clueOutput).toBe('clue_catalogue_gap');
    expect(gameState.hasClue('clue_catalogue_gap')).toBe(true);
    expect(runtime.isEncounterResolved('registry_encounter')).toBe(true);
    expect(gameState.getFacultyDrift('statute')).toBe(1);
  });

  it('bureaucracy failure logs a bad take and costs Composure', () => {
    const { gameState, runtime } = ctx;
    gameState.setFaculty('deadpan', 0);
    const encounter = runtime.getEncounterById('registry_encounter');
    const livesBefore = gameState.getLives();

    const result = resolveEncounter(
      { encounter, zoneFaculty: 'statute', gameState, runtime, seed: 42 },
      { take: { facultyId: 'deadpan' } }
    );

    expect(result.success).toBe(false);
    expect(gameState.getLives()).toBe(livesBefore - 1);
    expect(gameState.getBadTakes()).toHaveLength(1);
    expect(runtime.isEncounterResolved('registry_encounter')).toBe(false);
  });

  it('buddy succeeds on the deterministic correct choice', () => {
    const { gameState, runtime } = ctx;
    const encounter = runtime.getEncounterById('stacks_encounter');
    const correct = correctChoiceIndex(encounter, 'bluntForce', 42, 2);

    const result = resolveEncounter(
      { encounter, zoneFaculty: 'bluntForce', gameState, runtime, seed: 42 },
      { choice: correct }
    );

    expect(result.success).toBe(true);
    expect(gameState.hasClue('clue_stacks_whisper')).toBe(true);
  });

  it('buddy failure logs a bad take without Composure loss (difficulty < 2)', () => {
    const { gameState, runtime } = ctx;
    const encounter = runtime.getEncounterById('stacks_encounter');
    const correct = correctChoiceIndex(encounter, 'bluntForce', 42, 2);
    const wrong = correct === 0 ? 1 : 0;
    const livesBefore = gameState.getLives();

    const result = resolveEncounter(
      { encounter, zoneFaculty: 'bluntForce', gameState, runtime, seed: 42 },
      { choice: wrong }
    );

    expect(result.success).toBe(false);
    expect(gameState.getLives()).toBe(livesBefore);
    expect(gameState.getBadTakes()).toHaveLength(1);
  });

  it('strangeHappening succeeds when the take matches the zone faculty', () => {
    const { gameState, runtime } = ctx;
    const encounter = runtime.getEncounterById('av_encounter');
    const zone = runtime.getZoneByRoomId('av_room');

    const result = resolveEncounter(
      { encounter, zoneFaculty: zone.faculty, gameState, runtime, seed: 42 },
      { take: { facultyId: zone.faculty } }
    );

    expect(result.success).toBe(true);
    expect(gameState.hasClue('clue_rota_anomaly')).toBe(true);
  });

  it('strangeHappening failure costs Composure and logs a bad take', () => {
    const { gameState, runtime } = ctx;
    const encounter = runtime.getEncounterById('av_encounter');
    const zone = runtime.getZoneByRoomId('av_room');
    const wrongFaculty = FACULTY_IDS.find((id) => id !== zone.faculty);
    const livesBefore = gameState.getLives();

    const result = resolveEncounter(
      { encounter, zoneFaculty: zone.faculty, gameState, runtime, seed: 42 },
      { take: { facultyId: wrongFaculty } }
    );

    expect(result.success).toBe(false);
    expect(gameState.getLives()).toBe(livesBefore - 1);
    expect(gameState.getBadTakes()).toHaveLength(1);
  });

  it('sillyGore success gives clueOutput and failure costs Fortitude', () => {
    const { gameState, runtime } = ctx;
    const encounter = runtime.getEncounterById('periodicals_encounter');
    const correct = correctChoiceIndex(encounter, 'forensics', 42, 3);

    const ok = resolveEncounter(
      { encounter, zoneFaculty: 'forensics', gameState, runtime, seed: 42 },
      { choice: correct }
    );
    expect(ok.success).toBe(true);
    expect(gameState.hasClue('clue_demolition_manifest')).toBe(true);

    const retryEncounter = { ...encounter, id: 'periodicals_encounter_2' };
    const fortitudeBefore = gameState.getFortitude();
    const wrong = (correct + 1) % 3;
    const fail = resolveEncounter(
      { encounter: retryEncounter, zoneFaculty: 'forensics', gameState, runtime, seed: 42 },
      { choice: wrong }
    );
    expect(fail.success).toBe(false);
    expect(gameState.getFortitude()).toBe(fortitudeBefore - 1);
  });

  it('action success requires the correct choice and sufficient faculty', () => {
    const { gameState, runtime } = ctx;
    const encounter = runtime.getEncounterById('quiet_encounter');
    const zone = runtime.getZoneByRoomId('quiet_floor');
    const correct = correctChoiceIndex(encounter, zone.faculty, 42, 3);

    const ok = resolveEncounter(
      { encounter, zoneFaculty: zone.faculty, gameState, runtime, seed: 42 },
      { choice: correct }
    );
    expect(ok.success).toBe(true);
    expect(gameState.hasClue('clue_culprit_motive')).toBe(true);
  });

  it('action failure costs Fortitude', () => {
    const { gameState, runtime } = ctx;
    const encounter = { ...runtime.getEncounterById('quiet_encounter'), id: 'quiet_encounter_2' };
    const zone = runtime.getZoneByRoomId('quiet_floor');
    const correct = correctChoiceIndex(encounter, zone.faculty, 42, 3);
    const wrong = (correct + 1) % 3;
    const fortitudeBefore = gameState.getFortitude();

    const fail = resolveEncounter(
      { encounter, zoneFaculty: zone.faculty, gameState, runtime, seed: 42 },
      { choice: wrong }
    );
    expect(fail.success).toBe(false);
    expect(gameState.getFortitude()).toBe(fortitudeBefore - 1);
  });

  it('boss and terminal encounters are delegated, not resolved', () => {
    const { gameState, runtime } = ctx;
    const boss = runtime.getEncounterById('boss_confrontation');
    const result = resolveEncounter({ encounter: boss, gameState, runtime }, {});
    expect(result.success).toBe(false);
    expect(result.message).toBe('DELEGATED');
    expect(runtime.isEncounterResolved('boss_confrontation')).toBe(false);
  });

  it('already-resolved encounters do not re-grant', () => {
    const { gameState, runtime } = ctx;
    const encounter = runtime.getEncounterById('registry_encounter');

    const first = resolveEncounter(
      { encounter, zoneFaculty: 'statute', gameState, runtime, seed: 42 },
      { take: { facultyId: 'statute' } }
    );
    expect(first.success).toBe(true);

    const second = resolveEncounter(
      { encounter, zoneFaculty: 'statute', gameState, runtime, seed: 42 },
      { take: { facultyId: 'statute' } }
    );
    expect(second.alreadyResolved).toBe(true);
    expect(second.success).toBe(false);
    expect(second.message).toBe('ENCOUNTER RESOLVED');
  });

  it('runtime exposes zone/room encounter lookups and resolved tracking', () => {
    const { runtime } = ctx;
    expect(runtime.getEncounterById('registry_encounter')).not.toBeNull();
    expect(runtime.getEncountersForZone('registry')).toHaveLength(1);
    expect(runtime.getEncountersForRoom('registry')[0].id).toBe('registry_encounter');
    expect(runtime.isEncounterResolved('registry_encounter')).toBe(false);
    expect(runtime.markEncounterResolved('registry_encounter')).toBe(true);
    expect(runtime.isEncounterResolved('registry_encounter')).toBe(true);
    expect(runtime.markEncounterResolved('registry_encounter')).toBe(false);
  });

  it('getEncounterOptions returns takes for faculty kinds and choices otherwise', () => {
    const { gameState, runtime } = ctx;
    const bureaucracy = runtime.getEncounterById('registry_encounter');
    const takes = getEncounterOptions(bureaucracy, gameState, 'statute');
    expect(takes.type).toBe('takes');
    expect(takes.items.length).toBeGreaterThan(0);
    expect(takes.items[0].facultyId).toBeTruthy();

    const buddy = runtime.getEncounterById('stacks_encounter');
    const choices = getEncounterOptions(buddy, gameState, 'bluntForce');
    expect(choices.type).toBe('choices');
    expect(choices.items).toHaveLength(2);
  });
});
