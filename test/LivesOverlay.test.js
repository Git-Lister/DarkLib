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

  it('renders COMPOSURE with three filled pips at start', () => {
    overlay = new LivesOverlay(eventBus);
    overlay.render();
    const element = document.getElementById('lives-overlay');
    expect(element.textContent).toBe('COMPOSURE: ♥♥♥');
  });

  it('updates filled and empty pips on livesChanged', () => {
    overlay = new LivesOverlay(eventBus);
    overlay.render();
    eventBus.emit('livesChanged', { lives: 2 });
    expect(document.getElementById('lives-overlay').textContent).toBe('COMPOSURE: ♥♥♡');
  });
});
