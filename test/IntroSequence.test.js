import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import IntroSequence, { INTRO_SCRIPT } from '../src/engine/ui/IntroSequence.js';

function key(keyValue) {
  const event = new window.KeyboardEvent('keydown', {
    key: keyValue,
    bubbles: true,
    cancelable: true,
  });
  document.dispatchEvent(event);
  return event;
}

describe('IntroSequence', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="ui-root"></div>';
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('renders the intro overlay and skip reveals the full script', async () => {
    const intro = new IntroSequence();
    const promise = intro.start({ interval: 100000 });
    expect(document.querySelector('.intro-sequence')).not.toBeNull();

    intro.skip();
    await promise;

    expect(document.querySelector('.intro-sequence')).toBeNull();
  });

  it('skip() removes the DOM and resolves the promise', async () => {
    const intro = new IntroSequence();
    const promise = intro.start({ interval: 100000 });

    intro.skip();
    await promise;

    expect(document.querySelector('.intro-sequence')).toBeNull();
  });

  it('reveals the Marenghi / Twilight Zone script lines', () => {
    expect(INTRO_SCRIPT.join('\n\n')).toContain('Mancunian Way');
    expect(INTRO_SCRIPT.join('\n\n')).toContain('Who has DarkLib ensnared today?');

    const intro = new IntroSequence();
    intro.start({ interval: 100000 });
    intro.skip();

    const overlay = document.querySelector('.intro-sequence');
    expect(overlay).toBeNull();
    expect(INTRO_SCRIPT[4]).toBe('Who has DarkLib ensnared today?');
  });

  it('uses hazy glyph years instead of literal years', () => {
    const text = INTRO_SCRIPT.join('\n\n');
    expect(text).toContain('19\u259a0');
    expect(text).toContain('20\u259e0');
    expect(text).toContain('The records are a little unclear.');
    expect(text).not.toContain('1974');
    expect(text).not.toContain('1993');
  });

  it('Enter advances (skips) and removes the DOM', async () => {
    const intro = new IntroSequence();
    const promise = intro.start({ interval: 100000 });

    key('Enter');
    await promise;

    expect(document.querySelector('.intro-sequence')).toBeNull();
  });

  it('ESC advances (skips) and removes the DOM', async () => {
    const intro = new IntroSequence();
    const promise = intro.start({ interval: 100000 });

    key('Escape');
    await promise;

    expect(document.querySelector('.intro-sequence')).toBeNull();
  });

  it('completes naturally with a fast interval', async () => {
    const intro = new IntroSequence();
    await intro.start({ interval: 2 });

    expect(document.querySelector('.intro-sequence')).toBeNull();
  });
});
