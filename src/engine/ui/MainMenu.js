/**
 * MainMenu renders the institutional monospace meta menu: NEW GAME, CONTINUE
 * (latest save), a SAVE SLOTS / LOAD GAME panel (3 manual slots + auto-save),
 * CREDITS and a small version footer. It contains no game or scene logic —
 * every action is delegated through callbacks so the BootFlow in main.js drives
 * the actual transitions.
 */

const MENU_STYLES = `
.main-menu-overlay {
  position: fixed;
  inset: 0;
  background: #0a0f0c;
  color: #9fb6a0;
  z-index: 400;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  font-family: 'Courier New', Courier, monospace;
}
.main-menu-panel {
  width: min(94vw, 640px);
  max-height: 92vh;
  overflow: auto;
  border: 2px solid #2a3a2f;
  background: #0d1410;
  padding: 28px 30px;
  box-sizing: border-box;
}
.main-menu-title {
  color: #c8b04a;
  font-size: 26px;
  letter-spacing: 3px;
  margin: 0 0 4px 0;
}
.main-menu-subtitle {
  color: #4a5a4a;
  font-size: 12px;
  letter-spacing: 2px;
  text-transform: uppercase;
  margin-bottom: 22px;
}
.main-menu-buttons {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 18px;
}
.main-menu-btn {
  background: #141c16;
  border: 1px solid #2a3a2f;
  color: #9fb6a0;
  font-family: 'Courier New', Courier, monospace;
  font-size: 15px;
  letter-spacing: 1px;
  padding: 12px 16px;
  cursor: pointer;
  text-align: left;
}
.main-menu-btn:hover:not(:disabled) {
  background: #1a2a1f;
  color: #c8b04a;
}
.main-menu-btn:disabled {
  color: #3a4a3a;
  cursor: not-allowed;
}
.main-menu-btn.primary {
  color: #c8b04a;
}
.save-slots-panel {
  border: 1px solid #2a3a2f;
  padding: 10px 12px;
  margin-bottom: 18px;
}
.save-slots-title {
  color: #c8b04a;
  font-size: 12px;
  letter-spacing: 2px;
  margin-bottom: 8px;
}
.save-slot {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 6px;
  border-top: 1px solid #1c241e;
  font-size: 12px;
  flex-wrap: wrap;
}
.save-slot:first-of-type {
  border-top: none;
}
.save-slot-label {
  min-width: 64px;
  color: #c8b04a;
  letter-spacing: 1px;
}
.save-slot-meta {
  flex: 1;
  min-width: 180px;
  color: #6a7a6a;
}
.save-slot-btn {
  background: transparent;
  border: 1px solid #2a3a2f;
  color: #9fb6a0;
  font-family: 'Courier New', Courier, monospace;
  font-size: 11px;
  padding: 3px 8px;
  cursor: pointer;
}
.save-slot-btn:hover:not(:disabled) {
  color: #c8b04a;
  border-color: #c8b04a;
}
.save-slot-btn:disabled {
  color: #3a4a3a;
  cursor: not-allowed;
}
.main-menu-footer {
  color: #4a5a4a;
  font-size: 11px;
  letter-spacing: 2px;
  text-align: right;
}
.main-menu-credits {
  color: #6a7a6a;
  font-size: 12px;
  line-height: 1.6;
  margin-top: 12px;
  white-space: pre-wrap;
}
`;

const CREDITS_TEXT =
  'DARKLIB — a state-of-the-art library procedural.\n' +
  'Compliance, catalogue and the occasional daemon.\n\n' +
  'v1.0';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatTimestamp(ts) {
  if (!ts) return '—';
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) return '—';
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

export default class MainMenu {
  constructor(eventBus = null) {
    this.eventBus = eventBus;
    /** @type {HTMLElement|null} */
    this.element = null;
    /** @type {Object|null} */
    this.options = null;
    /** @type {Array<Object>} */
    this.saves = [];
    /** @type {boolean} */
    this.showSlots = false;
    /** @type {boolean} */
    this.showCredits = false;
  }

  /**
   * Opens the menu with the current save list and action callbacks.
   * @param {{
   *   saves?: Array<Object>,
   *   onNewGame?: () => void,
   *   onContinue?: () => void,
   *   onLoad?: (slot: string) => void,
   *   onDelete?: (slot: string) => void,
   *   onCredits?: () => void
   * }} [options]
   * @returns {void}
   */
  open(options = {}) {
    this.close();
    this.options = options;
    this.saves = Array.isArray(options.saves) ? [...options.saves] : [];
    this.showSlots = false;
    this.showCredits = false;

    this._injectStyles();

    const root = document.getElementById('ui-root') || document.body;
    const element = document.createElement('div');
    element.className = 'main-menu-overlay';
    root.appendChild(element);
    this.element = element;

    this._render();
  }

  /**
   * Re-renders with a fresh save list (e.g. after deleting a slot).
   * @param {Array<Object>} [saves]
   * @returns {void}
   */
  refresh(saves = null) {
    if (saves !== null) {
      this.saves = Array.isArray(saves) ? [...saves] : [];
    }
    if (this.element) {
      this._render();
    }
  }

  isOpen() {
    return this.element !== null;
  }

  _injectStyles() {
    if (document.getElementById('main-menu-styles')) return;
    const style = document.createElement('style');
    style.id = 'main-menu-styles';
    style.textContent = MENU_STYLES;
    document.head.appendChild(style);
  }

  close() {
    if (this.element) {
      this.element.remove();
      this.element = null;
    }
  }

  _hasSaves() {
    return this.saves.some((save) => save && save.isEmpty === false);
  }

  _render() {
    if (!this.element) return;
    const hasSaves = this._hasSaves();

    const slotsHtml = this.showSlots ? this._renderSlots() : '';
    const creditsHtml = this.showCredits
      ? `<div class="main-menu-credits">${escapeHtml(CREDITS_TEXT)}</div>`
      : '';

    this.element.innerHTML = `
      <div class="main-menu-panel">
        <div class="main-menu-title">DARKLIB</div>
        <div class="main-menu-subtitle">STATE-OF-THE-ART LIBRARY SYSTEMS</div>
        <div class="main-menu-buttons">
          <button type="button" class="main-menu-btn primary menu-new-game">NEW GAME</button>
          <button type="button" class="main-menu-btn menu-continue" ${hasSaves ? '' : 'disabled'}>CONTINUE</button>
          <button type="button" class="main-menu-btn menu-save-slots">SAVE SLOTS / LOAD GAME</button>
          <button type="button" class="main-menu-btn menu-credits">CREDITS</button>
        </div>
        ${slotsHtml}
        ${creditsHtml}
        <div class="main-menu-footer">v1.0 — DARKLIB</div>
      </div>
    `;

    this._attachListeners();
  }

  _renderSlots() {
    if (this.saves.length === 0) {
      return '<div class="save-slots-panel"><div class="save-slots-title">SAVE SLOTS</div><div class="save-slot"><span class="save-slot-meta">NO SAVES RECORDED</span></div></div>';
    }
    const rows = this.saves
      .map((save) => {
        const label = save.slot === 'auto' ? 'AUTO' : `SLOT ${save.slot.replace('slot', '')}`;
        if (save.isEmpty) {
          return `
            <div class="save-slot" data-slot="${escapeHtml(save.slot)}">
              <span class="save-slot-label">${escapeHtml(label)}</span>
              <span class="save-slot-meta">EMPTY</span>
              <button type="button" class="save-slot-btn save-load" data-slot="${escapeHtml(save.slot)}" disabled>LOAD</button>
              <button type="button" class="save-slot-btn save-delete" data-slot="${escapeHtml(save.slot)}" disabled>DELETE</button>
            </div>`;
        }
        const meta = [
          formatTimestamp(save.timestamp),
          `CASE ${save.caseId || '—'}`,
          `STAGE ${save.stage ?? '—'}`,
          `COMPOSURE ${save.composure ?? '—'}`,
          `FORTITUDE ${save.fortitude ?? '—'}`,
          save.seed === null || save.seed === undefined ? '' : `SEED ${save.seed}`,
        ]
          .filter(Boolean)
          .join(' · ');
        return `
          <div class="save-slot" data-slot="${escapeHtml(save.slot)}">
            <span class="save-slot-label">${escapeHtml(label)}</span>
            <span class="save-slot-meta">${escapeHtml(meta)}</span>
            <button type="button" class="save-slot-btn save-load" data-slot="${escapeHtml(save.slot)}">LOAD</button>
            <button type="button" class="save-slot-btn save-delete" data-slot="${escapeHtml(save.slot)}">DELETE</button>
          </div>`;
      })
      .join('');
    return `<div class="save-slots-panel"><div class="save-slots-title">SAVE SLOTS</div>${rows}</div>`;
  }

  _attachListeners() {
    if (!this.element) return;

    const newGame = this.element.querySelector('.menu-new-game');
    if (newGame) {
      newGame.addEventListener('click', () => {
        if (this.options && typeof this.options.onNewGame === 'function') {
          this.options.onNewGame();
        }
      });
    }

    const continueBtn = this.element.querySelector('.menu-continue');
    if (continueBtn) {
      continueBtn.addEventListener('click', () => {
        if (this.options && typeof this.options.onContinue === 'function') {
          this.options.onContinue();
        }
      });
    }

    const slotsBtn = this.element.querySelector('.menu-save-slots');
    if (slotsBtn) {
      slotsBtn.addEventListener('click', () => {
        this.showSlots = !this.showSlots;
        this._render();
      });
    }

    const creditsBtn = this.element.querySelector('.menu-credits');
    if (creditsBtn) {
      creditsBtn.addEventListener('click', () => {
        this.showCredits = !this.showCredits;
        this._render();
      });
    }

    this.element.querySelectorAll('.save-load').forEach((button) => {
      button.addEventListener('click', () => {
        const slot = button.dataset.slot;
        if (this.options && typeof this.options.onLoad === 'function') {
          this.options.onLoad(slot);
        }
      });
    });

    this.element.querySelectorAll('.save-delete').forEach((button) => {
      button.addEventListener('click', () => {
        const slot = button.dataset.slot;
        if (this.options && typeof this.options.onDelete === 'function') {
          this.options.onDelete(slot);
        }
      });
    });
  }
}
