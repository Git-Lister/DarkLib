# TRANCHE 7.4 — Base Episode v1: DARKLIB: STATE OF THE ART (Vertical Slice)

## Goal
First playable vertical-slice episode on top of 7.3 architecture: authored EpisodeDefinition YAML, seeded shuffle, tutorial (library card + All Saints → DarkLib plot), one shuffled stacks encounter, Head Librarian boss, Forbidden Collections finale, NPC stand-ins with deterministic DialoguePanel + faculty takes (Method Drift/Dialectic), recipe combine active in Consierge64, accusation validator with good/bad endings, Consierge64 live case data. Opening/tutorial redesign deferred to 7.4.1.

## Canon / Map note
DarkLib is the current library in the former John Dalton West building (janky "state of the art" systems). The old All Saints Library was demolished beyond Mancunian Way; restless spirits flood under the Way into DarkLib and try to merge with its new systems/Daemons. Map reference: Oxford Road, Mancunian Way A57(M), Chester Street, All Saints Park/old site behind the Way. Visible signage stays DARKLIB.

## 1. Content: content/cases/darklib-state-of-the-art.yaml
- EpisodeDefinition validating via validateEpisode.
- id: darklib-state-of-the-art; title: "DARKLIB: STATE OF THE ART".
- roles: culprit/witness/rival/redHerring pools (>=2 shufflable cast ids each); boss fixed headLibrarian.
- zones: entrance (tutorial, reception), stacks (shufflePool, facultyPool [bluntForce, deadpan, auteur, forensics]), boss (isBoss, statute), forbidden (isFinale, paranoidSignal).
- clues (~11 incl. clue_library_card, clue_intro_merger, clue_demolition_manifest, clue_catalogue_gap, clue_rota_anomaly, clue_necronomicon_slip, clue_stacks_whisper, clue_boss_warning, clue_culprit_motive, recipe outputs), recipes (2), truth (culpritRole culprit; method: exploited catalogue migration to pull Necronomicon copy/All Saints residue from beyond Mancunian Way into General Stacks; motive: cover unauthorised access during state-of-the-art upgrade; requiredEvidence [clue_catalogue_gap, clue_rota_anomaly, clue_necronomicon_slip]).
- roleDialogue extension keyed by role: greeting, knowledge [{id, kind, text, disclosure{minTrust, requiresClue, notBeforeStage}, clueId}], fallback {unknown, tooEarly, lowTrust}.
- Extend EpisodeValidator for optional roleDialogue.

## 2. EpisodeRuntime (src/engine/episode/EpisodeRuntime.js)
- Loads YAML via Vite ?raw; init({seed}) validates, seeds (options/URL/random), shuffles, hydrates GameState.caseState + npcs.
- Methods: getInstance/getTruth/getSeed/getStage/setStage/getRoleCast/getCastName/getRoleDialogue/getAvailableKnowledge/revealKnowledge/discoverClue/tryCombine/submitAccusation/getZoneByRole.
- Events: episodeStarted, episodeStageChanged, clueLinked, accusationSubmitted, endingReached.

## 3. NPC stand-ins & DialoguePanel
- NPC stand-ins: player.glb clone, toon materials, cast coat color override, CanvasTexture name tag (cast name + role label), userData { isNpc, npcRole, castId }.
- Placement: shuffle-role NPCs + boss in stacks; tutorial interactable at entrance terminal desk; finale cabinet in stacks.
- DialoguePanel UI: modal with greeting, topics (available knowledge; reveal adds clue), takes (generateTakes interrogate, 2-3 faculty buttons; choose → MethodDrift.recordFacultyUse + Dialectic.resolveTake; success reveals gated knowledge/clue; failure shows bad take), log, ESC/close.
- PlayerController emits npcInteracted / episodeTerminalInteracted (tutorial/finale) using ancestor-resolved userData.

## 4. Consierge64 & EndingOverlay
- ACCUSE form enabled with caseId: suspect select (shufflable roles + cast names), evidence checklist (discovered clues), submit → runtime.submitAccusation → good/bad ending.
- LINKS combine uses runtime.tryCombine (recipe → output clue + hypothesis).
- CASE BOARD shows case title/stage/suspects/hypotheses.
- EndingOverlay: good/bad; bad offers RETRY CASE (reset Composure, keep clues/hypotheses, close overlay); good offers CLOSE.

## 5. Tests & verification
- Episode YAML validates; runtime seeded shuffle hydrate/discover/combine/accuse/stage tests; dialogue take flow tests; Consierge64 additions; EndingOverlay tests.
- All existing tests green; lint 0.
- CHANGESET — Tranche 7.4; commit: feat: tranche 7.4 base episode vertical slice (darklib state of the art)

## Out of scope
- Opening/tutorial redesign (7.4.1), two-health/character creation (7.5), encounter variety expansion (7.6), generative dialogue/daemon (7.8/7.9), new Blender assets, visual polish, audio/post-processing.
