import { describe, it, expect } from 'vitest';
import {
  listSlots,
  fillTemplate,
  buildSlotBag,
} from '../src/engine/mystery/DialogueSlots.js';

describe('DialogueSlots', () => {
  it('lists slot names in order of appearance', () => {
    expect(listSlots('Hello {player}, meet {boss}.')).toEqual([
      'player',
      'boss',
    ]);
    expect(listSlots('No slots here.')).toEqual([]);
    expect(listSlots(null)).toEqual([]);
  });

  it('fills known slots and leaves missing slots literal', () => {
    expect(fillTemplate('Hello {player}, meet {boss}.', { player: 'New Starter' })).toBe(
      'Hello New Starter, meet {boss}.'
    );
    expect(fillTemplate('No slots here.', { player: 'X' })).toBe('No slots here.');
  });

  it('replaces multiple slots and coerces non-string values', () => {
    expect(
      fillTemplate('{culprit} filed {count} forms for {witness}.', {
        culprit: 'The Culprit',
        count: 42,
        witness: 'The Witness',
      })
    ).toBe('The Culprit filed 42 forms for The Witness.');
  });

  it('leaves an undefined slot value literal', () => {
    expect(fillTemplate('Hello {player}.', { player: undefined })).toBe(
      'Hello {player}.'
    );
  });

  it('builds a slot bag mapping roles to cast names', () => {
    const bag = buildSlotBag({
      episodeId: 'test-episode',
      def: { title: 'Test Episode' },
      cast: {
        player: 'player',
        boss: 'headLibrarian',
        rival: 'dutyOfficer',
        witness: 'facilitiesManager',
        culprit: 'writerInResidence',
        redHerring: 'registrarBursar',
      },
    });

    expect(bag.player).toBe('New Starter');
    expect(bag.daemonName).toBe('Consierge64');
    expect(bag.episodeId).toBe('test-episode');
    expect(bag.episodeTitle).toBe('Test Episode');
    expect(bag.boss).toBe('Head Librarian');
    expect(bag.rival).toBe('Duty Officer');
    expect(bag.witness).toBe('Facilities Manager');
    expect(bag.culprit).toBe('Writer-in-Residence');
    expect(bag.redHerring).toBe('Registrar / Bursar');
  });
});
