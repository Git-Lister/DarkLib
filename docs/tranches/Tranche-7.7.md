# TRANCHE 7.7 — Encounter Variety & Zone/Gang Spread

## Goal
Spread cast/gangs and encounters beyond the single stacks room into multiple DarkLib interior rooms/zones with doors (Registry/Bylaws Statute, Periodicals/Microfilmers Forensics, Drama & AV/First Draft Auteur, Quiet Floor & Loans/Overdues Deadpan, Stacks/Shelvers Blunt Force hub, entrance Reception/Helpdesk, boss Head Librarian Statute, Forbidden Collections/Silence Paranoid Signal finale). Shuffle assigns faculties/NPC roles to rooms. Implement real deterministic encounters for EncounterRegistry kinds (bureaucracy, buddy, strangeHappening, sillyGore, action; boss/terminal reuse existing flows) using Dialectic/MethodDrift/DialogueFlow patterns, with EncounterPanel modal and clueOutput rewards / bad-take & health penalties. No LLM/assets.

## Read first
- docs/MYSTERY-BIBLE.md
- docs/tranches/Tranche-7.6.md, 7.6.1
- docs/EPISODE-SCHEMA.md
- docs/CHANGESET.md — 7.6.1

## 1. Rooms/zones
- RoomData: add registry, periodicals, av_room, quiet_floor (14x12 shells) with bidirectional doors to stacks; keep entrance/stacks.
- YAML zones: stacks fixed bluntForce hub; 4 gang rooms shufflePool facultyPool [bluntForce, deadpan, auteur, forensics] with roomId/area; boss statute; forbidden paranoidSignal. Optional zone.roomId validated.
- ShuffleEngine passes roomId through; orders zones.
- Encounters: one per zone with varied kinds (bureaucracy/buddy/sillyGore/strangeHappening/action) + boss/finale/tutorial; clueOutputs feed requiredEvidence obtainable (clue_catalogue_gap, clue_rota_anomaly, clue_necronomicon_slip).
- InteriorScene builds all rooms/doors, places NPCs/encounter markers/finale/boss per instance, colliders, lights/flicker, disposal.

## 2. Encounter runtime
- EncounterFlow.resolveEncounter pure per-kind take/choice deterministic resolution; success discovers clueOutput + emits encounterResolved; failure logs bad take + Composure/Fortitude per kind/difficulty; resolved ids tracked (snapshot/restore safe); no duplicate grants.
- EncounterPanel modal (kind templates, options, LOG, resolve/close, ESC, movement-lock, already-resolved state).
- PlayerController isEncounter emit encounterInteracted; main wiring; EpisodeRuntime encounter tracking + snapshot/restore.

## 3. Tests & verification
- EncounterFlow per kind, EncounterPanel jsdom, RoomData/zone placement, validator/shuffle roomId, SaveSystem encountersResolved; existing tests green; lint 0.
- CHANGESET — Tranche 7.7; commit: feat: tranche 7.7 encounter variety and zone spread

## Out of scope
- Leveling/perks/Tarot faculties (7.8), accusation rework (7.9), generative dialogue/daemon (7.10/7.11), new Blender assets, visual polish (backlog), audio/post-processing.
