# TRANCHE 7.6 — Boot Flow, Intro Sequence, Main Menu, Character Creation Integration, HUD Gating & Save System

## Goal
Establish the meta layer above episodes: BootFlow state machine (INTRO → MENU → CREATION → EPISODE_BOOT → PLAY), Marenghi/Twilight Zone intro sequence, Main Menu with save slots, Character Creation inside New Game (fix instant load/reload flicker), Consierge64 HUD gated until Library Card / DarkLib entry, and localStorage save/load with auto-save.

## Read first
- docs/MYSTERY-BIBLE.md
- docs/tranches/Tranche-7.5.md
- docs/BACKLOG.md
- docs/CHANGESET.md — 7.5

## 1. BootFlow (src/engine/boot/BootFlow.js)
- States: intro, menu, creation, episode_boot, play.
- URL skip flags: skipIntro=1, skipCreation=1, skipMenu=1, seed=<int>.
- Single-fire transitions; no duplicate mounts.

## 2. Intro Sequence (src/engine/ui/IntroSequence.js)
- Sardonic Twilight Zone/Marenghi script (All Saints demolition beyond Mancunian Way, state-of-the-art DarkLib, "Who has DarkLib ensnared today?").
- Skip/Enter/ESC advances; DOM cleaned; HUD hidden.

## 3. Main Menu (src/engine/ui/MainMenu.js)
- NEW GAME, CONTINUE (latest save or disabled), SAVE SLOTS/LOAD GAME (3 manual + auto slot; timestamp, case/stage, composure/fortitude, seed; load/delete), CREDITS.

## 4. Character creation integration
- Mounted only via BootFlow CREATION state (single mount, no flicker/reload).
- onConfirm applies character and moves to EPISODE_BOOT; SKIP defaults; ?skipCreation preserved.
- No auto-grant tutorial rewards on New Game; tutorial fires on entering DarkLib desk.

## 5. Consierge64 HUD gating
- No HUD button or `~` terminal until tutorial grants library_card / clue_library_card (or loaded save has tutorial complete).
- Idempotent mount/unmount.

## 6. Save System (src/engine/save/SaveSystem.js)
- serializeGame/deserializeGame covering GameState (composure/fortitude/faculties/clues/hypotheses/inventory/caseState/character/flags), EpisodeRuntime seed/stage, sceneMeta (scene/room/node/player x,z), tutorial flags.
- GameState.toSnapshot/restoreSnapshot; EpisodeRuntime snapshot/restore support.
- localStorage prefix darklib:save:v1:; list/save/load/delete/auto; graceful errors.
- Auto-save on tutorial complete / scene change / key transitions (simple).

## 7. Tests & verification
- BootFlow, SaveSystem, MainMenu, IntroSequence, HUD gating, CharacterCreation integration tests.
- All 300 existing tests green (document minimal adjustments).
- lint 0; CHANGESET 7.6; commit: feat: tranche 7.6 start menu intro sequence save system and hud gating

## Out of scope
- Encounter variety/zone spread (7.7), leveling/perks/Tarot faculties (7.8), accusation rework (7.9), generative dialogue/daemon (7.10/7.11), new assets, visual polish, audio/post-processing.
