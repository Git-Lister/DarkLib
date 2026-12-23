# TRANCHE 7.5 — Two-Health (Composure + Fortitude), Faint Reset & Character Creation

## Goal
Add a second health stat Fortitude alongside the existing Composure (former lives), separate their failure modes (Composure 0 → faint → room reset preserving progress; Fortitude 0 → Game Over), add character creation allocation across Faculties + health split, update HUD/STATUS UI, and give Fortitude teeth via dangerous vertical-slice paths.

## Read first
- `docs/MYSTERY-BIBLE.md`
- `docs/tranches/Tranche-7.4.1.md`
- `docs/CHANGESET.md` — Tranche 7.4.1

## 1. GameState (`src/engine/state/GameState.js`)
Backward-compatible extensions:
- Constructor adds `fortitude` (default 3), `fortitudeMax` (default 3), `composureMax` (default 3), `character` (default `null`).
- Methods:
  - `getFortitude()`, `getFortitudeMax()`, `setFortitude(value)` — clamp 0..`fortitudeMax`, emit `fortitudeChanged { value, max }`, return the clamped value.
  - `adjustFortitude(delta)` — clamp 0..`fortitudeMax`; if it reaches 0 emit `fortitudeChanged` then `gameOver` (reuse the existing gameOver path); return `{ value, gameOver }` (`{ value: 0, gameOver: true }` at ≤ 0).
  - `getComposureMax()`, `setComposureMax(value)` — clamp 1..6, emit `composureMaxChanged { value }`, upper-bound `lives` against `composureMax`.
  - `setLives(value)` / `decrementLives()` clamp against `composureMax`.
  - `applyCharacter(character)` — set Faculties from allocations (clamped 0..3), `setComposureMax`, `setLives(composureMax)`, `setFortitudeMax`, `setFortitude(fortitudeMax)`, store the character snapshot, emit `characterCreated { character }`.
  - `getCharacter()` — return a copy of the created character snapshot, or `null`.
- Failure semantics:
  - `decrementLives()` hitting 0 emits `fainted {}` INSTEAD of `gameOver`.
  - `setLives(0)` still emits `gameOver` as before.
  - Fortitude reaching 0 via `adjustFortitude` emits `gameOver`.
- New events: `fortitudeChanged`, `composureMaxChanged`, `fainted`, `characterCreated`.
- Existing `test/GameState.test.js` `decrementLives` gameOver expectations are minimally updated to `fainted` and documented in CHANGESET.

## 2. Character creation
### Pure rules (`src/engine/creation/CharacterCreation.js`)
- `PRESETS`: `bureaucrat`, `brawler`, `investigator`; each Faculty allocation sums to 10, Faculties 0..3, health maxima sum to 6 with each 1..6.
- `DEFAULT_ALLOCATION`: all 7 Faculties 1, `composureMax: 3`, `fortitudeMax: 3`.
- `POINTS_BUDGET = { faculties: 10, health: 6 }`.
- `validateAllocation(allocations)` → `{ valid, errors[] }`; rejects budget overrun, individual Faculty > 3, health split ≠ 6, `composureMax` 0, `fortitudeMax` 0.
- `buildCharacter({ preset, custom })` → validates budget/individual limits/health split/non-zero maxima and returns `{ allocations: { faculties, composureMax, fortitudeMax }, presetId, createdAt }` or `null` when invalid.

### UI (`src/engine/ui/CharacterCreationPanel.js`)
- Institutional monospace modal with explicit ACK only (ESC does not dismiss), no close-X.
- Three preset buttons: `BUREAUCRAT / BRAWLER / INVESTIGATOR` that prefill the allocation.
- Seven Faculty rows with −/+ steppers (0..3) and a remaining-points counter.
- `COMPOSURE MAX` and `FORTITUDE MAX` steppers (1..6) showing the health split sum 6.
- `CONFIRM` disabled until the allocation is valid; calls `onConfirm(character)`.
- `SKIP (DEFAULTS)` applies the default allocation and confirms it.
- Movement keys are locked while open.

### Startup (`src/main.js`)
- On startup, if `gameState.getCharacter()` is null:
  - URL `?skipCreation=1` applies `DEFAULT_ALLOCATION` immediately via `applyCharacter` and proceeds.
  - Otherwise open `CharacterCreationPanel`; on confirm call `gameState.applyCharacter(character)` then continue into the normal 7.4.1 tutorial flow.
- Tutorial/player interaction remains gated behind the panel until confirmed/skipped.

## 3. Faint reset (`src/engine/scenes/SceneManager.js` + `src/main.js` support)
- `SceneManager` listens to `fainted`.
- Interior: fade out 300ms → reload current room via `interiorScene.loadRoom(currentRoomId)` (player repositioned at room start) → restore Composure with `gameState.setLives(gameState.getComposureMax())` → fade in 300ms.
- Map: fade out 300ms → reset player position to map start → restore Composure → fade in 300ms.
- Preserves clues, hypotheses, stage, inventory, solved puzzles and case state.
- Guards against re-entrant faint fades.

## 4. Fortitude-costing paths
1. Boss failed take with `penalty: true` costs Fortitude −1 instead of Composure; `DialogueFlow` applies this for the boss role.
2. Finale cabinet (`episodeTerminalInteracted` kind `'finale'`): gate on at least one stacks clue (`clue_stacks_whisper`). Lacking the clue → `gameState.adjustFortitude(-1)` and show warning `THE CABINET REPELS YOU. FORTITUDE DAMAGED.`; with the clue → normal finale reveal (`clue_necronomicon_slip`, stage 3→4, briefing).

## 5. UI
- `src/engine/ui/LivesOverlay.js`: two rows — `COMPOSURE` (existing heart pips, now current/max) and new `FORTITUDE` row (`▲` filled / `△` empty). Listen to `livesChanged`, `fortitudeChanged`, `composureMaxChanged`.
- `src/engine/ui/Consierge64.js` STATUS tab: add `FORTITUDE: ▲▲▲ (N/N)` line below COMPOSURE; listen to `fortitudeChanged`, `composureMaxChanged`, `characterCreated`; Composure pips/readout respect `composureMax`.
- `src/engine/ui/GameOverOverlay.js`: retry restores Fortitude as well as Composure.

## 6. Tests & verification
- `test/CharacterCreation.test.js`: `validateAllocation` (valid/budget overrun/individual >3/health split ≠ 6/composureMax 0/fortitudeMax 0), `buildCharacter` presets/default valid, `GameState` two-health + `applyCharacter` (faculties, maxima, current values, snapshot, `characterCreated`), `CharacterCreationPanel` presets/steppers/counter/disabled CONFIRM/onConfirm/ESC does not close/movement locked.
- Faint reset tests for interior, map, re-entrant guard, preserving clues/hypotheses/stage/inventory/case state.
- `DialogueFlow` boss failed take Fortitude test; `FinaleFlow` cabinet gate/warning test.
- `LivesOverlay` Fortitude + composureMax tests; `Consierge64` STATUS Fortitude/composureMax tests.
- All 277 existing tests stay green; only minimal genuine updates documented in CHANGESET.
- `npm run lint` 0 errors; `npm run test` all pass; append `CHANGESET — Tranche 7.5`; commit `feat: tranche 7.5 two-health composure fortitude and character creation`.

## Out of scope
- Accusation UX rework (7.7; reference in BACKLOG), encounter variety expansion (7.6), generative dialogue/daemon, visual polish beyond HUD pips, new assets, `npm run generate-assets`, `npm run dev`, audio/post-processing.
