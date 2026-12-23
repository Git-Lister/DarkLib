# TRANCHE 7.3.1 — Puzzle Modal Close & Interactable Affordance (Hotfix)

## Goal
Fix the PuzzleModal soft-lock (cannot close) and add a subtle, naturalistic interactable affordance system (hover highlight + near-proximity bobbing marker + pointer cursor) so terminals, doors and props are discoverable without neon markers.

## 1. PuzzleModal close
- Close button + ESC key; no penalty; no puzzleFailed; resets wrongCount; input released; footer hint "[ESC] CLOSE".
- PuzzleRuntime closePuzzle resets wrongCount; re-open starts clean; guard against instant re-open.

## 2. Interactable affordance
- Pure computeAffordanceState({distance, hovered}) → { cursor, highlightIntensity, markerVisible, markerOpacity, bobPhase }.
- NEAR_DISTANCE 2.4, FAR_DISTANCE 3.2.
- Hover: cursor pointer + subtle emissive boost (~0.18) + marker visible (opacity ~0.55).
- Near: marker visible (opacity ~0.35), no cursor change.
- Far: hidden.
- Marker: small dim bobbing octahedron/plane above interactable, raycast disabled, disposed with scene.
- Ancestor-climb resolveInteractable used by PlayerController raycast and affordance system.
- Interactable userData flags: isDoor, isTerminal, isInteractable, isNpc, isEpisodeTerminal, isFinale.

## 3. Tests & verification
- PuzzleModal close tests (ESC, button, no penalty, wrongCount reset).
- Affordance state + ancestor resolution tests.
- All 219 existing tests green; lint 0.
- Commit: fix: tranche 7.3.1 puzzle modal close and interactable affordance

## Out of scope
- No episode content, no NPC dialogue, no recipes/accusation, no two-health, no visual polish.
