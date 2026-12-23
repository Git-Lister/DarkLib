import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import MainMenu from '../src/engine/ui/MainMenu.js';

function filledSave(slot, timestamp = 1000, stage = 2) {
  return {
    slot,
    timestamp,
    caseId: 'darklib-state-of-the-art',
    stage,
    composure: 3,
    fortitude: 2,
    seed: 42,
    isEmpty: false,
  };
}

function emptySave(slot) {
  return {
    slot,
    timestamp: null,
    caseId: null,
    stage: null,
    composure: null,
    fortitude: null,
    seed: null,
    isEmpty: true,
  };
}

const EMPTY_SAVES = ['slot1', 'slot2', 'slot3', 'auto'].map(emptySave);

describe('MainMenu', () => {
  let menu;

  beforeEach(() => {
    document.body.innerHTML = '<div id="ui-root"></div>';
  });

  afterEach(() => {
    if (menu) {
      menu.close();
      menu = null;
    }
    document.body.innerHTML = '';
  });

  it('renders NEW GAME, CONTINUE, SAVE SLOTS and CREDITS with a version footer', () => {
    menu = new MainMenu();
    menu.open({ saves: EMPTY_SAVES });

    expect(document.querySelector('.menu-new-game')).not.toBeNull();
    expect(document.querySelector('.menu-continue')).not.toBeNull();
    expect(document.querySelector('.menu-save-slots')).not.toBeNull();
    expect(document.querySelector('.menu-credits')).not.toBeNull();
    expect(document.querySelector('.main-menu-footer').textContent).toContain('v1.0 — DARKLIB');
  });

  it('disables CONTINUE when there are no saves and enables it when there are', () => {
    menu = new MainMenu();
    menu.open({ saves: EMPTY_SAVES });
    expect(document.querySelector('.menu-continue').disabled).toBe(true);

    menu.open({ saves: [filledSave('slot1'), emptySave('slot2'), emptySave('slot3'), emptySave('auto')] });
    expect(document.querySelector('.menu-continue').disabled).toBe(false);
  });

  it('fires onNewGame and onContinue callbacks', () => {
    const onNewGame = vi.fn();
    const onContinue = vi.fn();
    menu = new MainMenu();
    menu.open({
      saves: [filledSave('slot1'), emptySave('slot2'), emptySave('slot3'), emptySave('auto')],
      onNewGame,
      onContinue,
    });

    document.querySelector('.menu-new-game').click();
    expect(onNewGame).toHaveBeenCalledTimes(1);

    document.querySelector('.menu-continue').click();
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it('toggles the save slots panel and shows EMPTY for empty slots', () => {
    menu = new MainMenu();
    menu.open({ saves: EMPTY_SAVES });
    expect(document.querySelector('.save-slots-panel')).toBeNull();

    document.querySelector('.menu-save-slots').click();
    const panel = document.querySelector('.save-slots-panel');
    expect(panel).not.toBeNull();
    expect(panel.querySelectorAll('.save-slot')).toHaveLength(4);
    expect(panel.textContent).toContain('EMPTY');

    document.querySelector('.menu-save-slots').click();
    expect(document.querySelector('.save-slots-panel')).toBeNull();
  });

  it('renders filled slot metadata and fires LOAD / DELETE with the slot id', () => {
    const onLoad = vi.fn();
    const onDelete = vi.fn();
    menu = new MainMenu();
    menu.open({
      saves: [filledSave('slot1', 1700000000000, 3), emptySave('slot2'), emptySave('slot3'), emptySave('auto')],
      onLoad,
      onDelete,
    });

    document.querySelector('.menu-save-slots').click();
    const slot = document.querySelector('.save-slot[data-slot="slot1"]');
    expect(slot.textContent).toContain('SLOT 1');
    expect(slot.textContent).toContain('STAGE 3');
    expect(slot.textContent).toContain('SEED 42');

    slot.querySelector('.save-load').click();
    expect(onLoad).toHaveBeenCalledWith('slot1');

    slot.querySelector('.save-delete').click();
    expect(onDelete).toHaveBeenCalledWith('slot1');
  });

  it('toggles credits text', () => {
    menu = new MainMenu();
    menu.open({ saves: EMPTY_SAVES });
    expect(document.querySelector('.main-menu-credits')).toBeNull();

    document.querySelector('.menu-credits').click();
    expect(document.querySelector('.main-menu-credits').textContent).toContain('DARKLIB');
  });
});
