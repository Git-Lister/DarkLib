import { describe, it, expect } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import EpisodeRuntime from '../src/engine/episode/EpisodeRuntime.js';
import { SHUFFLABLE_ROLES } from '../src/engine/mystery/Roles.js';
import fixtureRaw from './fixtures/episode-base.yaml?raw';
import { parseEpisodeYaml } from '../src/engine/mystery/EpisodeLoader.js';
import { validateEpisode } from '../src/engine/mystery/EpisodeValidator.js';

const GANG_ROOM_IDS = ['registry', 'periodicals', 'av_room', 'quiet_floor'];

function setup(seed = 42) {
  const eventBus = new EventBus();
  const gameState = new GameState(eventBus);
  const runtime = new EpisodeRuntime(eventBus, gameState);
  runtime.init({ seed });
  return { eventBus, gameState, runtime };
}

describe('Zone & gang spread', () => {
  it('spreads four shuffle zones with distinct faculties and roles across gang rooms', () => {
    const { runtime } = setup(42);
    const zones = runtime.getInstance().zones;

    const shuffleZones = zones.filter((zone) =>
      GANG_ROOM_IDS.includes(zone.roomId)
    );
    expect(shuffleZones).toHaveLength(4);

    const faculties = shuffleZones.map((zone) => zone.faculty);
    expect(new Set(faculties).size).toBe(4);

    const roles = shuffleZones.map((zone) => zone.role);
    expect(new Set(roles).size).toBe(4);
    expect([...roles].sort()).toEqual([...SHUFFLABLE_ROLES].sort());
  });

  it('keeps stacks as a fixed bluntForce hub and boss/finale fixed faculties', () => {
    const { runtime } = setup(7);
    const zones = runtime.getInstance().zones;
    const stacks = zones.find((zone) => zone.id === 'stacks');
    expect(stacks.faculty).toBe('bluntForce');
    expect(stacks.roomId).toBe('stacks');
    expect(stacks.role).toBeNull();

    const boss = zones.find((zone) => zone.isBoss);
    expect(boss.faculty).toBe('statute');
    const finale = zones.find((zone) => zone.isFinale);
    expect(finale.faculty).toBe('paranoidSignal');
  });

  it('exposes a zone layout with roomIds, faculties, roles and encounters', () => {
    const { runtime } = setup(11);
    const layout = runtime.getZoneLayout();
    expect(layout).toHaveLength(8);

    const registry = layout.find((zone) => zone.id === 'registry');
    expect(registry.roomId).toBe('registry');
    expect(registry.role).toBeTruthy();
    expect(registry.encounters.map((encounter) => encounter.id)).toContain(
      'registry_encounter'
    );

    for (const zone of layout) {
      if (GANG_ROOM_IDS.includes(zone.roomId)) {
        expect(zone.encounters).toHaveLength(1);
      }
    }
  });

  it('deterministically assigns the same spread for the same seed', () => {
    const a = setup(1234).runtime.getInstance().zones;
    const b = setup(1234).runtime.getInstance().zones;
    expect(a).toEqual(b);
  });

  it('authored encounters reference valid zones, existing clueOutputs and varied kinds', () => {
    const { runtime } = setup(42);
    const def = runtime.def;
    const zoneIds = new Set(def.zones.map((zone) => zone.id));
    const clueIds = new Set(def.clues.map((clue) => clue.id));
    const kinds = def.encounters.map((encounter) => encounter.kind);

    for (const encounter of def.encounters) {
      expect(zoneIds.has(encounter.zoneId)).toBe(true);
      if (encounter.clueOutput) {
        expect(clueIds.has(encounter.clueOutput)).toBe(true);
      }
    }
    expect(kinds).toEqual(
      expect.arrayContaining([
        'bureaucracy',
        'buddy',
        'strangeHappening',
        'sillyGore',
        'action',
        'boss',
      ])
    );
  });
});

describe('EpisodeValidator zone.roomId', () => {
  it('accepts a known zone.roomId', () => {
    const def = parseEpisodeYaml(fixtureRaw);
    def.zones[0].roomId = 'entrance';
    expect(validateEpisode(def).valid).toBe(true);
  });

  it('rejects an unknown zone.roomId', () => {
    const def = parseEpisodeYaml(fixtureRaw);
    def.zones[0].roomId = 'broom_closet';
    const result = validateEpisode(def);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.includes('roomId'))).toBe(true);
  });

  it('rejects a non-string zone.roomId', () => {
    const def = parseEpisodeYaml(fixtureRaw);
    def.zones[0].roomId = 42;
    const result = validateEpisode(def);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.includes('roomId'))).toBe(true);
  });
});
