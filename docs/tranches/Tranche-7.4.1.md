# TRANCHE 7.4.1 — Opening / Tutorial Redesign & Map Re-entry Hotfix

## Goal
Replace the placeholder tutorial interaction with a proper first-time onboarding sequence at the entrance terminal desk (Consierge64 welcome, Library Card issuance, All Saints → DarkLib plot introduction, objective to proceed to Main Stacks), detach the old library-card-catalogue puzzle from the entrance desk, gate the Consierge64 rogue-process name reveal, fix map→DarkLib re-entry, and record backlog items.

## 1. Canon / naming
- Consierge64 is both the player's terminal assistant UI and the rogue process / Daemon antagonist.
- Do not name the rogue process 'Consierge64' before stage 3 / Forbidden finale. Early dialogue refers to 'a rogue process' / 'a service it has no right to call itself'.
- Finale reveals it has been calling itself Consierge64 all along.

## 2. Entrance tutorial redesign
- Entrance desk: no isTerminal/puzzleId; only isEpisodeTerminal tutorial.
- First click at stage 0 / no library_card: proper tutorial modal/sequence granting library_card, clue_library_card, clue_intro_merger, setting stage 1, establishing plot and objective (Main Stacks).
- Later clicks: short reminder line, no duplicate grants.
- Old library-card-catalogue puzzle detached from entrance (YAML retained).

## 3. Map re-entry fix
- After exiting interior to map, library node/entrance zone must be re-armed so player can click/walk in and trigger nodeArrived('library') → fade → loadInterior().
- Reset arrival cooldown/flags on loadMap/interior exit; ensure not blocked by sign board/collider.

## 4. Backlog doc
- docs/BACKLOG.md with listed items.

## 5. Tests & verification
- Tutorial flow tests, entrance desk userData config test, map re-entry reset test (if pure).
- All 266 existing tests green; lint 0.
- CHANGESET — Tranche 7.4.1; commit: feat: tranche 7.4.1 opening tutorial redesign and map re-entry fix

## Out of scope
- Two-health/character creation (7.5), encounter/zone spread (7.6), accusation rework (7.7), generative dialogue/daemon (7.8/7.9), visual polish, audio/post-processing, new assets.
