# TRANCHE 7.2 — Faculties, Method Drift, Dialectic Takes & Daemon Bias

## Goal
Bring the Faculty system to life deterministically: Method Drift progression, Editorial Calibrations, deterministic Dialectic takes with Bad Take / Continuity Flub logging, Daemon bias computation, Composure reframing in LivesOverlay, and Consierge64 STATUS additions. No LLM, no authored case content.

## Read first
- docs/MYSTERY-BIBLE.md
- docs/tranches/Tranche-7.0.md
- docs/tranches/Tranche-7.1.md
- docs/CHANGESET.md — 7.1

## 1. GameState progression extensions
- calibrations (default 0), facultyDrift map (all FACULTY_IDS = 0), badTakes [].
- Methods: getCalibrations, grantCalibrations(n), spendCalibration(facultyId) (fails at 0 or faculty max 3 or unknown), getFacultyDrift, setFacultyDrift, logBadTake, getBadTakes.
- Events: calibrationGranted { amount, total }, calibrationSpent { facultyId, remaining }, badTakeLogged { entry }.

## 2. MethodDrift (src/engine/mystery/MethodDrift.js)
- DRIFT_THRESHOLD = 3.
- recordFacultyUse(facultyId, { success }): increments drift; at threshold resets drift and raises faculty +1 if <3 (emits facultyChanged, facultyDrift raised:true); if already 3 emits facultyCaricature + logs CARICATURE_OVERREACH bad take (emits facultyDrift caricature:true). Returns { changed, facultyValue, driftPoints, raised, caricature }.
- applyCalibration(facultyId) delegates to gameState.spendCalibration.

## 3. Dialectic (src/engine/mystery/Dialectic.js)
- Deterministic take templates by context kind and facultyId.
- generateTakes(context, gameState, { max=3, facultyIds }) -> [{ facultyId, name, label, text, risk }] choosing top faculties by value (tie FACULTY_IDS order) unless facultyIds given.
- resolveTake(take, { difficulty=1, penalty=false }, eventBus, gameState): success = facultyValue >= difficulty; emits dialecticResolved; failure logs BAD_TAKE and if penalty decrements composure (lives).
- logContinuityFlub(reason, context, eventBus, gameState) logs bad take.

## 4. DaemonBias (src/engine/mystery/DaemonBias.js)
- getDaemonBias(gameState) -> { dominant[], weak[], toneFaculty, allEqual }.
- biasLine(bias) -> 'BALANCED' or 'DAEMON BIAS: <DOMINANT> / <WEAK>'.
- DeterministicTerminalDaemon optionally echoes biasTone if request.bias provided; default output unchanged.

## 5. UI reframing & Consierge64 STATUS
- LivesOverlay label 'LIVES:' -> 'COMPOSURE:'.
- Consierge64 STATUS adds DAEMON BIAS, CALIBRATIONS, BAD TAKES lines.

## 6. Tests & verification
- New tests: MethodDrift, Dialectic, DaemonBias, GameState progression; Consierge64 STATUS additions.
- All 145 existing tests green; lint 0.
- CHANGESET — Tranche 7.2; commit: feat: tranche 7.2 faculties, method drift, dialectic takes and daemon bias

## Out of scope
- Authored case content and interactions that call these systems (7.3), generative dialogue/daemon (7.4/7.5), graphical polish (parked), audio/post-processing.
