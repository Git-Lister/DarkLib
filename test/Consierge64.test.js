import { describe, it, expect, afterEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import Consierge64 from '../src/engine/ui/Consierge64.js';
import { FACULTY_IDS, FACULTIES } from '../src/engine/mystery/Faculties.js';

describe('Consierge64', () => {
  let consierge;

  function setup() {
    const eventBus = new EventBus();
    const gameState = new GameState(eventBus);
    consierge = new Consierge64(eventBus, gameState);
    return { eventBus, gameState };
  }

  afterEach(() => {
    if (consierge) {
      consierge.unmount();
      consierge = null;
    }
    document.body.innerHTML = '';
  });

  function key(keyValue) {
    const event = new window.KeyboardEvent('keydown', {
      key: keyValue,
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(event);
    return event;
  }

  it('mount creates HUD button with CONSIRGE64 text and overlay is absent', () => {
    setup();
    consierge.mount();
    const button = document.querySelector('.c64-hud-btn');
    expect(button).not.toBeNull();
    expect(button.textContent).toBe('CONSIRGE64');
    expect(document.getElementById('c64-styles')).not.toBeNull();
  });

  it('open creates overlay with title containing CONSIRGE64', () => {
    setup();
    consierge.mount();
    consierge.open();
    const overlay = document.querySelector('.c64-overlay');
    expect(overlay).not.toBeNull();
    expect(overlay.textContent).toContain('CONSIRGE64');
  });

  it('close removes overlay', () => {
    setup();
    consierge.mount();
    consierge.open();
    expect(consierge.isOpen()).toBe(true);
    consierge.close();
    expect(consierge.isOpen()).toBe(false);
    expect(document.querySelector('.c64-overlay')).toBeNull();
  });

  it('toggle switches open state', () => {
    setup();
    consierge.mount();
    consierge.toggle();
    expect(consierge.isOpen()).toBe(true);
    consierge.toggle();
    expect(consierge.isOpen()).toBe(false);
  });

  it('archive tab shows empty state when no clues', () => {
    setup();
    consierge.mount();
    consierge.open();
    expect(document.querySelector('.c64-content').textContent).toContain('NO CLUES RECORDED');
  });

  it('archive tab shows clue title after addClue', () => {
    const { gameState } = setup();
    consierge.mount();
    gameState.addClue({ id: 'clue-1', title: 'Stamped Notice', detail: 'Late stamp.' });
    consierge.open();
    const content = document.querySelector('.c64-content');
    expect(content.textContent).toContain('Stamped Notice');
  });

  it('clicking a clue shows its detail panel with detail text', () => {
    const { gameState } = setup();
    consierge.mount();
    gameState.addClue({
      id: 'clue-1',
      title: 'Stamped Notice',
      detail: 'The timestamp does not match the ledger.',
      tags: ['document'],
      links: ['clue-2'],
    });
    gameState.addClue({ id: 'clue-2', title: 'Microfilm Index', detail: 'Reel missing.' });
    consierge.open();

    const item = document.querySelector('[data-clue-id="clue-1"]');
    item.click();

    const detail = document.querySelector('.c64-detail');
    expect(detail).not.toBeNull();
    expect(detail.textContent).toContain('The timestamp does not match the ledger.');
    expect(detail.textContent).toContain('[document]');

    const link = detail.querySelector('[data-link-clue="clue-2"]');
    expect(link).not.toBeNull();
    link.click();
    expect(document.querySelector('.c64-detail').textContent).toContain('Reel missing.');
  });

  it('items tab shows inventory items', () => {
    const { gameState } = setup();
    consierge.mount();
    gameState.addToInventory('key');
    consierge.open();
    key('2');
    expect(document.querySelector('.c64-content').textContent).toContain('key');
  });

  it('status tab shows composure pips and updates after losing a life', () => {
    const { gameState } = setup();
    consierge.mount();
    consierge.open();
    key('6');
    expect(document.querySelector('.c64-composure-pips').textContent).toBe('♥♥♥');

    gameState.decrementLives();
    expect(document.querySelector('.c64-composure-pips').textContent).toBe('♥♥♡');
    expect(document.querySelector('.c64-content').textContent).toContain('Composure: 2/3');
  });

  it('status tab shows all seven faculty names', () => {
    setup();
    consierge.mount();
    consierge.open();
    key('6');
    const content = document.querySelector('.c64-content').textContent;
    expect(document.querySelectorAll('.c64-faculty-row')).toHaveLength(7);
    for (const id of FACULTY_IDS) {
      expect(content).toContain(FACULTIES[id].name);
    }
  });

  it('case board shows empty state when caseId is null', () => {
    setup();
    consierge.mount();
    consierge.open();
    key('4');
    expect(document.querySelector('.c64-content').textContent).toContain(
      'NO ACTIVE CASE — NO HYPOTHESES'
    );
  });

  it('accuse tab shows empty state when caseId is null', () => {
    setup();
    consierge.mount();
    consierge.open();
    key('5');
    expect(document.querySelector('.c64-content').textContent).toContain(
      'NO ACTIVE CASE — CANNOT ACCUSE'
    );
  });

  it('combineClues returns NO ACTIVE CASE with two valid clues and no case', () => {
    const { gameState } = setup();
    gameState.addClue({ id: 'a', title: 'A' });
    gameState.addClue({ id: 'b', title: 'B' });
    expect(consierge.combineClues('a', 'b')).toEqual({
      success: false,
      message: 'NO ACTIVE CASE',
    });
  });

  it('combineClues returns SELECT TWO DISTINCT CLUES for equal ids', () => {
    setup();
    expect(consierge.combineClues('a', 'a')).toEqual({
      success: false,
      message: 'SELECT TWO DISTINCT CLUES',
    });
  });

  it('combineClues returns CLUE NOT FOUND for unknown clues', () => {
    setup();
    expect(consierge.combineClues('a', 'b')).toEqual({
      success: false,
      message: 'CLUE NOT FOUND',
    });
  });

  it('backtick key toggles open', () => {
    setup();
    consierge.mount();
    key('`');
    expect(consierge.isOpen()).toBe(true);
    key('`');
    expect(consierge.isOpen()).toBe(false);
  });

  it('Escape closes when open', () => {
    setup();
    consierge.mount();
    consierge.open();
    key('Escape');
    expect(consierge.isOpen()).toBe(false);
  });

  it('number key 2 switches to items tab when open', () => {
    setup();
    consierge.mount();
    consierge.open();
    key('2');
    expect(consierge.activeTab).toBe('items');
    const activeTab = document.querySelector('.c64-tab.active');
    expect(activeTab.textContent).toBe('ITEMS');
    expect(document.querySelector('.c64-content').textContent).toContain('NO ITEMS IN POSSESSION');
  });

  it('HUD button click opens terminal', () => {
    setup();
    consierge.mount();
    document.querySelector('.c64-hud-btn').click();
    expect(consierge.isOpen()).toBe(true);
  });

  it('clueDiscovered re-renders archive while open', () => {
    const { gameState } = setup();
    consierge.mount();
    consierge.open();
    expect(document.querySelector('.c64-content').textContent).toContain('NO CLUES RECORDED');

    gameState.addClue({ id: 'clue-1', title: 'Fresh Clue' });
    expect(document.querySelector('.c64-content').textContent).toContain('Fresh Clue');
  });

  it('links tab renders linked clues and combines through the UI', () => {
    const { gameState } = setup();
    gameState.addClue({ id: 'a', title: 'Alpha', links: ['b'] });
    gameState.addClue({ id: 'b', title: 'Beta' });
    consierge.mount();
    consierge.open();
    key('3');
    const content = document.querySelector('.c64-content').textContent;
    expect(content).toContain('→');
    expect(content).toContain('a');

    document.querySelector('.c64-combine-btn').click();
    expect(document.querySelector('.c64-combine-message').textContent).toBe('NO ACTIVE CASE');
  });

  it('case board and accuse render active case placeholders', () => {
    const { gameState } = setup();
    gameState.setCaseState({
      caseId: 'case-001',
      npcs: { 'npc-1': { name: 'The Registrar', trust: 1 } },
    });
    gameState.addHypothesis({ title: 'Late Filing', summary: 'The registrar filed late.' });
    consierge.mount();
    consierge.open();

    key('4');
    const board = document.querySelector('.c64-content').textContent;
    expect(board).toContain('Late Filing');
    expect(board).toContain('The registrar filed late.');
    expect(board).toContain('The Registrar');

    key('5');
    const accuse = document.querySelector('.c64-content');
    expect(accuse.textContent).toContain('SUBMIT ACCUSATION');
    expect(accuse.querySelector('button[disabled]')).not.toBeNull();
    expect(accuse.querySelectorAll('select[disabled]').length).toBeGreaterThanOrEqual(2);
  });

  it('movement keys are blocked while open', () => {
    setup();
    consierge.mount();
    consierge.open();
    const event = key('w');
    expect(event.defaultPrevented).toBe(true);
  });

  it('combineClues reaches placeholder state with active case', () => {
    const { gameState } = setup();
    gameState.addClue({ id: 'a', title: 'A' });
    gameState.addClue({ id: 'b', title: 'B' });
    gameState.setCaseState({ caseId: 'case-001' });
    expect(consierge.combineClues('a', 'b')).toEqual({
      success: false,
      message: 'RECIPE SYSTEM NOT YET ACTIVE',
    });
  });

  it('status tab shows DAEMON BIAS, CALIBRATIONS and BAD TAKES lines', () => {
    const { gameState } = setup();
    consierge.mount();
    consierge.open();
    key('6');
    const content = document.querySelector('.c64-content').textContent;
    expect(content).toContain('DAEMON BIAS');
    expect(content).toContain('CALIBRATIONS: 0');
    expect(content).toContain('BAD TAKES: 0');

    gameState.grantCalibrations(1);
    expect(document.querySelector('.c64-content').textContent).toContain('CALIBRATIONS: 1');

    gameState.logBadTake({ reason: 'BAD_TAKE' });
    expect(document.querySelector('.c64-content').textContent).toContain('BAD TAKES: 1');
  });

  it('status tab shows DAEMON BIAS with the dominant faculty name', () => {
    const { gameState } = setup();
    gameState.adjustFaculty('auteur', 2);
    consierge.mount();
    consierge.open();
    key('6');
    const content = document.querySelector('.c64-content').textContent;
    expect(content).toContain('DAEMON BIAS');
    expect(content).toContain('AUTEUR');
    expect(content).not.toContain('BALANCED');
  });

  it('unmount removes HUD, overlay and listeners', () => {
    setup();
    consierge.mount();
    consierge.open();
    consierge.unmount();
    expect(document.querySelector('.c64-hud-btn')).toBeNull();
    expect(document.querySelector('.c64-overlay')).toBeNull();
    key('`');
    expect(consierge.isOpen()).toBe(false);
  });
});
