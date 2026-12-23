# TRANCHE 7.6.1 — New Game Progression Hotfix & Hazy Intro Year

## Goal
Fix MainMenu NEW GAME stalling before Character Creation / episode boot; replace intro's explicit years with hazy ambiguous glyph year phrasing.

## 1. NEW GAME flow
- MENU → CREATION (CharacterCreationPanel single mount) → CONFIRM/SKIP applies character → EPISODE_BOOT (EpisodeRuntime init/hydrate, seed) → PLAY (map loaded, overlays removed, HUD gated until tutorial).
- ?skipCreation=1 → MENU → EPISODE_BOOT → PLAY directly.
- Guarded transitions, registered listeners, console.error + visible fallback on unexpected async error.
- Integration tests for both paths (CONFIRM/SKIP and skipCreation=1).

## 2. Intro wording
- Replace first line "Manchester. 1974. Or perhaps 1993 — ..." with hazy-year line e.g. "Manchester. The year is 19▚0 — or perhaps 20▞0. The records are a little unclear."
- No literal 1974/1993 in intro or tests; update IntroSequence tests.

## 3. Verification
- All 341 existing tests green; new NewGameFlow tests pass; lint 0.
- CHANGESET — Tranche 7.6.1; commit: fix: tranche 7.6.1 new game progression and hazy intro year

## Out of scope
- No encounter spread (7.7), leveling/perks/Tarot (7.8), accusation rework (7.9), generative layers, assets, visual polish.
