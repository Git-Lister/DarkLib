import { describe, it, expect, vi, afterEach } from 'vitest';
import DialoguePanel from '../src/engine/ui/DialoguePanel.js';

describe('DialoguePanel', () => {
  let panel;

  afterEach(() => {
    if (panel) {
      panel.close(false);
      panel = null;
    }
    document.body.innerHTML = '';
  });

  function openPanel(overrides = {}) {
    document.body.innerHTML = '<div id="ui-root"></div>';
    panel = new DialoguePanel();
    const onTopic = vi.fn(() => 'Revealed topic text.');
    const onTake = vi.fn(() => ({ text: 'Take landed.' }));
    const onClose = vi.fn();
    panel.open({
      title: 'Duty Officer',
      subtitle: 'The Culprit',
      greeting: 'State of the art, they said.',
      topics: [
        {
          id: 't1',
          kind: 'document',
          clueId: 'clue_rota_anomaly',
          clueTitle: 'Rota Anomaly',
          text: 'Topic text.',
        },
        { id: 't2', kind: 'alibi', text: 'Alibi text.' },
      ],
      takes: [
        {
          facultyId: 'statute',
          name: 'Statute',
          label: 'CITE PROCEDURE',
          text: 'Ask for the register.',
        },
      ],
      clueTitles: { clue_rota_anomaly: 'Rota Anomaly' },
      onTopic,
      onTake,
      onClose,
      ...overrides,
    });
    return { onTopic, onTake, onClose };
  }

  it('opens a modal with header, greeting, topics, takes, log and footer', () => {
    openPanel();
    const overlay = document.querySelector('.dialogue-overlay');
    expect(overlay).not.toBeNull();
    expect(overlay.textContent).toContain('Duty Officer');
    expect(overlay.textContent).toContain('The Culprit');
    expect(overlay.textContent).toContain('State of the art, they said.');
    expect(overlay.textContent).toContain('Rota Anomaly');
    expect(overlay.textContent).toContain('alibi');
    expect(overlay.textContent).toContain('Statute — CITE PROCEDURE');
    expect(overlay.textContent).toContain('[ESC] CLOSE');
    expect(overlay.textContent).toContain('NO RESPONSES YET');
  });

  it('topic clicks call onTopic and append returned text to the log', () => {
    const { onTopic } = openPanel();
    document.querySelector('[data-topic-index="0"]').click();
    expect(onTopic).toHaveBeenCalledTimes(1);
    expect(onTopic.mock.calls[0][0].id).toBe('t1');
    const log = document.querySelector('.dialogue-log').textContent;
    expect(log).toContain('Revealed topic text.');
  });

  it('take clicks call onTake and append the result text', () => {
    const { onTake } = openPanel();
    document.querySelector('[data-take-index="0"]').click();
    expect(onTake).toHaveBeenCalledTimes(1);
    expect(onTake.mock.calls[0][0].facultyId).toBe('statute');
    expect(document.querySelector('.dialogue-log').textContent).toContain(
      'Take landed.'
    );
  });

  it('ESC and close button close the panel and notify onClose', () => {
    const { onClose } = openPanel();
    window.dispatchEvent(
      new window.KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
    );
    expect(document.querySelector('.dialogue-overlay')).toBeNull();
    expect(onClose).toHaveBeenCalledTimes(1);

    const second = openPanel();
    document.querySelector('.dialogue-close').click();
    expect(document.querySelector('.dialogue-overlay')).toBeNull();
    expect(second.onClose).toHaveBeenCalledTimes(1);
  });

  it('blocks movement keys while open', () => {
    openPanel();
    for (const key of ['w', 'ArrowUp']) {
      const event = new window.KeyboardEvent('keydown', {
        key,
        cancelable: true,
      });
      window.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    }
  });
});
