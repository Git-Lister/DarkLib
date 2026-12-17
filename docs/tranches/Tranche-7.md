# TRANCHE 7 — Puzzle Content Expansion, Campus Nodes & Inventory Mechanics

> **STATUS: PLACEHOLDER** — scope subject to refinement after preceding tranches land.

## Goal
Expand from the single library puzzle to multiple campus nodes and puzzles authored
in YAML without engine edits.

## Deliverables
- Exercise inventory (`GameState` inventory events), `penalty: true/false` tuning,
  campaign fail-text humour, terminal interactions, and solved-state persistence
  across retry.
- Wire new nodes/buildings to map destinations and interior/single-puzzle
  transitions with fades.

## Out of Scope
- No audio or post-processing.
- No serverless production migration (11).

## Dependencies
- Tranche 6D (campus nodes/buildings) and Tranche 6F (interior set and terminal).
- Existing puzzle runtime, YAML puzzle loader, `GameState`, and `EventBus` (Tranche 4).
