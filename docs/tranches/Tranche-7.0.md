# TRANCHE 7.0 — Mystery, Faculty & Consierge64 Contracts

## Goal
Establish the pure contracts for the mystery layer before UI or generative AI:
- Faculty/department/gang constants.
- Case YAML schema and structural validator.
- DialogueProvider and TerminalDaemon interfaces with deterministic stubs.
- Backward-compatible GameState extensions for faculties, clues, hypotheses, terminal and case state.
- Unit tests only. No UI, no network, no LLM calls, no new assets.

## Read first
- `docs/ARCHITECTURE.md`
- `docs/AESTHETIC-SPEC.md`
- `docs/MYSTERY-BIBLE.md`
- `docs/WORKFLOW.md`
- `docs/CHANGESET.md` — Tranche 6F

## 1. Faculty constants — `src/engine/mystery/Faculties.js`

Export:
- `FACULTY_IDS = ['statute','forensics','auteur','deadpan','bluntForce','reception','paranoidSignal']`
- `FACULTIES` object keyed by id, each `{ id, name, department, gang, turf, role, risk }` matching the Mystery Bible.
- `DEPARTMENTS = { ledger: [...], soundstage: [...], receiver: [...] }`
- `DAEMON = { id: 'consierge64', name: 'Consierge64', department: 'The Daemon' }`
- `FACULTY_NAMES` convenience map.

No game logic here; constants only.

## 2. Case schema & validator — `src/engine/mystery/CaseValidator.js`

`validateCase(caseData) -> { valid: boolean, errors: string[] }` (never throws for invalid data).

Expected YAML shape:
```yaml
id: string
title: string
truth:
  culprit: npcId
  method: string
  motive: string
  requiredEvidence: [clueId]
npcs:
  - id: string
    name: string
    knowledge:
      - id: string
        kind: fact|testimony|document|observation
        text: string
        disclosure:
          minTrust: 0..3
          requiresClue: clueId
          notBeforeStage: int
    fallback:
      unknown: string
      tooEarly: string
      lowTrust: string
clues:
  - id: string
    title: string
    summary: string
    detail: string
    tags: [string]
    links: [clueId]
    isHyperclue: boolean
recipes:
  - id: string
    inputs: [clueId, clueId]
    output: clueId
puzzles:
  - id: string
    type: terminal|evidence
    answer: string


Validation rules:

Top-level required: id, title, truth, npcs, clues.

Unique IDs for clues, NPCs, knowledge entries, recipes, puzzles.

truth.culprit must exist in npcs; requiredEvidence non-empty and every clue exists in clues.

Every knowledge.disclosure.requiresClue references an existing clue id; minTrust 0–3; notBeforeStage integer ≥ 0.

Every NPC has non-empty fallback.unknown.

Every recipe input and output references an existing clue id; no duplicate recipe id.

Puzzle types limited to terminal|evidence; ids unique.

Missing optional fields are allowed but must be correct type if present.

Return all errors, not just first.

3. Dialogue / daemon interfaces
src/engine/mystery/DialogueProvider.js

class DialogueProvider { async generate(request) { throw new Error('not implemented'); } }

class TemplateDialogueProvider extends DialogueProvider { ... } deterministic stub returning { dialogue, usedKnowledgeIds: [], newDisclosures: [], moodDelta: {}, suggestedActions: [] } using request.fallbackText if present.

src/engine/mystery/TerminalDaemon.js

class TerminalDaemon { async query(request) { throw new Error('not implemented'); } }

class DeterministicTerminalDaemon extends TerminalDaemon { ... } returns { message, usedClueIds: [], mode: 'DETERMINISTIC' } with a safe archive-only response.

No network imports, no fetch, no API keys.

4. GameState extensions — src/engine/state/GameState.js
Backward compatible; do not change existing lives/inventory/solved behavior or tests.
Add in constructor:

faculties: all FACULTY_IDS set to 1.

clues: Map by id.

hypotheses: array.

terminal: { coherence: 3, mode: 'DETERMINISTIC', dominantBias: null, transcript: [] }.

caseState: { caseId: null, stage: 0, npcs: {}, accusations: [] }.

Methods (emit via existing EventBus):

getFaculties(), getFaculty(id), setFaculty(id, value), adjustFaculty(id, delta) clamp 0–3; emit facultyChanged { facultyId, value, delta }.

addClue(clue) duplicate guard, emit clueDiscovered { clue }; hasClue(id), getClue(id), getClues() (array copy).

addHypothesis(hypothesis), getHypotheses(); emit hypothesisChanged.

getTerminalState(), setTerminalState(partial) merge.

getCaseState(), setCaseState(partial) merge; emit caseStageChanged when stage changes.

Do not implement Method Drift, dialectic checks, accusation logic, UI or NPC dialogue here — those are 7.1+.

5. Tests
Add:

test/Faculties.test.js — 7 ids, names/departments/gangs present, DAEMON id consierge64.

test/CaseValidator.test.js — valid fixture passes; missing truth fails; duplicate clue id fails; unknown culprit fails; unknown requiredEvidence fails; bad disclosure clue fails; duplicate recipe/puzzle ids fail; invalid puzzle type fails.

test/GameStateMystery.test.js (or extend GameState tests) — default faculties all 1; adjust clamps 0–3 and emits facultyChanged; addClue duplicate guard + clueDiscovered; hypothesis event; terminal/case state merge and stage event; existing GameState tests still pass.

Keep all 95 existing tests green.

6. Verification & commit
npm run lint

npm run test

No npm run generate-assets (no asset changes).

Append CHANGESET — Tranche 7.0 with files created/modified, assumptions, deviations, questions, verbatim lint/test output.

Commit with: feat: tranche 7.0 mystery contracts and Consierge64 bible

Out of scope
No UI (Consierge64 terminal overlay is 7.1), no Method Drift/dialectic checks (7.2), no authored case (7.3), no generative dialogue/network (7.4/7.5), no campus expansion (7.6), no audio/post-processing.