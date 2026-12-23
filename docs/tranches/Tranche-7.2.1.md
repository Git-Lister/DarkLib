# TRANCHE 7.2.1 — Opening Puzzle UX & Warning System (Hotfix)

## Goal
Make the opening library-card-catalogue puzzle solvable, add a warning buffer before Composure loss, and give clear hints.

## 1. Puzzle YAML additions
- `hint` (string, optional)
- `warnings` (array of 1–3 strings, optional)
- `warningsBeforePenalty` (integer >= 0, default 2)

## 2. PuzzleRuntime
- Per-puzzle wrongCount reset on modal close/reopen.
- Wrong answer:
  - wrongCount <= warningsBeforePenalty → emit `puzzleWarning { puzzleId, wrongCount, warning, remaining }`, no Composure loss.
  - wrongCount > warningsBeforePenalty → existing penalty/fail path.
- Expose getWrongCount(puzzleId).

## 3. PuzzleModal
- Shows warning text (amber) on puzzleWarning with remaining count.
- Shows failText (red) on puzzleFailed as before.
- Clears warning on submit/open/close. Keeps input on warning.

## 4. library-card-catalogue
- warningsBeforePenalty: 2, two thematic warnings, hint pointing to derivable in-room source (add a small CanvasTexture notice if needed).

## 5. Tests & verification
- New warning behaviour tests; existing immediate-penalty tests updated to warningsBeforePenalty: 0.
- library-card-catalogue fixture test for new fields.
- All 169 existing tests green; lint 0.
- Commit: fix: tranche 7.2.1 opening puzzle warnings and hints

## Out of scope
- No episode architecture, no two-health, no generative dialogue, no assets.
