import { describe, it, expect, vi, afterEach } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import Consierge64 from '../src/engine/ui/Consierge64.js';
import EpisodeRuntime from '../src/engine/episode/EpisodeRuntime.js';
import { FACULTY_IDS, FACULTIES } from '../src/engine/mystery/Faculties.js';
import { SHUFFLABLE_ROLES } from '../src/engine/mystery/Roles.js';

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

  it('status tab shows composure and fortitude lines and updates fortitude', () => {
    const { gameState } = setup();
    consierge.mount();
    consierge.open();
    key('6');
    expect(document.querySelector('.c64-fortitude-line').textContent).toBe(
      'FORTITUDE: ▲▲▲ (3/3)'
    );
    expect(document.querySelector('.c64-content').textContent).toContain(
      'Composure: 3/3'
    );

    gameState.setFortitude(1);
    expect(document.querySelector('.c64-fortitude-line').textContent).toBe(
      'FORTITUDE: ▲△△ (1/3)'
    );

    gameState.setComposureMax(4);
    gameState.setLives(4);
    expect(document.querySelector('.c64-composure-pips').textContent).toBe(
      '♥♥♥♥'
    );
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

  it('tarot tab shows seven arcana cards and a progression header', () => {
    setup();
    consierge.mount();
    consierge.open();
    key('7');

    expect(document.querySelectorAll('.c64-tarot-card')).toHaveLength(7);
    const content = document.querySelector('.c64-content').textContent;
    expect(content).toContain('PROGRESSION');
    expect(content).toContain('THE LEDGER');
    expect(content).toContain('THE MICROFILMER');
    expect(content).toContain('THE SILENCE');
    expect(content).toContain('NO PERK RECORDED');
  });

  it('tarot progression reflects level and perk points after XP', () => {
    const { gameState } = setup();
    consierge.mount();
    gameState.addExperience(60);
    consierge.open();
    key('7');

    const content = document.querySelector('.c64-content').textContent;
    expect(content).toContain('LEVEL 2');
    expect(content).toContain('PERK POINTS: 1');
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

  it('case board and accuse render active case forms', () => {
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
    expect(accuse.querySelector('button[disabled]')).toBeNull();
    expect(accuse.querySelectorAll('.c64-accuse-suspect option').length).toBeGreaterThanOrEqual(1);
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

  describe('with episode runtime', () => {
    let runtime;

    function setupRuntime(seed = 17) {
      const eventBus = new EventBus();
      const gameState = new GameState(eventBus);
      runtime = new EpisodeRuntime(eventBus, gameState);
      runtime.init({ seed });
      consierge = new Consierge64(eventBus, gameState, runtime);
      return { eventBus, gameState };
    }

    afterEach(() => {
      runtime = null;
    });

    it('case board shows case title, stage, suspects and hypotheses', () => {
      const { gameState } = setupRuntime();
      runtime.tryCombine('clue_intro_merger', 'clue_catalogue_gap');
      gameState.addHypothesis({
        title: 'DEDUCTION: Daemon Migration Link',
        summary: 'Residue feeds the catalogue daemon.',
      });
      consierge.mount();
      consierge.open();
      key('4');

      const board = document.querySelector('.c64-content').textContent;
      expect(board).toContain('DARKLIB: STATE OF THE ART');
      expect(board).toContain('STAGE: 0');
      expect(board).toContain('DEDUCTION: Daemon Migration Link');
      expect(board).toContain('Residue feeds the catalogue daemon.');
      for (const role of SHUFFLABLE_ROLES) {
        expect(board).toContain(runtime.getCastName(role));
        expect(board).toContain(role);
      }
    });

    it('accuse form is enabled, lists shuffled suspects and evidence, and submits', () => {
      const { eventBus } = setupRuntime();
      const ended = vi.fn();
      eventBus.on('endingReached', ended);
      for (const clueId of runtime.getTruth().requiredEvidence) {
        runtime.discoverClue(clueId);
      }
      consierge.mount();
      consierge.open();
      key('5');

      const form = document.querySelector('.c64-accuse-form');
      expect(form).not.toBeNull();
      expect(form.querySelector('button[disabled]')).toBeNull();
      const suspectSelect = form.querySelector('.c64-accuse-suspect');
      expect(suspectSelect).not.toBeNull();
      expect(suspectSelect.options).toHaveLength(SHUFFLABLE_ROLES.length);
      for (const role of SHUFFLABLE_ROLES) {
        expect(suspectSelect.textContent).toContain(runtime.getCastName(role));
      }
      expect(form.querySelectorAll('input[name="c64-evidence"]')).toHaveLength(3);

      suspectSelect.value = 'culprit';
      form
        .querySelectorAll('input[name="c64-evidence"]')
        .forEach((checkbox) => {
          checkbox.checked = true;
        });
      form.dispatchEvent(
        new window.Event('submit', { bubbles: true, cancelable: true })
      );

      expect(ended).toHaveBeenCalledWith({ kind: 'good' });
      expect(consierge.isOpen()).toBe(false);
    });

    it('links combine uses runtime.tryCombine and re-renders on success', () => {
      const { gameState } = setupRuntime();
      runtime.discoverClue('clue_intro_merger');
      runtime.discoverClue('clue_catalogue_gap');
      consierge.mount();
      consierge.open();
      key('3');

      const selectA = document.querySelector('[data-select="a"]');
      const selectB = document.querySelector('[data-select="b"]');
      selectA.value = 'clue_intro_merger';
      selectB.value = 'clue_catalogue_gap';
      document.querySelector('.c64-combine-btn').click();

      expect(consierge.combineMessage).toContain('Daemon Migration Link');
      expect(gameState.hasClue('clue_recipe_daemon_link')).toBe(true);
      expect(
        document.querySelector('.c64-content').textContent
      ).toContain('clue_recipe_daemon_link');
    });
  });
});
