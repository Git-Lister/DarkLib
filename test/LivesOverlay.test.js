import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import LivesOverlay from '../src/engine/ui/LivesOverlay.js';

describe('LivesOverlay composure reframing', () => {
  let eventBus;
  let overlay;

  beforeEach(() => {
    eventBus = new EventBus();
    document.body.innerHTML = '<div id="ui-root"></div>';
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  function composureText() {
    return document.querySelector('.lives-composure').textContent;
  }

  function fortitudeText() {
    return document.querySelector('.lives-fortitude').textContent;
  }

  it('renders COMPOSURE and FORTITUDE with filled pips at start', () => {
    overlay = new LivesOverlay(eventBus);
    overlay.render();
    expect(document.getElementById('lives-overlay')).not.toBeNull();
    expect(composureText()).toBe('COMPOSURE: ♥♥♥');
    expect(fortitudeText()).toBe('FORTITUDE: ▲▲▲');
  });

  it('updates filled and empty composure pips on livesChanged', () => {
    overlay = new LivesOverlay(eventBus);
    overlay.render();
    eventBus.emit('livesChanged', { lives: 2 });
    expect(composureText()).toBe('COMPOSURE: ♥♥♡');
  });

  it('updates composure pips on composureMaxChanged', () => {
    overlay = new LivesOverlay(eventBus);
    overlay.render();
    eventBus.emit('composureMaxChanged', { value: 4 });
    expect(composureText()).toBe('COMPOSURE: ♥♥♥♡');
    eventBus.emit('livesChanged', { lives: 4 });
    expect(composureText()).toBe('COMPOSURE: ♥♥♥♥');
  });

  it('updates filled and empty fortitude pips on fortitudeChanged', () => {
    overlay = new LivesOverlay(eventBus);
    overlay.render();
    eventBus.emit('fortitudeChanged', { value: 1, max: 4 });
    expect(fortitudeText()).toBe('FORTITUDE: ▲△△△');
    eventBus.emit('fortitudeChanged', { value: 0, max: 4 });
    expect(fortitudeText()).toBe('FORTITUDE: △△△△');
  });
});
