# TRANCHE 7.3 — Episode Architecture & Shuffle Contracts

## Goal
Establish the deterministic episode/role/cast/shuffle system as pure modules + docs. No content episodes, no UI wiring, no GameState changes.

## Roles vs Cast
- Roles (semantic slots): player, boss, rival, witness, culprit, redHerring.
- Cast (role stand-ins): dutyOfficer, facilitiesManager, writerInResidence, registrarBursar, headLibrarian (fixed boss).
- Player is fixed ('player'), not in cast shuffle.
- Head Librarian is fixed boss (not shuffled).

## Base plot skeleton
Entrance tutorial (get library card, establish plot) → shuffled Upper/Lower zones (faculty-gang zones) → Head Librarian boss at top → Forbidden Collections finale (rogue Consierge64 daemon + Necronomicon copy in Special Collections). Every run's truth is authored against roles, not cast, so shuffling cast and zone order never breaks clue reachability or accusation validity.

## Modules
- Cast.js, Roles.js — constants.
- ShuffleEngine.js — mulberry32 PRNG; shuffleEpisode(def, {seed}) → EpisodeInstance (cast assignment, zone faculty assignment, zone ordering, tier assignment, resolved truth.culpritCastId).
- EpisodeValidator.js — validateEpisode(def) → {valid, errors[]} with full structural rules.
- EpisodeLoader.js — parseEpisodeYaml / loadEpisodeFromYaml (js-yaml; no fs).
- DialogueSlots.js — listSlots / fillTemplate / buildSlotBag (mad-lib template filling).
- EncounterRegistry.js — ENCOUNTER_KINDS metadata: terminal, bureaucracy, buddy, strangeHappening, sillyGore, action, boss.

## Fixture & tests
- test/fixtures/episode-base.yaml — minimal valid EpisodeDefinition.
- Unit tests for each module; validator failure cases enumerated; shuffle determinism; template slot filling.
- All existing tests green; lint 0.
- Commit: feat: tranche 7.3 episode architecture and shuffle contracts

## Out of scope
- No authored episode content, no GameState wiring, no UI, no LLM/network, no new assets, no changes to Consierge64/PlayerController/SceneManager.
