import { describe, it, expect } from 'vitest';
import {
  DialogueProvider,
  TemplateDialogueProvider,
} from '../src/engine/mystery/DialogueProvider.js';
import {
  TerminalDaemon,
  DeterministicTerminalDaemon,
} from '../src/engine/mystery/TerminalDaemon.js';

describe('dialogue and terminal contracts', () => {
  it('base interfaces reject unimplemented calls', async () => {
    await expect(new DialogueProvider().generate({})).rejects.toThrow('not implemented');
    await expect(new TerminalDaemon().query({})).rejects.toThrow('not implemented');
  });

  it('TemplateDialogueProvider returns a deterministic fallback response', async () => {
    const provider = new TemplateDialogueProvider();
    const response = await provider.generate({ fallbackText: 'I cannot help you with that.' });
    expect(response).toEqual({
      dialogue: 'I cannot help you with that.',
      usedKnowledgeIds: [],
      newDisclosures: [],
      moodDelta: {},
      suggestedActions: [],
    });
    expect(await provider.generate({})).toEqual({
      dialogue: '',
      usedKnowledgeIds: [],
      newDisclosures: [],
      moodDelta: {},
      suggestedActions: [],
    });
  });

  it('DeterministicTerminalDaemon returns a safe archive-only response', async () => {
    const daemon = new DeterministicTerminalDaemon();
    const response = await daemon.query({});
    expect(response.mode).toBe('DETERMINISTIC');
    expect(response.usedClueIds).toEqual([]);
    expect(typeof response.message).toBe('string');
    expect(response.message.length).toBeGreaterThan(0);
  });

  it('DeterministicTerminalDaemon echoes biasTone only when bias is provided', async () => {
    const daemon = new DeterministicTerminalDaemon();
    const base = await daemon.query({});
    expect(base.biasTone).toBeUndefined();

    const biased = await daemon.query({ bias: { toneFaculty: 'auteur' } });
    expect(biased.biasTone).toBe('auteur');
    expect(biased.message).toBe(base.message);

    const prefixed = await daemon.query({
      bias: { toneFaculty: 'auteur' },
      includeBiasTone: true,
    });
    expect(prefixed.biasTone).toBe('auteur');
    expect(prefixed.message).toBe(`[AUTEUR] ${base.message}`);
  });
});
