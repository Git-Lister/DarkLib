/**
 * Consierge64 is the deterministic Archive terminal overlay: clues, items,
 * links, case board, accusation placeholder and status readout. It renders
 * an institutional green-screen UI on document.body without network or LLM
 * dependencies.
 */
import { FACULTY_IDS, FACULTIES } from '../mystery/Faculties.js';
import { getDaemonBias, biasLine } from '../mystery/DaemonBias.js';
import { ROLES, SHUFFLABLE_ROLES } from '../mystery/Roles.js';
import { TAROT_META, PERKS } from '../progression/Perks.js';
import { xpToNext } from '../progression/Experience.js';

const TABS = [
  { id: 'archive', label: 'ARCHIVE' },
  { id: 'items', label: 'ITEMS' },
  { id: 'links', label: 'LINKS' },
  { id: 'caseBoard', label: 'CASE BOARD' },
  { id: 'accuse', label: 'ACCUSE' },
  { id: 'status', label: 'STATUS' },
  { id: 'tarot', label: 'TAROT' },
];

const TAB_IDS = TABS.map((tab) => tab.id);

const STATE_EVENTS = [
  'clueDiscovered',
  'clueLinked',
  'hypothesisChanged',
  'facultyChanged',
  'livesChanged',
  'composureMaxChanged',
  'fortitudeChanged',
  'characterCreated',
  'inventoryChanged',
  'caseStageChanged',
  'calibrationGranted',
  'calibrationSpent',
  'badTakeLogged',
  'nodeArrived',
  'experienceChanged',
  'levelUp',
  'perkSelected',
];

const MOVEMENT_KEYS = new Set([
  'w',
  'a',
  's',
  'd',
  'W',
  'A',
  'S',
  'D',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

const C64_STYLES = `
.c64-overlay {
  position: fixed;
  inset: 0;
  background: rgba(5, 10, 7, 0.92);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  font-family: 'Courier New', monospace;
  color: #7a9a5a;
}
.c64-window {
  width: min(96vw, 1100px);
  height: min(94vh, 800px);
  border: 2px solid #2a3a2f;
  background: #0a1410;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-sizing: border-box;
  font-family: 'Courier New', monospace;
  color: #7a9a5a;
}
.c64-header {
  padding: 12px 16px;
  border-bottom: 1px solid #2a3a2f;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.c64-title {
  color: #7a9a5a;
  font-size: 16px;
  letter-spacing: 1px;
}
.c64-header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}
.c64-status {
  color: #4a5a3f;
  font-size: 12px;
}
.c64-close {
  background: transparent;
  border: 1px solid #2a3a2f;
  color: #c8b04a;
  font-family: 'Courier New', monospace;
  cursor: pointer;
  padding: 2px 8px;
}
.c64-tabs {
  display: flex;
  flex-direction: row;
  border-bottom: 1px solid #2a3a2f;
}
.c64-tab {
  background: transparent;
  border: none;
  border-right: 1px solid #2a3a2f;
  color: #4a5a3f;
  font-family: 'Courier New', monospace;
  font-size: 12px;
  padding: 10px 14px;
  cursor: pointer;
}
.c64-tab.active {
  background: #1a2a1f;
  color: #c8b04a;
}
.c64-content {
  flex: 1;
  overflow: auto;
  padding: 16px;
}
.c64-footer {
  padding: 8px 16px;
  border-top: 1px solid #2a3a2f;
  color: #4a5a3f;
  font-size: 12px;
}
.c64-hud-btn {
  position: fixed;
  top: 12px;
  left: 12px;
  z-index: 1001;
  background: rgba(10, 20, 16, 0.85);
  border: 1px solid #2a3a2f;
  color: #7a9a5a;
  font-family: 'Courier New', monospace;
  font-size: 12px;
  padding: 6px 10px;
  cursor: pointer;
}
.c64-hud-btn:hover {
  background: #1a2a1f;
  color: #c8b04a;
}
.c64-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.c64-list-item {
  padding: 8px 12px;
  border: 1px solid #2a3a2f;
  cursor: pointer;
  background: transparent;
  color: inherit;
  font-family: 'Courier New', monospace;
  text-align: left;
  font-size: 13px;
}
.c64-list-item:hover {
  background: #1a2a1f;
}
.c64-list-item.selected {
  background: #2a3a2f;
  color: #c8b04a;
}
.c64-tag {
  display: inline-block;
  font-size: 11px;
  color: #4a5a3f;
  margin-left: 6px;
}
.c64-detail {
  border: 1px solid #2a3a2f;
  padding: 12px;
  margin-top: 12px;
}
.c64-empty {
  text-align: center;
  font-style: italic;
  color: #4a5a3f;
  padding: 24px 12px;
}
.c64-section {
  margin-bottom: 16px;
}
.c64-section-title {
  color: #c8b04a;
  font-size: 12px;
  margin-bottom: 8px;
  letter-spacing: 1px;
}
.c64-link {
  background: transparent;
  border: none;
  color: #c8b04a;
  font-family: 'Courier New', monospace;
  cursor: pointer;
  padding: 0 2px;
  text-decoration: underline;
  font-size: 13px;
}
.c64-combine-row {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}
.c64-combine-row select,
.c64-accuse-form select {
  background: #0a1410;
  color: #7a9a5a;
  border: 1px solid #2a3a2f;
  font-family: 'Courier New', monospace;
  padding: 4px;
}
.c64-btn {
  background: #1a2a1f;
  color: #c8b04a;
  border: 1px solid #2a3a2f;
  font-family: 'Courier New', monospace;
  padding: 6px 10px;
  cursor: pointer;
}
.c64-btn:disabled {
  color: #4a5a3f;
  cursor: not-allowed;
}
.c64-combine-message {
  margin-top: 8px;
  color: #c8b04a;
  font-size: 12px;
}
.c64-status-block {
  margin-bottom: 16px;
  line-height: 1.6;
}
.c64-faculty-row {
  display: flex;
  gap: 12px;
  align-items: center;
  line-height: 1.7;
}
.c64-faculty-name {
  min-width: 160px;
}
.c64-pips {
  color: #c8b04a;
  letter-spacing: 2px;
}
.c64-accuse-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-width: 520px;
}
.c64-accuse-form label {
  display: flex;
  gap: 8px;
  align-items: center;
}
`;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clueLabel(clue) {
  return clue.title || clue.id || 'UNTITLED CLUE';
}

export class Consierge64 {
  /**
   * @param {import('../events/EventBus.js').default} eventBus
   * @param {import('../state/GameState.js').default} gameState
   */
  constructor(eventBus, gameState, runtime = null) {
    this.eventBus = eventBus;
    this.gameState = gameState;
    this.runtime = runtime;
    this.activeTab = 'archive';
    this.selectedClueId = null;
    this.combineMessage = '';
    this.accuseMessage = '';
    this.overlay = null;
    this.hudButton = null;
    this.mounted = false;
    this.onSpendPerk = null;
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onStateChanged = this._onStateChanged.bind(this);
    this._onHudClick = this._onHudClick.bind(this);
  }

  mount() {
    if (this.mounted) return;
    this._injectStyles();

    const hudButton = document.createElement('button');
    hudButton.type = 'button';
    hudButton.className = 'c64-hud-btn';
    hudButton.textContent = 'CONSIRGE64';
    hudButton.addEventListener('click', this._onHudClick);
    document.body.appendChild(hudButton);
    this.hudButton = hudButton;

    document.addEventListener('keydown', this._onKeyDown, true);
    for (const eventName of STATE_EVENTS) {
      this.eventBus.on(eventName, this._onStateChanged);
    }
    this.mounted = true;
  }

  unmount() {
    if (!this.mounted) {
      this.close();
      if (this.hudButton) {
        this.hudButton.remove();
        this.hudButton = null;
      }
      return;
    }
    document.removeEventListener('keydown', this._onKeyDown, true);
    for (const eventName of STATE_EVENTS) {
      this.eventBus.off(eventName, this._onStateChanged);
    }
    if (this.hudButton) {
      this.hudButton.removeEventListener('click', this._onHudClick);
      this.hudButton.remove();
      this.hudButton = null;
    }
    this.close();
    this.mounted = false;
  }

  setRuntime(runtime) {
    this.runtime = runtime;
    if (this.isOpen()) {
      this._render();
    }
  }

  open() {
    if (this.isOpen()) return;
    const overlay = document.createElement('div');
    overlay.className = 'c64-overlay';
    document.body.appendChild(overlay);
    this.overlay = overlay;
    this._render();
  }

  close() {
    if (this.overlay) {
      this.overlay.remove();
      this.overlay = null;
    }
  }

  toggle() {
    if (this.isOpen()) {
      this.close();
    } else {
      this.open();
    }
  }

  isOpen() {
    return this.overlay !== null;
  }

  combineClues(clueIdA, clueIdB) {
    if (!clueIdA || !clueIdB || clueIdA === clueIdB) {
      return { success: false, message: 'SELECT TWO DISTINCT CLUES' };
    }
    if (!this.gameState.hasClue(clueIdA) || !this.gameState.hasClue(clueIdB)) {
      return { success: false, message: 'CLUE NOT FOUND' };
    }
    if (!this.gameState.getCaseState().caseId) {
      return { success: false, message: 'NO ACTIVE CASE' };
    }
    if (this.runtime && typeof this.runtime.tryCombine === 'function') {
      return this.runtime.tryCombine(clueIdA, clueIdB);
    }
    return { success: false, message: 'RECIPE SYSTEM NOT YET ACTIVE' };
  }

  _injectStyles() {
    if (document.getElementById('c64-styles')) return;
    const style = document.createElement('style');
    style.id = 'c64-styles';
    style.textContent = C64_STYLES;
    document.head.appendChild(style);
  }

  _onHudClick() {
    this.toggle();
  }

  _onStateChanged() {
    if (this.isOpen()) {
      this._render();
    }
  }

  _objectiveHint() {
    if (!this.runtime || typeof this.runtime.getStage !== 'function') {
      return '';
    }
    if (this.runtime.getStage() !== 1) return '';
    if (this.gameState.getCurrentNodeId() === 'stacks') return '';
    if (!this.gameState.hasClue('clue_library_card')) return '';
    return 'OBJECTIVE: PROCEED TO MAIN STACKS';
  }

  _onKeyDown(e) {
    const key = e.key;
    const toggleKey = key === '`' || key === '~';

    if (!this.isOpen()) {
      if (toggleKey) {
        e.preventDefault();
        this.open();
      }
      return;
    }

    if (key === 'Escape') {
      e.preventDefault();
      this.close();
      return;
    }
    if (toggleKey) {
      e.preventDefault();
      this.close();
      return;
    }
    if (key >= '1' && key <= '7') {
      e.preventDefault();
      this.activeTab = TAB_IDS[Number(key) - 1];
      this._render();
      return;
    }
    if (MOVEMENT_KEYS.has(key)) {
      e.stopPropagation();
      e.preventDefault();
    }
  }

  _render() {
    if (!this.overlay) return;
    const caseState = this.gameState.getCaseState();
    const caseLabel = caseState.caseId === null || caseState.caseId === undefined
      ? 'null'
      : caseState.caseId;

    const tabsHtml = TABS.map((tab) => {
      const activeClass = tab.id === this.activeTab ? ' active' : '';
      return `<button type="button" class="c64-tab${activeClass}" data-tab="${tab.id}">${tab.label}</button>`;
    }).join('');

    const objectiveHint = this._objectiveHint();
    const footerText = objectiveHint
      ? `[~] toggle  [ESC] close  [1-7] tabs  ·  ${objectiveHint}`
      : '[~] toggle  [ESC] close  [1-7] tabs';

    this.overlay.innerHTML = `
      <div class="c64-window">
        <div class="c64-header">
          <div class="c64-title">DARKLIB :: CONSIRGE64 v1.0</div>
          <div class="c64-header-right">
            <span class="c64-status">SYSTEM READY · CASE: ${escapeHtml(caseLabel)}</span>
            <button type="button" class="c64-close">X</button>
          </div>
        </div>
        <div class="c64-tabs">${tabsHtml}</div>
        <div class="c64-content">${this._renderTabContent()}</div>
        <div class="c64-footer">${escapeHtml(footerText)}</div>
      </div>
    `;

    this._attachOverlayListeners();
  }

  _renderTabContent() {
    switch (this.activeTab) {
      case 'archive':
        return this._renderArchive();
      case 'items':
        return this._renderItems();
      case 'links':
        return this._renderLinks();
      case 'caseBoard':
        return this._renderCaseBoard();
      case 'accuse':
        return this._renderAccuse();
      case 'status':
        return this._renderStatus();
      case 'tarot':
        return this._renderTarot();
      default:
        return '';
    }
  }

  _renderTags(clue) {
    const tags = [];
    if (Array.isArray(clue.tags)) {
      for (const tag of clue.tags) {
        tags.push(`<span class="c64-tag">[${escapeHtml(tag)}]</span>`);
      }
    }
    if (clue.isHyperclue) {
      tags.push('<span class="c64-tag">[HYPERCLUE]</span>');
    }
    return tags.join('');
  }

  _renderArchive() {
    const clues = this.gameState.getClues();
    if (clues.length === 0) {
      return '<div class="c64-empty">NO CLUES RECORDED</div>';
    }

    const byId = new Map(clues.map((clue) => [clue.id, clue]));
    const selectedClue = this.selectedClueId ? byId.get(this.selectedClueId) : null;

    const listHtml = clues
      .map((clue) => {
        const selectedClass = clue.id === this.selectedClueId ? ' selected' : '';
        return `
          <div class="c64-list-item${selectedClass}" data-clue-id="${escapeHtml(clue.id)}">
            <span class="c64-clue-title">${escapeHtml(clueLabel(clue))}</span>
            ${this._renderTags(clue)}
          </div>
        `;
      })
      .join('');

    let detailHtml = '';
    if (selectedClue) {
      const links = Array.isArray(selectedClue.links) ? selectedClue.links : [];
      const linksHtml = links
        .map((linkId) => {
          const target = byId.get(linkId);
          const label = target ? clueLabel(target) : linkId;
          return `<button type="button" class="c64-link" data-link-clue="${escapeHtml(linkId)}">${escapeHtml(label)}</button>`;
        })
        .join(', ');

      detailHtml = `
        <div class="c64-detail">
          <div class="c64-detail-title">${escapeHtml(clueLabel(selectedClue))} ${this._renderTags(selectedClue)}</div>
          <p class="c64-detail-text">${escapeHtml(selectedClue.detail || selectedClue.summary || 'NO DETAIL RECORDED')}</p>
          ${
            links.length > 0
              ? `<div class="c64-detail-links"><span class="c64-tag">[LINKS]</span> ${linksHtml}</div>`
              : ''
          }
        </div>
      `;
    }

    return `<div class="c64-list">${listHtml}</div>${detailHtml}`;
  }

  _renderItems() {
    const inventory = this.gameState.getInventory();
    if (inventory.length === 0) {
      return '<div class="c64-empty">NO ITEMS IN POSSESSION</div>';
    }

    const counts = new Map();
    for (const item of inventory) {
      counts.set(item, (counts.get(item) || 0) + 1);
    }
    const itemsHtml = Array.from(counts.entries())
      .map(([item, count]) => {
        const countLabel = count > 1 ? ` ×${count}` : '';
        return `<div class="c64-list-item">${escapeHtml(item)}${countLabel}</div>`;
      })
      .join('');

    return `<div class="c64-list">${itemsHtml}</div>`;
  }

  _renderLinks() {
    const clues = this.gameState.getClues();
    if (clues.length === 0) {
      return '<div class="c64-empty">NO CLUES RECORDED</div>';
    }

    const linkedHtml = clues
      .filter((clue) => Array.isArray(clue.links) && clue.links.length > 0)
      .map((clue) => {
        const targets = clue.links
          .map((linkId) => {
            const target = clues.find((entry) => entry.id === linkId);
            const label = target ? clueLabel(target) : linkId;
            return `${escapeHtml(linkId)}${target ? ` (${escapeHtml(label)})` : ''}`;
          })
          .join(', ');
        return `<div class="c64-list-item">${escapeHtml(clue.id)} → ${targets}</div>`;
      })
      .join('');

    const makeOptions = (selectedId) =>
      clues
        .map((clue) => {
          const selected = clue.id === selectedId ? ' selected' : '';
          return `<option value="${escapeHtml(clue.id)}"${selected}>${escapeHtml(clue.id)} — ${escapeHtml(clueLabel(clue))}</option>`;
        })
        .join('');
    const selectedB = clues.length > 1 ? clues[1].id : clues[0].id;

    return `
      <div class="c64-section">
        <div class="c64-section-title">LINKED CLUES</div>
        ${
          linkedHtml
            ? `<div class="c64-list">${linkedHtml}</div>`
            : '<div class="c64-empty">NO LINKED CLUES</div>'
        }
      </div>
      <div class="c64-section">
        <div class="c64-section-title">COMBINE</div>
        <div class="c64-combine-row">
          <select class="c64-combine-select" data-select="a">${makeOptions(clues[0].id)}</select>
          <select class="c64-combine-select" data-select="b">${makeOptions(selectedB)}</select>
          <button type="button" class="c64-btn c64-combine-btn">COMBINE</button>
        </div>
        <div class="c64-combine-message">${escapeHtml(this.combineMessage)}</div>
      </div>
    `;
  }

  _caseTitle() {
    if (this.runtime && typeof this.runtime.getInstance === 'function') {
      const instance = this.runtime.getInstance();
      if (instance && instance.def && instance.def.title) {
        return instance.def.title;
      }
      if (instance && instance.episodeId) {
        return instance.episodeId;
      }
    }
    return this.gameState.getCaseState().caseId;
  }

  _renderCaseBoard() {
    const caseState = this.gameState.getCaseState();
    if (caseState.caseId === null || caseState.caseId === undefined) {
      return '<div class="c64-empty">NO ACTIVE CASE — NO HYPOTHESES</div>';
    }

    const hypotheses = this.gameState.getHypotheses();
    const hypothesesHtml =
      hypotheses.length > 0
        ? `<div class="c64-list">${hypotheses
            .map((hypothesis) => {
              const title = hypothesis.title || hypothesis.id || 'UNTITLED HYPOTHESIS';
              const summary = hypothesis.summary || hypothesis.text || '';
              return `<div class="c64-list-item"><div class="c64-hypothesis-title">${escapeHtml(title)}</div><div class="c64-tag">${escapeHtml(summary)}</div></div>`;
            })
            .join('')}</div>`
        : '<div class="c64-empty">NO HYPOTHESES RECORDED</div>';

    let suspectsHtml;
    if (this.runtime && typeof this.runtime.getRoleCast === 'function') {
      const rows = SHUFFLABLE_ROLES.map((role) => {
        const castId = this.runtime.getRoleCast(role);
        const castName =
          (typeof this.runtime.getCastName === 'function' &&
            this.runtime.getCastName(role)) ||
          castId ||
          role;
        const roleLabel = ROLES[role] ? ROLES[role].label : role;
        return `<div class="c64-list-item">${escapeHtml(castName)} <span class="c64-tag">[${escapeHtml(role)}]</span><span class="c64-tag">${escapeHtml(roleLabel)}</span></div>`;
      });
      suspectsHtml = `<div class="c64-list">${rows.join('')}</div>`;
    } else {
      const npcs = caseState.npcs || {};
      const npcEntries = Array.isArray(npcs)
        ? npcs.map((npc, index) => [npc.id || String(index), npc])
        : Object.entries(npcs);
      suspectsHtml =
        npcEntries.length > 0
          ? `<div class="c64-list">${npcEntries
              .map(([id, npc]) => {
                const name = npc && npc.name ? npc.name : id;
                return `<div class="c64-list-item">${escapeHtml(name)} <span class="c64-tag">[${escapeHtml(id)}]</span></div>`;
              })
              .join('')}</div>`
          : '<div class="c64-empty">NO SUSPECTS RECORDED</div>';
    }

    return `
      <div class="c64-section">
        <div class="c64-section-title">CASE</div>
        <div class="c64-case-title">${escapeHtml(this._caseTitle())}</div>
        <div class="c64-case-stage">STAGE: ${escapeHtml(caseState.stage ?? 0)}</div>
      </div>
      <div class="c64-section">
        <div class="c64-section-title">HYPOTHESES</div>
        ${hypothesesHtml}
      </div>
      <div class="c64-section">
        <div class="c64-section-title">SUSPECTS</div>
        ${suspectsHtml}
      </div>
    `;
  }

  _renderAccuse() {
    const caseState = this.gameState.getCaseState();
    if (caseState.caseId === null || caseState.caseId === undefined) {
      return '<div class="c64-empty">NO ACTIVE CASE — CANNOT ACCUSE</div>';
    }

    let suspectOptions;
    if (this.runtime && typeof this.runtime.getRoleCast === 'function') {
      suspectOptions = SHUFFLABLE_ROLES.map((role) => {
        const castId = this.runtime.getRoleCast(role);
        const castName =
          (typeof this.runtime.getCastName === 'function' &&
            this.runtime.getCastName(role)) ||
          castId ||
          role;
        const roleLabel = ROLES[role] ? ROLES[role].label : role;
        return `<option value="${escapeHtml(role)}">${escapeHtml(castName)} — ${escapeHtml(roleLabel)}</option>`;
      }).join('');
    } else {
      const npcs = caseState.npcs || {};
      const npcEntries = Array.isArray(npcs)
        ? npcs.map((npc, index) => [npc.id || String(index), npc])
        : Object.entries(npcs);
      suspectOptions = npcEntries
        .map(([id, npc]) => {
          const name = npc && npc.name ? npc.name : id;
          return `<option value="${escapeHtml(id)}">${escapeHtml(name)}</option>`;
        })
        .join('');
    }
    const clues = this.gameState.getClues();
    const evidenceHtml = clues
      .map(
        (clue) =>
          `<label><input type="checkbox" name="c64-evidence" value="${escapeHtml(clue.id)}"> ${escapeHtml(clueLabel(clue))}</label>`
      )
      .join('');

    return `
      <form class="c64-accuse-form">
        <label>SUSPECT <select class="c64-accuse-suspect" name="suspect">${suspectOptions || '<option value="">NO SUSPECTS</option>'}</select></label>
        <div class="c64-section-title">EVIDENCE</div>
        ${evidenceHtml || '<div class="c64-empty">NO EVIDENCE RECORDED</div>'}
        <button type="submit" class="c64-btn c64-accuse-submit">SUBMIT ACCUSATION</button>
        <div class="c64-combine-message c64-accuse-message">${escapeHtml(this.accuseMessage)}</div>
      </form>
    `;
  }

  _renderStatus() {
    const composureMax =
      typeof this.gameState.getComposureMax === 'function'
        ? this.gameState.getComposureMax()
        : 3;
    const lives = Math.min(this.gameState.getLives(), composureMax);
    const filled = Math.max(0, Math.min(composureMax, lives));
    const composurePips =
      '♥'.repeat(filled) + '♡'.repeat(composureMax - filled);
    const fortitudeMax =
      typeof this.gameState.getFortitudeMax === 'function'
        ? this.gameState.getFortitudeMax()
        : 3;
    const fortitude =
      typeof this.gameState.getFortitude === 'function'
        ? this.gameState.getFortitude()
        : 3;
    const fortitudeFilled = Math.max(0, Math.min(fortitudeMax, fortitude));
    const fortitudePips =
      '▲'.repeat(fortitudeFilled) +
      '△'.repeat(fortitudeMax - fortitudeFilled);
    const terminal = this.gameState.getTerminalState();
    const faculties = this.gameState.getFaculties();
    const daemonBias = getDaemonBias(this.gameState);
    const calibrations = this.gameState.getCalibrations();
    const badTakes = this.gameState.getBadTakes();

    const facultyRows = FACULTY_IDS.map((id) => {
      const value = Math.max(0, Math.min(3, faculties[id] ?? 0));
      const pips = '█'.repeat(value) + '░'.repeat(3 - value);
      const faculty = FACULTIES[id];
      const name = faculty ? faculty.name : id;
      return `
        <div class="c64-faculty-row" data-faculty-id="${escapeHtml(id)}">
          <span class="c64-faculty-name">${escapeHtml(name)}</span>
          <span class="c64-pips">${pips}</span>
          <span class="c64-faculty-value">${value}</span>
        </div>
      `;
    }).join('');

    return `
      <div class="c64-status-block">
        <div class="c64-section-title">COMPOSURE</div>
        <div class="c64-composure-pips">${composurePips}</div>
        <div>Composure: ${lives}/${composureMax}</div>
        <div class="c64-fortitude-line">FORTITUDE: ${fortitudePips} (${fortitudeFilled}/${fortitudeMax})</div>
      </div>
      <div class="c64-status-block">
        <div class="c64-section-title">CONSIRGE64 MODE</div>
        <div>${escapeHtml(terminal.mode)}</div>
      </div>
      <div class="c64-status-block">
        <div class="c64-section-title">FACULTIES</div>
        ${facultyRows}
      </div>
      <div class="c64-status-block">
        <div class="c64-section-title">DAEMON BIAS</div>
        <div class="c64-bias-line">${escapeHtml(biasLine(daemonBias))}</div>
      </div>
      <div class="c64-status-block">
        <div>CALIBRATIONS: ${calibrations}</div>
        <div>BAD TAKES: ${badTakes.length}</div>
      </div>
      <div class="c64-status-block">
        <div>LEVEL: ${this.gameState.getLevel ? this.gameState.getLevel() : 1}</div>
        <div>XP: ${this.gameState.getExperience ? this.gameState.getExperience() : 0}</div>
        <div>PERK POINTS: ${this.gameState.getPerkPoints ? this.gameState.getPerkPoints() : 0}</div>
      </div>
    `;
  }

  _renderTarot() {
    const level = this.gameState.getLevel ? this.gameState.getLevel() : 1;
    const xp = this.gameState.getExperience ? this.gameState.getExperience() : 0;
    const perkPoints = this.gameState.getPerkPoints
      ? this.gameState.getPerkPoints()
      : 0;
    const calibrations = this.gameState.getCalibrations
      ? this.gameState.getCalibrations()
      : 0;
    const remaining = xpToNext(xp, level);
    const nextTotal = remaining === 0 ? 'MAX' : xp + remaining;
    const bias = getDaemonBias(this.gameState);
    const owned = new Set(this.gameState.getPerks ? this.gameState.getPerks() : []);

    const cards = FACULTY_IDS.map((id) => {
      const meta = TAROT_META[id] || {};
      const faculty = FACULTIES[id] || { name: id };
      const base = this.gameState.getFaculty(id) ?? 0;
      const effective = this.gameState.getEffectiveFaculty
        ? this.gameState.getEffectiveFaculty(id)
        : base;
      const modifier = this.gameState.getFacultyModifiers
        ? this.gameState.getFacultyModifiers(id)
        : 0;
      const pips = '█'.repeat(Math.max(0, Math.min(4, effective))) +
        '░'.repeat(Math.max(0, 4 - Math.max(0, Math.min(4, effective))));
      const modifierLabel = modifier !== 0 ? ` (${base}${modifier > 0 ? '+' : ''}${modifier})` : ` (${base})`;
      const biasTags = [];
      if (bias.dominant.includes(id)) biasTags.push('DOMINANT');
      if (bias.weak.includes(id)) biasTags.push('WEAK');
      const biasLabel = biasTags.length > 0 ? `<span class="c64-tag">[${biasTags.join('/')}]</span>` : '';
      const perk = PERKS.find((entry) => entry.facultyId === id && owned.has(entry.id));
      const perkLine = perk
        ? `${escapeHtml(perk.name)} — ${escapeHtml(perk.boonText)} / ${escapeHtml(perk.detractorText)}`
        : 'NO PERK RECORDED';

      return `
        <div class="c64-status-block c64-tarot-card" data-faculty-id="${escapeHtml(id)}">
          <div class="c64-tarot-head">${escapeHtml(meta.numeral || '')} — ${escapeHtml(meta.arcana || id.toUpperCase())}</div>
          <div class="c64-tarot-name">${escapeHtml(faculty.name)} <span class="c64-tag">[${escapeHtml(meta.gang || '')}]</span></div>
          <div class="c64-tarot-turf">${escapeHtml(meta.turf || '')}</div>
          <div class="c64-pips">${pips}${modifierLabel}</div>
          <div class="c64-tarot-perk">${perkLine} ${biasLabel}</div>
        </div>`;
    }).join('');

    return `
      <div class="c64-status-block">
        <div class="c64-section-title">PROGRESSION</div>
        <div>LEVEL ${level} — XP ${xp}/${nextTotal} — PERK POINTS: ${perkPoints} — CALIBRATIONS: ${calibrations}</div>
        <button type="button" class="c64-btn tarot-spend" ${perkPoints > 0 ? '' : 'disabled'}>SPEND PERK POINT (${perkPoints})</button>
      </div>
      ${cards}
    `;
  }

  _attachOverlayListeners() {
    const overlay = this.overlay;
    if (!overlay) return;

    const closeButton = overlay.querySelector('.c64-close');
    if (closeButton) {
      closeButton.addEventListener('click', () => this.close());
    }

    const spendButton = overlay.querySelector('.tarot-spend');
    if (spendButton && !spendButton.disabled) {
      spendButton.addEventListener('click', () => {
        if (typeof this.onSpendPerk === 'function') {
          this.onSpendPerk();
        }
      });
    }

    overlay.querySelectorAll('.c64-tab').forEach((tabButton) => {
      tabButton.addEventListener('click', () => {
        this.activeTab = tabButton.dataset.tab;
        this._render();
      });
    });

    overlay.querySelectorAll('[data-clue-id]').forEach((item) => {
      item.addEventListener('click', () => {
        this.selectedClueId = item.dataset.clueId;
        this._render();
      });
    });

    overlay.querySelectorAll('[data-link-clue]').forEach((linkButton) => {
      linkButton.addEventListener('click', () => {
        this.selectedClueId = linkButton.dataset.linkClue;
        this._render();
      });
    });

    const combineButton = overlay.querySelector('.c64-combine-btn');
    if (combineButton) {
      combineButton.addEventListener('click', () => {
        const selectA = overlay.querySelector('[data-select="a"]');
        const selectB = overlay.querySelector('[data-select="b"]');
        const result = this.combineClues(selectA ? selectA.value : '', selectB ? selectB.value : '');
        this.combineMessage = result.message;
        if (result.success) {
          this._render();
          return;
        }
        const messageEl = overlay.querySelector('.c64-combine-message');
        if (messageEl) {
          messageEl.textContent = result.message;
        }
      });
    }

    const accuseForm = overlay.querySelector('.c64-accuse-form');
    if (accuseForm) {
      accuseForm.addEventListener('submit', (event) => {
        if (event.preventDefault) event.preventDefault();
        const suspectSelect = overlay.querySelector('.c64-accuse-suspect');
        const suspectRole = suspectSelect ? suspectSelect.value : '';
        const evidenceIds = Array.from(
          overlay.querySelectorAll('input[name="c64-evidence"]:checked')
        ).map((input) => input.value);
        if (
          this.runtime &&
          typeof this.runtime.submitAccusation === 'function'
        ) {
          const result = this.runtime.submitAccusation({
            suspectRole,
            evidenceIds,
          });
          if (result) {
            this.accuseMessage = '';
            this.close();
          }
          return;
        }
        this.accuseMessage = 'NO ACTIVE CASE RUNTIME';
        this._render();
      });
    }
  }
}

export default Consierge64;
