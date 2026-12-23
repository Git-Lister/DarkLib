# TRANCHE 7.1 — Consierge64 Archive Terminal UI

## Goal
Implement the deterministic Archive layer of Consierge64 as a full-screen 80s green-screen terminal overlay: clues, items, links/recipes, case board, accusation form, and status. This is the "notebook" replacement. No generative AI, no chat input, no recipe firing against real case data (that lands in 7.3), no Method Drift/dialectic checks (7.2).

## Read first
- docs/MYSTERY-BIBLE.md
- docs/tranches/Tranche-7.0.md
- docs/AESTHETIC-SPEC.md
- docs/WORKFLOW.md
- docs/CHANGESET.md — Tranche 7.0

## 1. Component — src/engine/ui/Consierge64.js

class Consierge64 {
  constructor(eventBus, gameState)
  mount()        // inject CSS, create HUD button, install keydown listener with capture, subscribe to EventBus
  unmount()      // remove listeners, HUD button, overlay, CSS stays (shared style block)
  open()         // create overlay with tabs
  close()        // remove overlay
  toggle()
  isOpen()
  combineClues(clueIdA, clueIdB)  // see §4
}

DOM placement: overlay and HUD button mount on document.body (not #ui-root) to avoid conflicts with LivesOverlay, PuzzleModal, GameOverOverlay.

## 2. Visual design

Palette:
- bg: #0a1410 (dark green-black)
- text: #7a9a5a (screen_green)
- dim text: #4a5a3f
- highlight: #c8b04a (amber, window_lit)
- border: #2a3a2f

Font: 'Courier New', monospace.

Style: institutional green-screen business software (IBM 3270 / DEC VT / 1980s library terminal) — NOT neon, NOT scanlines, NOT glow effects, NOT synthwave.

Layout:
- .c64-overlay — fixed inset 0, bg rgba(5,10,7,0.92), z-index 1000, flex centered
- .c64-window — width min(96vw, 1100px), height min(94vh, 800px), border 2px solid #2a3a2f, bg #0a1410, flex column
- .c64-header — padding 12-16px, border-bottom, flex row space-between (title, status, close button)
- .c64-tabs — flex row, tabs with border-right, active tab bg #1a2a1f + amber text
- .c64-content — flex 1, overflow auto, padding 16px
- .c64-footer — padding 8-16px, border-top, small dim text with keyboard hints
- .c64-hud-btn — fixed top-left 12px, background rgba(10,20,16,0.85), monospace, small, hover amber
- .c64-list / .c64-list-item (padding 8-12px, border, hover bg lighter, cursor pointer)
- .c64-list-item.selected — bg #2a3a2f + amber text
- .c64-tag — small bracket labels (11px, dim)
- .c64-detail — bordered panel below selected item
- .c64-empty — centered italic dim text

Header: "DARKLIB :: CONSIRGE64 v1.0" left; "SYSTEM READY · CASE: <id|null>" right; "X" close button.
Footer: "[~] toggle  [ESC] close  [1-6] tabs"

## 3. Tabs

Six tabs in order: ARCHIVE, ITEMS, LINKS, CASE BOARD, ACCUSE, STATUS.
Active tab highlighted amber. Number keys 1-6 jump to tab.

### ARCHIVE
- If gameState.getClues() is empty: "NO CLUES RECORDED"
- Otherwise: list each clue (title + tags inline). Clicking sets selectedClueId.
- Selected clue detail panel below: full detail text, tags, links as clickable cross-refs (clicking a link selects that clue)
- If a clue has isHyperclue: show "HYPERCLUE" tag

### ITEMS
- If gameState.getInventory() is empty: "NO ITEMS IN POSSESSION"
- Otherwise: list each item (string; if duplicates count shows)

### LINKS
- Section A: LINKED CLUES — for each clue with non-empty links array, show "clueA → clueB, clueC"
- Section B: COMBINE — two <select> dropdowns populated with all clue ids (options show id + title), COMBINE button
- Clicking COMBINE calls combineClues(selA.value, selB.value); response message shown below
- Empty state if no clues: "NO CLUES RECORDED"
- No recipe activation in 7.1 (caseState.caseId will typically be null)

### CASE BOARD
- If caseState.caseId is null: "NO ACTIVE CASE — NO HYPOTHESES"
- Otherwise: list hypotheses (title + summary); list suspects from caseState.npcs

### ACCUSE
- If caseState.caseId is null: "NO ACTIVE CASE — CANNOT ACCUSE"
- Otherwise: disabled placeholder form with suspect select, method select, evidence checklist, SUBMIT ACCUSATION button (all disabled). Form wiring comes in 7.3.

### STATUS
- COMPOSURE: gameState.getLives() as 3 pips (filled ♥ or ██, empty ♡ or ░░) + "Composure: N/3"
- CONSIRGE64 MODE: gameState.getTerminalState().mode (DETERMINISTIC by default)
- FACULTIES: 7 rows, each: faculty name, value as 0-3 pips, current value number
- No chat input, no live daemon text

## 4. combineClues(clueIdA, clueIdB)

Returns object { success: boolean, message: string, outputClueId?: string }.

Logic:
1. If either id is falsy or equal: { success: false, message: 'SELECT TWO DISTINCT CLUES' }
2. If !gameState.hasClue(A) || !gameState.hasClue(B): { success: false, message: 'CLUE NOT FOUND' }
3. If !gameState.getCaseState().caseId: { success: false, message: 'NO ACTIVE CASE' }
4. Otherwise: { success: false, message: 'RECIPE SYSTEM NOT YET ACTIVE' } (7.3 will implement recipe lookup)

## 5. Keyboard handling

Installed in mount(), removed in unmount(). Document keydown with capture: true.

When closed:
- '`' or '~' → open(); preventDefault

When open:
- 'Escape' → close(); preventDefault
- '`' or '~' → close(); preventDefault
- '1'..'6' → switch to tab index 0-5; preventDefault
- Movement keys (w/a/s/d/W/A/S/D, ArrowUp/Down/Left/Right) → stopPropagation + preventDefault (blocks PlayerController movement behind modal)
- Other keys → pass through (allow <select> dropdown navigation, browser focus)

## 6. EventBus subscriptions

Subscribe in mount(), unsubscribe in unmount():
- clueDiscovered → re-render if open
- clueLinked → re-render if open
- hypothesisChanged → re-render if open
- facultyChanged → re-render if open (STATUS tab only or full — re-render is fine)
- livesChanged → re-render if open (STATUS tab)
- inventoryChanged → re-render if open (ITEMS tab)
- caseStageChanged → re-render if open

## 7. Re-render strategy

- Store this.activeTab (string, default 'archive') and this.selectedClueId (string|null) on the instance
- _render() replaces overlay innerHTML with freshly built DOM and reattaches listeners
- State survives re-render

## 8. main.js wiring

After eventBus/gameState constructed:
```js
const consierge = new Consierge64(eventBus, gameState);
consierge.mount();
```
No other integration needed. PlayerController does NOT need modification — movement key blocking is handled by Consierge64's capture-phase keydown.

## 9. Tests — test/Consierge64.test.js

Setup helper:
- new EventBus(), new GameState(eventBus), new Consierge64(eventBus, gameState)
- afterEach: consierge.unmount(); document.body.innerHTML = ''
- Always call mount() before testing open() (or call open() directly, but HUD test requires mount)

Tests (as listed in Step 4). Keep all 120 existing tests green.

## 10. Verification & commit
- npm run lint
- npm run test
- No npm run generate-assets
- CHANGESET — Tranche 7.1 appended
- Commit: feat: tranche 7.1 Consierge64 Archive terminal UI

## Out of scope
- No recipe firing against real case data (7.3)
- No generative chat/daemon (7.5)
- No Method Drift, dialectic checks, Bad Take log (7.2)
- No authored case content (7.3)
- No mobile-specific responsive work beyond natural shrinking (7.8)
- No audio, no post-processing
