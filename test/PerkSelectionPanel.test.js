import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import PerkSelectionPanel from '../src/engine/ui/PerkSelectionPanel.js';

function setup(perkPoints = 1) {
  const eventBus = new EventBus();
  const gameState = new GameState(eventBus);
  if (perkPoints > 0) {
    // Reach level 2 for 1 perk point, then top up extra points directly.
    gameState.addExperience(60);
    gameState.perkPoints = perkPoints;
  }
  return { eventBus, gameState };
}

describe('PerkSelectionPanel', () => {
  let panel;

  beforeEach(() => {
    document.body.innerHTML = '<div id="ui-root"></div>';
  });

  afterEach(() => {
    if (panel) {
      panel.close(false);
      panel = null;
    }
    document.body.innerHTML = '';
  });

  it('lists unowned perks with boon/detractor and selects one', () => {
    const { gameState } = setup(1);
    const onSelect = vi.fn();
    panel = new PerkSelectionPanel();
    panel.open({ gameState, onSelect });

    expect(document.querySelector('.perk-overlay')).not.toBeNull();
    expect(document.querySelectorAll('.perk-item')).toHaveLength(7);
    expect(document.querySelector('.perk-overlay').textContent).toContain('BOON:');
    expect(document.querySelector('.perk-overlay').textContent).toContain('DETRACTOR:');

    document.querySelector('.perk-select[data-perk-id="statute_procedural"]').click();

    expect(gameState.getPerks()).toEqual(['statute_procedural']);
    expect(gameState.getPerkPoints()).toBe(0);
    expect(onSelect).toHaveBeenCalledWith('statute_procedural');
    expect(document.querySelector('.perk-overlay')).toBeNull();
  });

  it('shows NO PERK POINTS AVAILABLE when the player has none', () => {
    const { gameState } = setup(0);
    panel = new PerkSelectionPanel();
    panel.open({ gameState });

    expect(document.querySelector('.perk-overlay').textContent).toContain(
      'NO PERK POINTS AVAILABLE'
    );
    expect(document.querySelectorAll('.perk-item')).toHaveLength(0);
  });

  it('closes on ESC and blocks movement keys', () => {
    const { gameState } = setup(1);
    panel = new PerkSelectionPanel();
    panel.open({ gameState });

    const movement = new window.KeyboardEvent('keydown', {
      key: 'w',
      code: 'KeyW',
      cancelable: true,
    });
    window.dispatchEvent(movement);
    expect(movement.defaultPrevented).toBe(true);
    expect(document.querySelector('.perk-overlay')).not.toBeNull();

    const esc = new window.KeyboardEvent('keydown', {
      key: 'Escape',
      cancelable: true,
    });
    window.dispatchEvent(esc);
    expect(document.querySelector('.perk-overlay')).toBeNull();
    expect(panel.isOpen()).toBe(false);
  });

  it('CLOSE button removes the overlay', () => {
    const { gameState } = setup(1);
    panel = new PerkSelectionPanel();
    panel.open({ gameState });

    document.querySelector('.perk-close-action').click();
    expect(document.querySelector('.perk-overlay')).toBeNull();
  });
});
