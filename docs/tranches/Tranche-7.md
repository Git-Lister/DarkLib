# TRANCHE 7 — Mystery Layer & Consierge64

> **STATUS: IN PROGRESS** — 7.0 contracts defined; subsequent tranches remain placeholders.

## Goal
Build the deterministic-first mystery layer for DarkLib: Faculty/Method Drift,
clue and hypothesis tracking, constrained NPC dialogue, and the Consierge64
Archive/Daemon terminal, all fully playable offline with template fallbacks.

## Deliverables
- **7.0 — Mystery, Faculty & Consierge64 Contracts**: Faculty constants, case
  schema/validator, DialogueProvider and TerminalDaemon interfaces with
  deterministic stubs, backward-compatible `GameState` mystery extensions, and
  unit tests. See `docs/tranches/Tranche-7.0.md` and `docs/MYSTERY-BIBLE.md`.
- **7.1+ — Placeholders** (scope subject to refinement after preceding tranches
  land): Consierge64 terminal overlay/UI, Method Drift and dialectic checks,
  authored case content, generative dialogue/daemon surfaces, and campus
  expansion.

## Out of Scope
- No audio or post-processing.
- No serverless production migration (11).
- No UI, network, LLM calls, or new assets in 7.0.

## Dependencies
- Existing puzzle runtime, YAML puzzle loader, `GameState`, and `EventBus`
  (Tranche 4), plus completed Tranche 6 campus/interior work.
