# DARKLIB MYSTERY BIBLE

Status: binding for Tranche 7+. Extends `ARCHITECTURE.md` and `AESTHETIC-SPEC.md`.

## Premise
The player is a new starter Compliance Officer at DarkLib. DarkLib is the current library, housed in the former John Dalton West building with janky “state of the art” systems. The old All Saints Library was demolished beyond Mancunian Way; restless spirits flood under the Way into DarkLib and try to merge with its new systems and Daemons, turning staff and students into caricatured versions of themselves and splitting into turf gangs (The Warriors logic). Each gang is tied to a library area and a Faculty — both a university faculty and a mental faculty. “Faculty of…” signs are a recurring joke.

Daemons are literal: computer daemons and possessed caricatures. Consierge64 is the 1980s terminal daemon / personal assistant.

## Canon / Map note
- **DarkLib** is the current library, in the former **John Dalton West** building. It is not All Saints. Visible signage stays **DARKLIB**.
- **All Saints Library** is the old site beyond **Mancunian Way**; it was demolished. All Saints is the OLD site, never the current building.
- Restless spirits from All Saints flood **under Mancunian Way** into DarkLib and attempt to merge with DarkLib’s new systems/Daemons.
- Map reference: **Oxford Road**, **Mancunian Way A57(M)**, **Chester Street**, and **All Saints Park / old site behind the Way**.
- Opening/tutorial redesign is implemented in Tranche 7.4.1: the entrance desk runs the Consierge64 welcome and Library Card issuance, introduces the All Saints → DarkLib plot, and sets the objective to proceed to Main Stacks.
- Consierge64 duality: Consierge64 is the player's terminal assistant UI and also the rogue process / Daemon antagonist of the base scenario. Do not name the rogue process as Consierge64 until stage 3 / Forbidden Collections finale; earlier dialogue should refer to 'a rogue process' / 'a service it has no right to call itself'. Head Librarian warning must not contain the name 'Consierge64'.

No source-cast names are used. Role stand-ins only.

## Meta / Opening & HUD
- The meta intro (Marenghi / Twilight Zone pastiche about the All Saints demolition beyond Mancunian Way) precedes any episode and is shown only once before the Main Menu.
- Character Creation happens after New Game, inside the BootFlow CREATION state — never at module load.
- The Consierge64 HUD/assistant is locked until the player enters DarkLib and receives their Library Card (first-time tutorial acknowledgment, or a loaded save that already has it). Before that there is no CONSIERGE64 button and the `~` hotkey does nothing. This reinforces the daemon duality: Consierge64 is something you meet inside DarkLib, not before.

## Role stand-ins
- **Player** — New Starter, probationary Compliance Officer; latent Reception.
- **Duty Officer** — hotshot action-doctor slot; Blunt Force energy.
- **Facilities Manager** — producer/manager slot; Deadpan/Statute pragmatism.
- **Writer-in-Residence** — author/creative slot; Auteur melodrama.
- **Registrar / Bursar** — administrator slot; Statute bureaucracy.

All are caricatured by the unleashed daemons.

## Faculties, departments, gangs and turf

| Faculty | Department | Gang | Turf | Role in play | Risk / blind spot |
|---|---|---|---|---|---|
| Statute | Ledger | The Bylaws | Registry / Reading Room | Procedure, records, exact wording, official access | Stonewalled by chaos; misses subtext |
| Forensics | Ledger | The Microfilmers | Periodicals & Microfilm Basement | Cross-reference, document audit, anomalies | Slow; misses motive |
| Auteur | Soundstage | The First Draft | Drama / AV Room | Theatrical bluff, framing, grand accusations | Overplays; false certainty, red herrings |
| Deadpan | Soundstage | The Overdues | Loans Desk / Quiet Floor | Deflation, logistics, negotiation | Kills rapport; ignores uncanny signals |
| Blunt Force | Soundstage | The Shelvers | Main Stacks | Confrontation, physical search, forcing | Ignites hostility; breaks procedure |
| Reception | Receiver | The Helpdesk | Reception / Entrance | Trust, emotional subtext, soft disclosures | Trust can be exploited; misses hard evidence |
| Paranoid Signal | Receiver | The Silence | All Saints Restricted Archive | Pattern spotting, hyperclues, anomalies | Conspiracy spirals; false leads |
| Consierge64 | The Daemon | — | Terminal | Archive UI, hypothesis drafting, dialectic debate, LLM voice | Only as good as the Archive; tone biased by dominant Faculties |

Competent pole vs caricature pole: “Auteur → Autist” across Faculties. Method Drift grows both competence and mania.

## Progression and failure
- **Method Drift** is primary: using a Faculty in play raises it.
- **Editorial Calibrations** are rare explicit points for steering.
- Faculty values 0–3. Consierge64 voice mirrors dominant/weak Faculties.
- **Composure** = social/procedural poise (existing `lives`; ceiling `composureMax`). Reaching 0 via `decrementLives()` triggers a **faint**: the current room/map resets and Composure is restored to `composureMax`; clues, hypotheses, stage, inventory, solved puzzles and case progress are kept.
- **Fortitude** = physical/uncanny resilience (ceiling `fortitudeMax`). Reaching 0 triggers **Game Over** through the existing SYSTEM FAILURE / retry path.
- **Character creation** allocates points across the 7 Faculties (budget 10, each 0–3) plus Composure max and Fortitude max (split budget 6, each 1–6 and summing to 6). Presets: Bureaucrat, Brawler, Investigator. Default: all Faculties 1, Composure max 3, Fortitude max 3.
- Retry after Game Over restores Composure and Fortitude and preserves clues, items, solved puzzles and case progress.
- Any accusation is allowed. A deterministic validator decides correct/wrong ending. Every case has a correct ending; wrong endings are valid play.

### Progression, Perks & Tarot Faculties (7.8)
- **XP/levels**: clues, recipes, encounters, puzzles, the boss and the finale award XP (`clue 10, recipe 10, encounter 15, puzzle 10, boss 25, finale 30`); level thresholds are `[0, 60, 140, 250, 400]` for levels 1..5. Each level-up grants one Editorial Calibration and one Perk Point.
- **Double-edged Perks**: one perk per Faculty grants a boon (+1 effective Faculty) and a detractor (-1 effective Faculty). Effective Faculty = base + perk modifiers, clamped 0..4, and is what the deterministic Dialectic check resolves against (Daemon bias still reads base values).
- **Tarot presentation**: Consierge64's 7th TAROT tab presents each Faculty as a Tarot-style card (Roman numeral + arcana, gang/turf, effective pips, boon/detractor line, daemon-bias tag) and a "SPEND PERK POINT" action opens the PerkSelectionPanel.

### Implementation rules (7.2)
- Method Drift threshold: 3 uses of a Faculty raises it by +1 (max 3) and resets drift to 0.
- A threshold use at Faculty 3 triggers a caricature overreach Bad Take (`CARICATURE_OVERREACH`) and does not exceed 3.
- Editorial Calibrations are granted as positive integers; spending one raises a chosen Faculty below 3 by +1 and fails at 0 Calibrations, unknown Faculty, or Faculty 3.
- Bad Takes are logged deterministically as `{ facultyId, reason, context, detail }`.
- Deterministic dialectic resolution succeeds when the take's Faculty value is at least the difficulty; failure logs `BAD_TAKE`. An optional puzzle penalty decrements Composure; a failed boss dialogue take costs Fortitude instead.

## Episode Architecture
- **Roles vs Cast**: Roles are semantic slots (`player`, `boss`, `rival`, `witness`, `culprit`, `redHerring`); Cast members are role stand-ins (`dutyOfficer`, `facilitiesManager`, `writerInResidence`, `registrarBursar`, plus fixed boss `headLibrarian`). The player is always `player`; the Head Librarian is always the boss. No source-cast names are used.
- **ShuffleEngine**: seeded per run with `mulberry32`; assigns shufflable cast to roles without duplicates, assigns faculty to shuffle-pool zones, orders zones, assigns tiers and resolves `truth.culpritCastId` from the role. Same definition and seed always produce the same EpisodeInstance.
- **Base plot skeleton**: entrance tutorial (get library card, establish the plot) → shuffled Upper/Lower zones (faculty-gang zones) → Head Librarian boss at the top → Forbidden Collections finale (rogue Consierge64 daemon + Necronomicon copy in Special Collections). Truth is authored against roles, not cast, so shuffling cast and zone order never breaks clue reachability or accusation validity.
- **Faculty ↔ zone ↔ gang mapping**: each zone uses a Faculty tied to a department and gang turf; this mapping drives encounter pools and the tone of each zone.
- **Dialogue slots**: dialogue is authored as mad-lib templates with `{slot}` placeholders (`player`, `boss`, `rival`, `witness`, `culprit`, `redHerring`, `daemonName`, `episodeTitle`, etc.) filled deterministically from the episode instance.
- **EncounterRegistry**: metadata-only kinds — `terminal`, `bureaucracy`, `buddy`, `strangeHappening`, `sillyGore`, `action`, `boss`.

## Zones & Gangs (7.7)
- The DarkLib interior is spread across multiple rooms/zones with bidirectional doors: Entrance (Reception / The Helpdesk), Main Stacks (Blunt Force / The Shelvers hub), Registry (Statute / The Bylaws), Periodicals & Microfilm (Forensics / The Microfilmers), Drama & AV (Auteur / The First Draft), Quiet Floor & Loans (Deadpan / The Overdues), plus the Head Librarian's Office (Statute) and Forbidden Collections / Special Collections (Paranoid Signal / The Silence) finale — both housed in the Stacks far end.
- ShuffleEngine assigns the four shuffle faculties (`bluntForce`, `deadpan`, `auteur`, `forensics`) one per room across the four gang rooms, and assigns each shuffle NPC role (`rival`/`witness`/`culprit`/`redHerring`) to one gang room; the Head Librarian stays in the Stacks.
- Every playable zone carries one deterministic encounter of a varied kind (`bureaucracy`, `buddy`, `strangeHappening`, `sillyGore`, `action`); boss/terminal/finale reuse DialogueFlow, PuzzleRuntime and the restricted-cabinet flow.
- Encounter success discovers the zone's clueOutput; failures cost Composure/Fortitude and log bad takes. Resolved encounters are tracked in `caseState.encountersResolved` and persisted via the save system.

## Consierge64
Two layers:
1. **Archive** — deterministic notebook: clues, items, links/recipes, case board, accusation builder, Composure/Fortitude/Faculties readout.
2. **Daemon** — optional generative assistant over the Archive only. It cannot see `caseState.truth`, undiscovered clues, or un-gated disclosures.

Deterministic-first: `ENABLE_GENERATIVE_AI=false` by default. The game is fully playable offline/template mode.

## Generative surfaces
- **NPC constrained dialogue**: request carries only allowed knowledge for current trust/clue/stage. Response must pass schema + allowed-ID + disclosure-gate verification; template fallback on failure.
- **Consierge64 daemon**: Archive-only Q&A, hypothesis critique, suggested enquiries, faculty-biased voice. No spoilers; no unseen clue citations.
- No raw player text in RemoteReporter by default.

## State summary
`GameState` extends with: `faculties`, `clues`, `hypotheses`, `terminal`, `caseState`, `fortitude`, `fortitudeMax`, `composureMax`, `character`.
Events: `clueDiscovered`, `clueLinked`, `hypothesisChanged`, `facultyChanged`, `facultyInterjection`, `terminalOpened`, `terminalModeChanged`, `terminalMessage`, `npcTrustChanged`, `npcDisclosure`, `dialogueStarted`, `dialogueEnded`, `accusationSubmitted`, `caseStageChanged`, `fortitudeChanged`, `composureMaxChanged`, `fainted`, `characterCreated`.

## Naming
Visible signage says DARKLIB. “Consierge64” is spelled exactly as the terminal daemon name. “Daemon” is used for both computer processes and possessed caricatures.