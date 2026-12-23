# DARKLIB EPISODE SCHEMA

Status: binding for Tranche 7.3+. Episode definitions are validated by
`src/engine/mystery/EpisodeValidator.js` and shuffled into an `EpisodeInstance`
by `ShuffleEngine.js`. Roles are semantic slots; cast members are role
stand-ins. No source-cast names are used.

## Top-level YAML reference

```yaml
id: string                     # required, non-empty, unique episode id
title: string                  # required, non-empty display title

roles:                         # required
  culprit:
    pool: [castId, ...]        # required, non-empty, valid SHUFFLABLE_CAST_IDS
  witness:
    pool: [castId, ...]
  rival:
    pool: [castId, ...]
  redHerring:
    pool: [castId, ...]
  boss:                        # optional; defaults to fixed headLibrarian
    fixed: castId              # optional fixed boss cast id
    pool: [castId, ...]        # optional boss pool if not fixed

zones:                         # required, non-empty
  - id: string                 # required, unique zone id
    name: string               # required display name
    area: string               # required library area
    isTutorial: boolean        # optional (default false)
    isBoss: boolean            # optional (default false); at least one zone required
    isFinale: boolean          # optional (default false); exactly one zone required
    shufflePool: boolean       # optional; if true, zone is a shuffled middle zone
    facultyPool: [facultyId]   # required when shufflePool is true; valid FACULTY_IDS
    fixedFaculty: facultyId    # required for non-shufflePool zones; valid FACULTY_IDS
    roomId: string             # optional; if set, must be a known interior room id
    tier: integer >= 0         # optional for non-shufflePool zones

clues:                         # required
  - id: string                 # required, unique clue id
    title: string              # required
    summary: string            # required
    detail: string             # required
    tags: [string]             # required
    links: [clueId]            # required; every target must exist in clues
    isHyperclue: boolean       # required

recipes:                       # optional
  - id: string                 # required, unique recipe id
    inputs: [clueId, clueId]   # required, exactly two existing clue ids
    output: clueId             # required, existing clue id

encounters:                    # optional
  - id: string                 # required, unique encounter id
    zoneId: string             # required, must reference a defined zone id
    kind: string               # required, one of ENCOUNTER_KINDS
    label: string              # required, non-empty
    difficulty: integer >= 0   # optional
    clueOutput: clueId         # optional, existing clue id

truth:                         # required
  culpritRole: roleId          # required; one of rival/witness/culprit/redHerring
  method: string               # required, non-empty
  motive: string               # required, non-empty
  requiredEvidence: [clueId]   # required, non-empty, existing clue ids

roleDialogue:                  # optional; keyed by role, never by cast
  <roleId>:                    # player, boss, rival, witness, culprit, redHerring
    greeting: string           # required, non-empty
    knowledge:                 # required array of knowledge entries
      - id: string             # required, unique within the role's knowledge
        kind: string           # required, non-empty
        text: string           # required, non-empty
        disclosure:            # required
          minTrust: integer >= 0
          requiresClue: clueId | null   # if set, must exist in clues
          notBeforeStage: integer >= 0
        clueId: clueId         # optional; if set, must exist in clues
    fallback:                  # required
      unknown: string          # required, non-empty
      tooEarly: string         # required, non-empty
      lowTrust: string         # required, non-empty
```

## Enum values

- Roles: `player`, `boss`, `rival`, `witness`, `culprit`, `redHerring`.
- Shufflable roles: `rival`, `witness`, `culprit`, `redHerring`.
- Cast ids: `dutyOfficer`, `facilitiesManager`, `writerInResidence`,
  `registrarBursar`, `headLibrarian`.
- Shufflable cast ids: all cast ids except `headLibrarian` (fixed boss).
  `player` is reserved and is not in the cast list.
- Faculty ids: `statute`, `forensics`, `auteur`, `deadpan`, `bluntForce`,
  `reception`, `paranoidSignal`.
- Encounter kinds: `terminal`, `bureaucracy`, `buddy`, `strangeHappening`,
  `sillyGore`, `action`, `boss`.

## Structural validation rules

- Top-level required fields: `id`, `title`, `roles`, `zones`, `truth`, `clues`.
- Shufflable role pools must each have at least one valid shufflable cast id;
  if every pool has size 1, the four chosen ids must be distinct.
- Exactly one zone must be `isFinale: true`; at least one zone must be
  `isBoss: true`; at least one zone must be `shufflePool: true` or
  `isTutorial: true`.
- `shufflePool` zones require a non-empty `facultyPool` of valid Faculty ids
  and must not also be `isBoss` or `isFinale`.
- All non-`shufflePool` zones require a valid `fixedFaculty` (including boss
  and finale zones).
- Every referenced clue id in `links`, `recipes`, `truth.requiredEvidence`,
  encounter `clueOutput`, `roleDialogue.*.knowledge[].clueId` and
  `roleDialogue.*.knowledge[].disclosure.requiresClue` must exist in `clues`.
- Optional `roleDialogue` is keyed by valid role ids (including `boss`), never
  by cast ids. Each role entry requires a non-empty `greeting`, a `knowledge`
  array of entries with unique non-empty `id`, non-empty `kind` and `text`, a
  valid `disclosure` (`minTrust` integer >= 0, `requiresClue` null or an
  existing clue id, `notBeforeStage` integer >= 0), optional valid `clueId`,
  and a `fallback` with non-empty `unknown`, `tooEarly` and `lowTrust` strings.
- Ids are unique within clues, recipes, zones, encounters and each role's
  dialogue knowledge.

## Shuffle output contract

`shuffleEpisode(def, { seed = 1 })` returns an `EpisodeInstance` with:
`episodeId`, `seed`, `def`, `cast`, ordered `zones`, resolved `truth`,
`roleToCast`, and `castToRole`. Zone order is: tutorial zones (definition
order), shuffled `shufflePool` zones (tier 1..N), boss zones (definition order),
finale zones (definition order). Non-shuffle-pool tiers default to boss `3`,
finale `4`, tutorial `0`, or `zone.tier` when provided.

## Minimal example fixture

```yaml
id: test-episode
title: Test Episode

roles:
  culprit:
    pool: [dutyOfficer, facilitiesManager, writerInResidence, registrarBursar]
  witness:
    pool: [dutyOfficer, facilitiesManager, writerInResidence, registrarBursar]
  rival:
    pool: [dutyOfficer, facilitiesManager, writerInResidence, registrarBursar]
  redHerring:
    pool: [dutyOfficer, facilitiesManager, writerInResidence, registrarBursar]
  boss:
    fixed: headLibrarian

zones:
  - id: tutorial
    name: Entrance Tutorial
    area: Entrance
    fixedFaculty: reception
    isTutorial: true
  - id: upper
    name: Upper Stacks
    area: Upper
    shufflePool: true
    facultyPool: [bluntForce, deadpan]
  - id: lower
    name: Lower Stacks
    area: Lower
    shufflePool: true
    facultyPool: [auteur, reception]
  - id: boss
    name: Head Librarian's Office
    area: Top Floor
    fixedFaculty: statute
    isBoss: true
  - id: forbidden
    name: Forbidden Collections
    area: Special Collections
    fixedFaculty: paranoidSignal
    isFinale: true

clues:
  - id: clue_a
    title: Stamped Notice
    summary: A notice stamped after closing.
    detail: The timestamp does not match the ledger.
    tags: [document]
    links: [clue_b]
    isHyperclue: false
  - id: clue_b
    title: Microfilm Index
    summary: The index entry points to a missing reel.
    detail: Reel 3 is absent from the cabinet.
    tags: [anomaly]
    links: [clue_c]
    isHyperclue: false
  - id: clue_c
    title: Restricted Archive Slip
    summary: A slip from Special Collections.
    detail: The restricted archive lists the same call number.
    tags: [archive]
    links: []
    isHyperclue: true
  - id: clue_link_result
    title: Corroborated Timeline
    summary: The notice and microfilm index agree.
    detail: Both place the filing after closing.
    tags: [link]
    links: []
    isHyperclue: false

recipes:
  - id: recipe_1
    inputs: [clue_a, clue_b]
    output: clue_link_result

encounters:
  - id: enc_tutorial_bureaucracy
    zoneId: tutorial
    kind: bureaucracy
    label: Assemble the new starter paperwork
  - id: enc_tutorial_buddy
    zoneId: tutorial
    kind: buddy
    label: Check in with the Duty Officer
  - id: enc_upper_terminal
    zoneId: upper
    kind: terminal
    label: Query the Upper Stacks terminal
  - id: enc_upper_action
    zoneId: upper
    kind: action
    label: Dodge a rolling book cart
    difficulty: 1
  - id: enc_lower_strange
    zoneId: lower
    kind: strangeHappening
    label: The lights flicker in the AV room
    difficulty: 2
    clueOutput: clue_c
  - id: enc_lower_silly
    zoneId: lower
    kind: sillyGore
    label: A shelf collapses into paperwork
  - id: enc_boss
    zoneId: boss
    kind: boss
    label: Confront the Head Librarian
    difficulty: 3
  - id: enc_boss_bureaucracy
    zoneId: boss
    kind: bureaucracy
    label: Demand the official ledger
  - id: enc_forbidden_terminal
    zoneId: forbidden
    kind: terminal
    label: Interrogate the rogue Consierge64 daemon
    difficulty: 3
  - id: enc_forbidden_strange
    zoneId: forbidden
    kind: strangeHappening
    label: The Necronomicon copy turns a page

truth:
  culpritRole: culprit
  method: Filed the notice after hours
  motive: Bury the missing microfilm record
  requiredEvidence: [clue_a, clue_b]
```
