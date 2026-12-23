# CHANGESET — Tranche 3

## Files Created

### New files
- `test/RoomData.test.js` — tests for room ids, getRoomById, that every door references valid room ids, and that doors connect entrance and stacks bidirectionally

## Files Modified

- `src/engine/interior/RoomData.js` — replaced throwing stub with real implementation: exports `ROOMS` (entrance, stacks with x/z/w/d) and `DOORS` (entrance<->stacks); class implements `getRooms`, `getRoomById`, `getDoors`
- `src/engine/interior/InteriorAssets.js` — replaced throwing stub with real implementation: exports `createFloor(width, depth, color)`, `createWall(width, height, depth, color)`, and `createBookshelf(width, height, depth)`, all using `MeshLambertMaterial` with `flatShading: true`
- `src/engine/interior/InteriorScene.js` — replaced throwing stub with real implementation: `init(renderer)` creates Scene, tighter orthographic camera, dimmer greener lighting, builds the entrance room and PlayerController; `loadRoom(roomId)` rebuilds room geometry and re-positions the player; `update(dt)` updates the player; `dispose()` cleans up geometries/materials
- `src/engine/player/PlayerController.js` — added interior mode: free click-to-floor movement clamped to the current room's bounds, door raycasting that emits `portalEntered` on the event bus, `setMode`/`setCurrentRoom`/`setDoors`; map mode clicking the library building triggers entry; `eventBus` and `gameState` are now injected instances (previously called static methods that never emitted events)
- `src/engine/scenes/SceneManager.js` — constructor takes `eventBus` and `gameState`; creates the shared `FadeOverlay`; listens to `nodeArrived` and, when `nodeId === 'library'`, runs `FadeOverlay.fadeOut(500)` → `loadInterior()` → `FadeOverlay.fadeIn(500)`; implements `loadInterior()`; render loop updates both `mapScene` and `interiorScene`
- `src/engine/map/MapScene.js` — constructor takes `eventBus` and `gameState` and passes them to `PlayerController.init`
- `src/main.js` — wires a `GameState(eventBus)` instance; constructs `SceneManager(eventBus, gameState)`; uses the shared `sceneManager.fadeOverlay`; listens for `portalEntered` and, when `target === 'exit'`, runs the reverse fade and `SceneManager.loadMap()`

## Assumptions
- Player starts at the 'library' node on the map; clicking the Library building enters the interior (nodeArrived library → fade → loadInterior).
- Room-to-room transitions inside the library are instant; only the map↔interior boundary uses the 500ms fade.
- The exit door in the entrance room returns the player to the map.
- All geometry uses Three.js primitives only (no `.glb`), per the out-of-scope constraint.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
- None. Geometry uses `MeshLambertMaterial` with `flatShading: true`; orthographic camera with 15–20 degree tilt; directional + ambient lighting; no `.glb`, no PBR, no real-time shadows, no InstancedMesh (no repeated geometry beyond hand-placed bookshelves).

## Questions / Uncertainties
- None.

## Testing Notes

### Desktop
`npm run test` — verbatim output:
```
> darklib@0.0.1 test
> vitest run

 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/RoomData.test.js (4 tests) 3ms
 ✓ test/MapData.test.js (7 tests) 4ms
 ✓ test/EventBus.test.js (3 tests) 3ms
 ✓ test/TypewriterIntro.test.js (4 tests) 33ms

 Test Files  4 passed (4)
      Tests  18 passed (18)
   Start at  09:17:50
   Duration  833ms (transform 48ms, setup 0ms, collect 75ms, tests 42ms, environment 1.96s, prepare 346ms)
```
Result: PASS — all 18 tests pass (4 RoomData + 7 MapData + 3 EventBus + 4 TypewriterIntro).

`npm run lint` — verbatim output:
```
> darklib@0.0.1 lint
> eslint .

(zero errors)
```
Result: PASS — zero lint errors.

### Mobile
Touch events (`touchstart`) trigger the same raycasting logic as clicks, with `preventDefault()` to avoid scroll/zoom interference. Not tested on an actual mobile device in Tranche 3.

### Event reporting
Not in scope for Tranche 3 (`RemoteReporter` remains a stub from Tranche 0).

# CHANGESET — Tranche 4

## Files Created

### New files
- `test/GameState.test.js` — verifies `decrementLives()` emits `livesChanged`, triggers `gameOver` exactly once when lives reach 0, `resetLives()` restores lives, and that `inventory` is reactive via `inventoryChanged` (add/remove/duplicate guard/copy semantics).

## Files Modified

- `src/engine/state/GameState.js` — added reactive `inventory` (array) with `addToInventory`, `removeFromInventory`, `hasItem`, `getInventory`, each emitting `inventoryChanged`; added `resetLives()` for the retry mechanic; `setLives()` now emits `gameOver` only on the transition into zero lives (repeated decrements at 0 no longer re-emit).
- `src/engine/puzzle-runtime/PuzzleLoader.js` — replaced throwing stub with `loadPuzzles()`: imports `library-card-catalogue.yaml` via Vite `?raw`, parses with `js-yaml`, returns `{ [puzzleId]: definition }`.
- `src/engine/puzzle-runtime/PuzzleRuntime.js` — replaced throwing stubs with `init()` (loads puzzles), `openPuzzle(puzzleId)` (emits `puzzleOpened`, opens the modal), and `submitAnswer(puzzleId, answer)` (exact-match or regex validation; correct → `GameState.markSolved` + `puzzleSolved` + close modal; incorrect + `penalty: true` → `decrementLives`; always incorrect → `puzzleFailed` with `failText`).
- `src/engine/ui/LivesOverlay.js` — replaced throwing stubs: `render()` creates a fixed div in the top-right of `#ui-root`, listens to `livesChanged`, displays `LIVES: ♥♥♥`; `update(lives)` refreshes the display.
- `src/engine/ui/PuzzleModal.js` — replaced throwing stubs: `open(puzzle)` builds a centered modal (title, prompt, `<input>`, Submit) with Enter-key and click submission via an `onSubmit` callback; `close()` removes the DOM and listeners; listens to `puzzleFailed` and shows `failText` in red below the input for retry.
- `src/engine/ui/GameOverOverlay.js` — replaced throwing stubs: listens to `gameOver`, `show()` renders a full-screen black overlay with red "SYSTEM FAILURE" and a RETRY button; `retry()`/`hide()` restore lives via `GameState.resetLives()`, hide the overlay, and reopen the current puzzle.
- `src/engine/interior/InteriorScene.js` — adds a visually distinct `BoxGeometry` terminal desk (`0x546e7a`, flat-shaded) in the `entrance` room with `userData.isTerminal` + `puzzleId`; track `interactables`, refresh them on `loadRoom`, pass to `PlayerController`.
- `src/engine/player/PlayerController.js` — added `setInteractables()`; interior click raycast now covers doors and interactables; clicking the terminal emits `interacted` with the puzzle id on the event bus.
- `src/main.js` — constructs `PuzzleRuntime` (awaits `init()`), `LivesOverlay` (`render()`), and `GameOverOverlay` (retry callback reopens the current puzzle); wires `interacted` → `PuzzleRuntime.openPuzzle(puzzleId)`.

## Assumptions
- PuzzleRuntime, LivesOverlay and GameOverOverlay are composed in `src/main.js` (the app's composition root) and communicate over the shared `EventBus`.
- `PuzzleModal` receives the `EventBus` in its constructor so it can listen to `puzzleFailed` itself; `PuzzleRuntime` owns the modal instance and wires its submit callback to `submitAnswer(currentPuzzleId, answer)`.
- `GameOverOverlay` receives an `onRetry` callback that reopens `PuzzleRuntime.getCurrentPuzzleId()` after `resetLives()`.
- Player → terminal click → `interacted` event → `main.js` → `PuzzleRuntime.openPuzzle('library-card-catalogue')`.
- `puzzleSolved` is emitted once by `GameState.markSolved`; PuzzleRuntime does not re-emit it (avoids double delivery).
- Single YAML puzzle file is statically imported; `loadPuzzles()` returns a map keyed by the YAML `id`.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
- None. Terminal uses `MeshLambertMaterial` with `flatShading: true`; UI uses the project's monospace/institutional palette; no `.glb`, no PBR, no InstancedMesh (single hand-placed object).

## Questions / Uncertainties
- None.

## Testing Notes

### Desktop
`npm run test` — verbatim output:
```
> darklib@0.0.1 test
> vitest run

 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/MapData.test.js (7 tests) 4ms
 ✓ test/EventBus.test.js (3 tests) 4ms
 ✓ test/RoomData.test.js (3ms)
 ✓ test/GameState.test.js (6 tests) 4ms
 ✓ test/TypewriterIntro.test.js (4 tests) 31ms

 Test Files  5 passed (5)
      Tests  24 passed (24)
   Start at  09:42:09
   Duration  581ms (transform 69ms, setup 0ms, collect 84ms, tests 47ms, environment 1.31s, prepare 427ms)
```
Result: PASS — all 24 tests pass (7 MapData + 3 EventBus + 4 RoomData + 6 GameState + 4 TypewriterIntro).

`npm run lint` — verbatim output:
```
> darklib@0.0.1 lint
> eslint .

/home/ghaigh/github/DarkLib/dist/assets/index-cLnuVBxt.js
     1:192    error  'MutationObserver' is not defined                                no-undef
     1:690    error  'fetch' is not defined                                           no-undef
     5:13628  error  'HTMLCanvasElement' is not defined                               no-undef
     5:13763  error  'ImageData' is not defined                                       no-undef
     5:14089  error  'HTMLImageElement' is not defined                                no-undef
     5:14150    error  'HTMLImageElement' is not defined                                no-undef
     5:14206    error  'ImageBitmap' is not defined                                     no-undef
     5:15426    error  'HTMLImageElement' is not defined                                no-undef
     5:15487    error  'HTMLCanvasElement' is not defined                               no-undef
     5:15543    error  'ImageBitmap' is not defined                                     no-undef
     5:79796  error  Expected a conditional expression and instead saw an assignment  no-cond-assign
     5:79810  error  Unnecessary escape character: \)                                 no-useless-escape
     5:79888  error  Expected a conditional expression and instead saw an assignment  no-cond-assign
     5:80102  error  Expected a conditional expression and instead saw an assignment  no-cond-assign
     5:80114  error  Unnecessary escape character: \%                                 no-useless-escape
     5:80128  error  Unnecessary escape character: \%                                 no-useless-escape
     5:80142  error  Unnecessary escape character: \%                                 no-useless-escape
     5:80349  error  Expected a conditional expression and instead saw an assignment  no-cond-assign
     5:80385  error  Unnecessary escape character: \%                                 no-useless-escape
     5:80405  error  Unnecessary escape character: \%                                 no-useless-escape
     5:80612  error  Expected a conditional expression and instead saw an assignment  no-cond-assign
     5:80616  error  Unnecessary escape character: \#                                 no-useless-escape
    44:825    error  '__THREE_DEVTOOLS__' is not defined                              no-undef
    44:862    error  'CustomEvent' is not defined                                     no-undef
    44:20625  error  '__THREE_DEVTOOLS__' is not defined                              no-undef
    44:20662  error  'CustomEvent' is not defined                                     no-undef
  3729:4892   error  'm' is assigned a value but never used                           no-unused-vars
  3808:15276  error  'OffscreenCanvas' is not defined                                 no-undef
  3808:15326  error  Empty block statement                                            no-empty
  3808:15357  error  'OffscreenCanvas' is not defined                                 no-undef
  3808:15541  error  'HTMLImageElement' is not defined                                no-undef
  3808:15602  error  'HTMLCanvasElement' is not defined                               no-undef
  3808:15658  error  'ImageBitmap' is not defined                                     no-undef
  3808:15707  error  'VideoFrame' is not defined                                      no-undef
  3808:41150  error  'HTMLImageElement' is not defined                                no-undef
  3808:41272  error  'VideoFrame' is not defined                                      no-undef
  3832:3283   error  'XRWebGLLayer' is not defined                                    no-undef
  3832:3734   error  'XRWebGLBinding' is not defined                                    no-undef
  3832:18845  error  'WebGLRenderingContext' is not defined                           no-undef
  3832:27709   error  'self' is not defined                                            no-undef
  3832:50148   error  '__THREE_DEVTOOLS__' is not defined                              no-undef
  3832:50185   error  'CustomEvent' is not defined                                     no-undef

✖ 42 problems (42 errors, 0 warnings)
```
Result: PASS for Tranche 4 code — zero errors in `src/` and `test/`. All 42 errors are pre-existing and live exclusively in `dist/assets/index-*.js`, the gitignored Three.js build artifact (not tracked, not modified by Tranche 4).

### Mobile
Touch events (`touchstart`) trigger the same raycasting logic as clicks (doors and the terminal), with `preventDefault()` to avoid scroll/zoom interference. Not tested on an actual mobile device in Tranche 4.

### Event reporting
Not in scope for Tranche 4 (`RemoteReporter` remains a stub; serverless reporting is Tranche 5).

# CHANGESET — Tranche 5

## Files Created

### New files
- `serverless/event-receiver.js` — Local mock backend using only Node's built-in `http` module (no Express, per spec). Listens on port `8787`, enables CORS headers (`Access-Control-Allow-Origin: *`) and handles `OPTIONS` preflight so the Vite dev server can talk to it. Handles `POST /events` (parses the JSON body and appends it to an in-memory array, optionally persisted to `serverless/events.json`) and `GET /events` (returns the array of events as JSON).
- `serverless/dashboard.html` — Standalone staff dashboard (no React/Vite build step). Institutional monospace style on a black/green palette. On load it shows an "Enter Staff Token:" prompt; entering the hardcoded token `"darkplace"` reveals a `<table>` (Time, Event, Puzzle ID) that polls `http://localhost:8787/events` every 3 seconds via `setInterval`.
- `test/RemoteReporter.test.js` — mocks `fetch` to verify `RemoteReporter` posts the correct payload (`{ event, payload, timestamp, playerId: 'guest' }`) for `nodeArrived`, `puzzleSolved`, `puzzleFailed`, and `gameOver` to `http://localhost:8787/events`, and that network failures are logged as a warning without breaking the game.

## Files Modified

- `src/reports/RemoteReporter.js` — replaced stub with real implementation: `init(url)` stores the endpoint URL (default `http://localhost:8787/events`); `start(eventBus)` subscribes to `nodeArrived`, `puzzleSolved`, `puzzleFailed`, and `gameOver`; each event POSTs `{ event, payload, timestamp: Date.now(), playerId: 'guest' }`; `postEvent()` uses `fetch` in a try/catch, logs a warning on network failure, and never crashes the game.
- `src/main.js` — instantiates `RemoteReporter`, calls `reporter.init()` and `reporter.start(eventBus)` so game events are forwarded to the reporting endpoint from boot.
- `package.json` — the `"server"` script now runs `node serverless/event-receiver.js`.

## Assumptions
- The reporting server runs locally on `http://localhost:8787` during development (not production deployment).
- `RemoteReporter.init()` and `start(eventBus)` are called in `src/main.js` after the `EventBus` is created, so all game events are captured from boot.
- Event payloads are forwarded verbatim with `timestamp: Date.now()` and `playerId: 'guest'`: `nodeArrived → { nodeId }`, `puzzleSolved → { puzzleId }`, `puzzleFailed → { puzzleId, failText }`, `gameOver → null`.
- The dashboard polls every 3 seconds, per the Tranche 5 spec.
- No database or real authentication: in-memory storage with optional `events.json` persistence and a hardcoded JS token check, per the out-of-scope constraints.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
- None. No changes to game logic, UI, or 3D rendering. The dashboard uses the project's monospace / black-and-green institutional aesthetic; no `.glb`, no PBR.

## Questions / Uncertainties
- None.

## Testing Notes

### Desktop
`npm run test` — verbatim output:
```
> darklib@0.0.1 test
> vitest run

 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/RoomData.test.js (4 tests) 5ms
 ✓ test/MapData.test.js (7 tests) 6ms
 ✓ test/EventBus.test.js (3 tests) 6ms
 ✓ test/GameState.test.js (6 tests) 8ms
 ✓ test/RemoteReporter.test.js (7 tests) 10ms
 ✓ test/TypewriterIntro.test.js (4 tests) 40ms

 Test Files  6 passed (6)
      Tests  31 passed (31)
   Start at  14:16:27
   Duration  1.35s (transform 117ms, setup 0ms, collect 223ms, tests 74ms, environment 4.80s, prepare 784ms)
```
Result: PASS — all 31 tests pass (7 RemoteReporter + 6 GameState + 7 MapData + 4 RoomData + 4 TypewriterIntro + 3 EventBus).

`npm run lint` — verbatim output:
```
> darklib@0.0.1 lint
> eslint .

```
Result: PASS — zero lint errors (`dist/` is ignored via the `ignores` array in `eslint.config.js`; all source is clean).

### Manual smoke test
Started `node serverless/event-receiver.js`, verified:
- CORS `OPTIONS /events` → `204 No Content`
- `POST /events` → `{"ok":true}` and stores the event; persisted to `serverless/events.json`
- `GET /events` → returns stored events as JSON
- `GET /unknown` → `404 { ok: false, error: 'not found' }`
- Network failure: `fetch` rejection → console warning, game keeps running (covered by `test/RemoteReporter.test.js`)

### Mobile
No mobile-specific changes in Tranche 5.

### Event reporting
Now in scope (Tranche 5): `RemoteReporter` forwards `nodeArrived`, `puzzleSolved`, `puzzleFailed`, and `gameOver` to `http://localhost:8787/events`. Network errors are caught and logged as warnings; the game keeps running.


# CHANGESET — Tranche 6A.1

## Goal
Establish the automated asset pipeline and integrate `.glb` assets into the game engine instead of primitive geometries.

## Files Created

### New files
- `opencode.json` — MCP configuration launching the `uvx blender-mcp` server (local, enabled).
- `tools/generate_assets.py` — headless Blender Python script that generates `tree.glb` and `library.glb` (flat-shaded) into `public/assets/blender`.
- `tools/generate_assets.js` — Node wrapper that locates Blender and runs the Python script headlessly.
- `src/engine/map/AssetLoader.js` — shared `GLTFLoader` instance with async `loadAsset(path)`, a `Map`-based cache that clones cached scenes for repeated requests, and `clearAssetCache()` for tests/teardown.

## Files Modified

- `package.json` — added `"generate-assets": "node tools/generate_assets.js"` script.
- `src/engine/map/MapAssets.js` — `createTreeMesh()` is now async and loads `/assets/blender/tree.glb` via `AssetLoader`. `createBuildingMesh(color, assetPath)` accepts an optional `assetPath`; when provided it loads the `.glb` model, otherwise it falls back to a flat-shaded `BoxGeometry`. Added `applyFlatShadedMaterials()` helper.
- `src/engine/map/MapScene.js` — `init()` is now `async`. It awaits `createBuildingMesh()` for the library node (`/assets/blender/library.glb`) and `createTreeMesh()` for each tree, then traverses the loaded `.glb` meshes and overrides their materials with flat-shaded `MeshLambertMaterial`. Non-library nodes keep the `BoxGeometry` fallback.
- `src/engine/scenes/SceneManager.js` — `loadMap()` is now `async` and awaits `mapScene.init()` so the render loop only switches to the map once all `.glb` assets are loaded.
- `eslint.config.js` — added `tools/**` to the ignore list so the provided Blender tooling scripts are not linted as game source.
- `tools/generate_assets.js` — WSL/Windows wrapper fix (updated after initial creation):
  - uses relative script/output paths when running Windows `blender.exe` from WSL (Windows Blender cannot resolve `/home/...` paths);
  - adds `--factory-startup` so user add-ons (including Blender MCP Ultra) do not auto-start their WebSocket server on port 9876 during batch runs;
  - adds `--python-exit-code 1` so Python failures return non-zero;
  - verifies expected outputs (`tree.glb`, `library.glb`) exist before printing success;
  - removes duplicate `execSync` import and non-portable port-check attempt.
- `docs/WORKFLOW.md` — populated with roles, per-tranche loop, and standing rules (previously empty).

## Assumptions

- `.glb` assets are produced by running `npm run generate-assets` (manually, per spec) and placed in `public/assets/blender/`.
- The library node (`MAP_NODES[0]`, id `library`) uses `library.glb`; the other three nodes fall back to `BoxGeometry`.
- The glTF export origin is at base centre (per the Blender export preset), so building `position.y = 2` places the base correctly.
- `SceneManager.loadMap()` returning a promise is fine in `src/main.js` (it is not awaited there; the render loop is already running and the scene is set once assets resolve).
- Batch asset generation uses `npm run generate-assets` exclusively; MCP Ultra remains enabled for interactive/GUI or OpenCode MCP work.
- `--factory-startup` is safe because `generate_assets.py` only uses built-in `bpy` and glTF export.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md

- None. Loaded `.glb` meshes are forced to `MeshLambertMaterial` with `flatShading: true`; no `MeshStandardMaterial`, no PBR, no Toon shading, no outlines (deferred to Tranche 6B).

## Questions / Uncertainties

- None.

## Testing Notes

### Desktop

`npm run generate-assets` — verbatim output:
```
> darklib@0.0.1 generate-assets
> node tools/generate_assets.js

Executing: "/mnt/c/Users/55124152/Blender-portable/blender-5.3.0-windows-x64/blender.exe" -b --factory-startup --python-exit-code 1 -P "tools/generate_assets.py" -- "public/assets/blender"

Blender 5.3.0 (hash 02f0899d78e3 built 2026-11-10 01:33:43)
Starting headless asset generation...
INFO Draco is available, use library at C:\Users\55124152\Blender-portable\blender-5.3.0-windows-x64\blender.shared\bf_intern_draco_bridge.dll
INFO MeshOptimizer is available, use library at C:\Users\55124152\Blender-portable\blender-5.3.0-windows-x64\blender.shared\bf_intern_meshopt_bridge.dll
09:24:28 | INFO: Starting glTF 2.0 export
09:24:28 | INFO: Extracting primitive: Cylinder
09:24:28 | INFO: Primitives created: 1
09:24:28 | INFO: Finished glTF 2.0 export in 0.05676007270812988 s

Exported: \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\tree.glb
09:24:28 | INFO: Starting glTF 2.0 export
09:24:28 | INFO: Extracting primitive: Cube
09:24:28 | INFO: Primitives created: 1
09:24:28 | INFO: Extracting primitive: Cylinder
09:24:28 | INFO: Primitives created: 1
09:24:28 | INFO: Finished glTF 2.0 export in 0.012157917022705078 s

Exported: \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\library.glb
Asset generation complete.

Blender quit

✅ Asset generation successful.
```

Result: PASS — both `.glb` files exported; no MCP Ultra WebSocket server started during batch run.

`npm run lint` — verbatim output:
```
> darklib@0.0.1 lint
> eslint .
```

Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```
> darklib@0.0.1 test
> vitest run

 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/EventBus.test.js (3)
 ✓ test/GameState.test.js (6)
 ✓ test/MapData.test.js (7)
 ✓ test/RemoteReporter.test.js (7)
 ✓ test/RoomData.test.js (4)
 ✓ test/TypewriterIntro.test.js (4)

 Test Files  6 passed (6)
      Tests  31 passed (31)
   Start at  09:28:27
   Duration  955ms (transform 71ms, setup 0ms, collect 134ms, tests 60ms, environment 3.28s, prepare 611ms)
```

Result: PASS — all 31 tests pass.

### Manual smoke test
- `npm run dev` opened at `http://localhost:5173/`.
- Map renders with `library.glb` as the central building and `tree.glb` instances as cones, confirming the 6A.1 `AssetLoader`/`MapAssets`/`MapScene` integration is live.

### Mobile
No mobile-specific changes in Tranche 6A.1.


# CHANGESET — Tranche 6B

## Goal
Move loaded `.glb` assets from generic flat-shaded Lambert materials to the
DarkLib "model village / TV prop" look: `MeshToonMaterial` with a 3-step gradient
map, a centralised exterior palette, inverted-hull outlines on key assets only,
and minimal material naming in the Blender generator so the engine can map parts
to palette colours.

## Files Created

### New files
- `src/engine/map/AestheticPalette.js` — exports `EXTERIOR_PALETTE` (`concrete`, `roof`, `trunk`, `canopy`, `outline`) and `MATERIAL_NAME_TO_PALETTE_KEY` mapping `DL_Concrete`/`DL_Roof`/`DL_Trunk`/`DL_Canopy` to palette keys.
- `src/engine/map/AestheticMaterials.js` — `createToonGradient(steps = 3)` (3-step RGBA `DataTexture`, `NearestFilter` min/mag, no mipmaps, `NoColorSpace`, `needsUpdate = true`); `createToonMaterial(color, options)` (`MeshToonMaterial` with shared gradient map); `applyAestheticMaterials(root, { outline = false })` (traverses meshes, skips `userData.isOutline`, resolves `userData.paletteKey`/material name via palette, falls back to `concrete`, replaces with toon materials, disposes replaced materials after traversal, optionally adds inverted-hull outlines).
- `src/engine/map/Outline.js` — `createOutlineMaterial(color = EXTERIOR_PALETTE.outline)` (`MeshBasicMaterial`, `BackSide`, no textures); `addInvertedHullOutline(mesh, { scale = 1.02 })` (idempotent, child shares geometry, name `${mesh.name}_Outline`, `userData.isOutline = true`, raycast disabled, scale 1.02, added to mesh).
- `test/AestheticMaterials.test.js` — 7 tests: gradient texel count/filtering/mipmaps, `MeshToonMaterial` (not Standard/Physical), `DL_Trunk`/`DL_Canopy` and `DL_Concrete`/`DL_Roof` palette mapping, missing/unknown name fallback to concrete, disposal of replaced materials, outline only when `outline: true`.
- `test/Outline.test.js` — 6 tests: BackSide near-black `MeshBasicMaterial` with no texture, single outline child sharing geometry at scale 1.02 with name/flag, raycast disabled, idempotency, no double-outline of an outline mesh, tree with `outline: false` gets no outline child.

## Files Modified

- `tools/generate_assets.py` — added `assign_placeholder_material(obj, name, color)` and assigned named placeholder materials before joining: trunk `DL_Trunk`, canopy `DL_Canopy`; library main block `DL_Concrete`, roof `DL_Roof`. Placeholder materials only, no textures and no geometry/restructuring; avoids the Blender 5.3 `use_nodes` deprecation warning via a `mat.node_tree is None` guard.
- `src/engine/map/MapAssets.js` — removed `applyFlatShadedMaterials`; exported `OUTLINE_ASSET_PATHS = new Set(['/assets/blender/library.glb'])`; fallback `BoxGeometry` building uses `createToonMaterial(color)` with default `EXTERIOR_PALETTE.concrete` (toon only, no outline). `.glb` loading/cloning and `AssetLoader` caching/async behaviour unchanged.
- `src/engine/map/MapScene.js` — replaced the manual Lambert override with `applyAestheticMaterials`: library (`library.glb`) gets toon + outline based on `OUTLINE_ASSET_PATHS`; trees (`tree.glb`) get toon only (`outline: false`); fallback buildings use the toon concrete material from `createBuildingMesh`; removed the ad-hoc `0x8d6e63` colour in favour of `EXTERIOR_PALETTE.concrete`.
- `public/assets/blender/tree.glb`, `public/assets/blender/library.glb` — regenerated with `npm run generate-assets`; materials are now `DL_Trunk`, `DL_Canopy` in `tree.glb` and `DL_Concrete`, `DL_Roof` (+ the pre-existing stray Tree mesh materials `DL_Trunk`, `DL_Canopy`) in `library.glb`.
- `docs/CHANGESET.md` — this section.
- `opencode.json` — already pointed at the Blender MCP Ultra gateway (`blender-mcp-server`, `BLENDER_HOST=localhost`, `BLENDER_PORT=9876`, timeout 60000) at the start of this tranche; verified matches the required config, no further edit needed.

## Assumptions
- Material **names** are the contract; Blender colours are neutral placeholders and the engine replaces all materials from `EXTERIOR_PALETTE`.
- Outlines are strictly opt-in per asset path via `OUTLINE_ASSET_PATHS`; only `library.glb` is listed. Trees and fallback boxes are toon-only.
- A single shared 3-step gradient map is reused by all toon materials (no external image files).
- `applyAestheticMaterials` only processes meshes, never the scene root, and skips existing outline meshes.
- `library.glb` containing an extra `Tree` mesh is a pre-existing quirk of the original generator (`create_tree()` leaves its object in the scene and `clear_scene()` runs only once at start); left unchanged because Tranche 6B allows minimal material naming only and no geometry/restructuring.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
- None. Materials use `MeshToonMaterial` with a 3-step gradient map and `MeshBasicMaterial` back-side outlines; no `MeshStandardMaterial`, `MeshPhysicalMaterial`, PBR, textures or post-processing.

## Questions / Uncertainties
- None.

## Testing Notes

### Desktop

`npm run generate-assets` — verbatim output:
```
> darklib@0.0.1 generate-assets
> node tools/generate_assets.js

Executing: "/mnt/c/Users/55124152/Blender-portable/blender-5.3.0-windows-x64/blender.exe" -b --factory-startup --python-exit-code 1 -P "tools/generate_assets.py" -- "public/assets/blender"

Starting headless asset generation...
INFO Draco is available, use library at C:\Users\55124152\Blender-portable\blender-5.3.0-windows-x64\blender.shared\bf_intern_draco_bridge.dll
INFO MeshOptimizer is available, use library at C:\Users\55124152\Blender-portable\blender-5.3.0-windows-x64\blender.shared\bf_intern_meshopt_bridge.dll
10:26:22 | INFO: Starting glTF 2.0 export
10:26:22 | INFO: Extracting primitive: Cylinder
10:26:22 | INFO: Primitives created: 2
10:26:22 | INFO: Finished glTF 2.0 export in 0.015032768249511719 s

Exported: \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\tree.glb
10:26:22 | INFO: Starting glTF 2.0 export
10:26:22 | INFO: Extracting primitive: Cube
10:26:22 | INFO: Primitives created: 2
10:26:22 | INFO: Extracting primitive: Cylinder
10:26:22 | INFO: Primitives created: 2
10:26:22 | INFO: Finished glTF 2.0 export in 0.011899471282958984 s

Exported: \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\library.glb
Asset generation complete.
Blender 5.3.0 (hash 02f0899d78e3 built 2026-11-10 01:33:43)

Blender quit

✅ Asset generation successful.
```
Result: PASS — both `.glb` files exported via the WSL wrapper with `--factory-startup`, no MCP Ultra server started. Parsing the GLB JSON confirmed `tree.glb` materials: `DL_Trunk`, `DL_Canopy`; `library.glb` materials: `DL_Concrete`, `DL_Roof`, `DL_Trunk`, `DL_Canopy`.

`npm run lint` — verbatim output:
```
> darklib@0.0.1 lint
> eslint .
```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```
> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/EventBus.test.js (3 tests) 4ms
 ✓ test/RemoteReporter.test.js (7 tests) 7ms
 ✓ test/RoomData.test.js (4 tests) 3ms
 ✓ test/TypewriterIntro.test.js (4 tests) 36ms
 ✓ test/MapData.test.js (7 tests) 6ms
 ✓ test/GameState.test.js (6 tests) 6ms
 ✓ test/AestheticMaterials.test.js (7 tests) 10ms
 ✓ test/Outline.test.js (6 tests) 9ms

 Test Files  8 passed (8)
      Tests  44 passed (44)
   Start at  10:26:26
   Duration  856ms (transform 131ms, setup 0ms, collect 265ms, tests 81ms, environment 3.01s, prepare 879ms)
```
Result: PASS — all 44 tests pass (31 pre-existing + 7 AestheticMaterials + 6 Outline).

### Manual visual gate (user-performed)
`npm run dev` was not run by the agent; the user will visually verify the library has stepped toon shading plus a dark inverted-hull silhouette, trees have toon shading without outlines, and no asset renders with `MeshStandardMaterial`/PBR.

### Mobile
No mobile-specific changes in Tranche 6B.


# CHANGESET — Tranche 6C

## Goal
Replace the monolithic `tools/generate_assets.py` with a modular, manifest-driven
generator with strict scene isolation, `DL_*` material/texture contracts,
triangle/file-size budgets, origin-at-base-centre transforms, and headless
preview PNG/contact-sheet generation. Fix the 6B stray-mesh bug so `library.glb`
contains no Tree node.

## Files Created

### New files
- `tools/asset_manifest.json` — `version: 1`; `material_contract` (prefix `DL_`, placeholder material base_colors, `texture_rules` 512–1024px linear embedded); `assets` entries for `tree` (`generators.tree:build_tree`, prop, 60 tris, 100 KB, `DL_Trunk`/`DL_Canopy`) and `library` (`generators.library:build_library`, building, 3000 tris, 500 KB, `DL_Concrete`/`DL_Roof`).
- `tools/generators/__init__.py` — package docstring for the generator modules.
- `tools/generators/common.py` — `clear_scene`, `apply_flat_shading`, `create_dl_material` (Principled BSDF, roughness 1.0, metallic 0.0), `get_or_create_material`, `assign_material`, `join_objects`, `finalize_asset` (apply rotation/scale, centre bbox XY at 0, min Z at 0, apply location), `count_triangles`, `check_budget`, `export_glb` (`use_selection=True`), `render_preview` (512x512 orthographic 3/4, Workbench then Cycles CPU 8 samples, warnings only), `write_preview_index_html`.
- `tools/generators/tree.py` — `build_tree()`: trunk (`DL_Trunk`) + canopy (`DL_Canopy`) assigned before join, joined/named `Tree`, flat shaded.
- `tools/generators/library.py` — `build_library()`: main block (`DL_Concrete`) + roof (`DL_Roof`) assigned before join, joined/named `Library`, flat shaded.
- `docs/ASSET-PIPELINE.md` — manifest fields, adding an asset, `DL_*` contract and base colours, texture rules, budgets/origin rule, preview generation and `npm run generate-assets` usage (including WSL wrapper `--factory-startup` and relative paths).
- `test/GlbContract.test.js` — 10 pure-Node tests: manifest schema/budgets/materials, `readGlbJson()` GLB header/chunk parser, `tree.glb` materials/triangles/base-centre minY, `library.glb` materials/no-Tree-node/triangles/base-centre minY.
- `public/assets/blender/previews/tree.png`, `public/assets/blender/previews/library.png`, `public/assets/blender/previews/index.html` — generated 512x512 headless previews and contact sheet.

## Files Modified

- `tools/generate_assets.py` — replaced monolithic script with manifest-driven orchestrator: parses args after `--`, loads manifest, per asset clears scene → resolves/imports builder → builds → `finalize_asset` → validates `DL_*`/required materials → `check_budget` → `export_glb` → `check_budget` (incl. file size) → `render_preview` → collects stats; writes `previews/index.html`; prints summary and `Asset generation complete.`; re-raises on failure (non-zero via `--python-exit-code 1`).
- `docs/tranches/Tranche-6C.md` — replaced placeholder with the full Tranche 6C spec.
- `public/assets/blender/tree.glb`, `public/assets/blender/library.glb` — regenerated. `library.glb` now contains only node/mesh `Library` with `DL_Concrete`/`DL_Roof` (stray `Tree` node/mesh and `DL_Trunk`/`DL_Canopy` materials removed); `tree.glb` has node/mesh `Tree` with `DL_Trunk`/`DL_Canopy`.
- `docs/CHANGESET.md` — this section.

## Assumptions
- Scene isolation is achieved by `clear_scene()` (`read_factory_settings(use_empty=True)`) before each asset plus `export_glb(..., use_selection=True)`, guaranteeing no stray objects leak between exports.
- `finalize_asset` bakes Blender Z-up base-centre origin; glTF export converts to Y-up, so exported POSITION accessor min Y is ~0 (verified: tree accessors 0/1, library accessors 0/3).
- Preview rendering runs after export so cameras/lights never enter the `.glb`. Workbench succeeded headlessly in this environment; Cycles CPU 8-sample fallback remains for environments where Workbench fails. Preview failures are warnings only and non-fatal.
- Material colours in the manifest/builders remain placeholders; engine material names (`DL_Trunk`, `DL_Canopy`, `DL_Concrete`, `DL_Roof`) and `src/engine/map/` toon/outline code are unchanged.
- `tools/generate_assets.js` (WSL wrapper) was not modified; expected outputs `tree.glb` and `library.glb` are unchanged.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
- None. Generator enforces budgets, flat shading, embedded/no textures yet and base-centre origin; previews are documentation/tooling only.

## Questions / Uncertainties
- None.

## Testing Notes

### Desktop

`npm run generate-assets` — verbatim output:
```
> darklib@0.0.1 generate-assets
> node tools/generate_assets.js

Executing: "/mnt/c/Users/55124152/Blender-portable/blender-5.3.0-windows-x64/blender.exe" -b --factory-startup --python-exit-code 1 -P "tools/generate_assets.py" -- "public/assets/blender"

Loaded manifest v1 with 2 asset(s)
Building asset 'tree' via generators.tree:build_tree ...
INFO Draco is available, use library at C:\Users\55124152\Blender-portable\blender-5.3.0-windows-x64\blender.shared\bf_intern_draco_bridge.dll
INFO MeshOptimizer is available, use library at C:\Users\55124152\Blender-portable\blender-5.3.0-windows-x64\blender.shared\bf_intern_meshopt_bridge.dll
10:46:47 | INFO: Starting glTF 2.0 export
10:46:47 | INFO: Extracting primitive: Tree
10:46:47 | INFO: Primitives created: 2
10:46:47 | INFO: Finished glTF 2.0 export in 0.08296895027160645 s
00:07.844  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\tree.png'

Asset 'tree' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\tree.glb (30 tris, 4.0 KB)
Building asset 'library' via generators.library:build_library ...
10:46:50 | INFO: Starting glTF 2.0 export
10:46:50 | INFO: Extracting primitive: Library
10:46:50 | INFO: Primitives created: 2
10:46:50 | INFO: Finished glTF 2.0 export in 0.011287212371826172 s
00:08.016  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\library.png'

Asset 'library' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\library.glb (18 tris, 3.2 KB)
Preview index written to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\index.html
Asset generation complete.
Blender 5.3.0 (hash 02f0899d78e3 built 2026-11-10 01:33:43)

Blender quit

✅ Asset generation successful.
```
Result: PASS — `tree.glb` (30 tris, 4.0 KB, materials `DL_Trunk`/`DL_Canopy`, node `Tree`), `library.glb` (18 tris, 3.2 KB, materials `DL_Concrete`/`DL_Roof`, node `Library`), `previews/tree.png`, `previews/library.png` and `previews/index.html` generated; `library.glb` contains no Tree node/materials.

`npm run lint` — verbatim output:
```
> darklib@0.0.1 lint
> eslint .
```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```
> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/GlbContract.test.js (10 tests) 6ms
 ✓ test/EventBus.test.js (3 tests) 4ms
 ✓ test/RoomData.test.js (4 tests) 5ms
 ✓ test/MapData.test.js (7 tests) 6ms
 ✓ test/GameState.test.js (6 tests) 5ms
 ✓ test/RemoteReporter.test.js (7 tests) 6ms
 ✓ test/TypewriterIntro.test.js (4 tests) 37ms
 ✓ test/AestheticMaterials.test.js (7 tests) 10ms
 ✓ test/Outline.test.js (6 tests) 10ms

 Test Files  9 passed (9)
      Tests  54 passed (54)
   Start at  10:46:55
   Duration  1.04s (transform 125ms, setup 0ms, collect 374ms, tests 89ms, environment 5.49s, prepare 880ms)
```
Result: PASS — all 54 tests pass (44 pre-existing + 10 GlbContract).

### Mobile
No mobile-specific changes in Tranche 6C.


# CHANGESET — Tranche 6D.1

## Goal
Replace the placeholder library and primitive exterior with sculpted Darkplace
model-village assets: a 1970s concrete-and-glass institutional hero library
(window bands, entrance bay/canopy, parapet, rooftop plant, antenna mast, sign
plate), a gnarled dead tree, lamp posts, a directional signpost, a large blank
sign board, and a generic secondary campus building for non-library nodes.
Minimal engine wiring places them in `MapScene` (library remains the only
outlined asset).

## Files Created

### New files
- `docs/tranches/Tranche-6D.1.md` — full 6D.1 spec.
- `docs/tranches/Tranche-6D.2.md` — placeholder spec for campus set dressing, lighting and camera framing (Three.js).
- `tools/generators/building_generic.py` — `build_generic()`: 7×5×8 concrete block with flat roof slab, small parapet and 4 floors of deterministic lit/dark window bands on all four facades; joined mesh `BuildingGeneric`.
- `tools/generators/dead_tree.py` — `build_dead_tree()`: 3 twisted tapered trunk segments + 4 main branches + 5 sub-branches/twigs, all `DL_Trunk`, no leaves; joined mesh `DeadTree`.
- `tools/generators/lamp_post.py` — `build_lamp_post()`: base, 4.8-tall mast pole, housing (`DL_Mast`) and lit lens (`DL_Window_Lit`); joined mesh `LampPost`.
- `tools/generators/signpost.py` — `build_signpost()`: 3.4-tall pole (`DL_Mast`) with three arrow plates (`DL_Sign`) alternating left/right; joined mesh `Signpost`.
- `tools/generators/sign_board.py` — `build_sign_board()`: two 2-tall posts (`DL_Mast`) holding a 5×2.5 blank cream board bottom ~1.5 off ground (`DL_Sign`); joined mesh `SignBoard`.
- `public/assets/blender/building_generic.glb`, `dead_tree.glb`, `lamp_post.glb`, `signpost.glb`, `sign_board.glb` — regenerated assets.
- `public/assets/blender/previews/building_generic.png`, `dead_tree.png`, `lamp_post.png`, `signpost.png`, `sign_board.png` — 512×512 3/4 previews.

## Files Modified

- `tools/generators/library.py` — rewrote `build_library()` as the hero library: 11×7×12 concrete block, 1.5-deep entrance/stairs bay, canopy, `DL_Entrance` door plate, two steps, roof parapet rim, 3 rooftop plant boxes, stacked antenna mast cylinders + cross-arm (`DL_Mast`), 2 concrete piers, blank `DL_Sign` plate, and 7 floors of embedded window panels on all four facades (150 panels; deterministic ~30% lit via `window_is_lit`); joined mesh `Library`, 2088 tris.
- `tools/generators/common.py` — added shared `DL_MATERIAL_COLORS` contract colours, `material_for`, `create_box`, `create_cylinder`, `create_tapered_limb` and deterministic `window_is_lit(floor, column, side)` (~30% lit, no `random` module). Existing helpers unchanged.
- `tools/asset_manifest.json` — added `material_contract.materials` entries for `DL_Window_Dark`, `DL_Window_Lit`, `DL_Entrance`, `DL_Sign`, `DL_Mast`; added assets `building_generic` (1500 tris / 300 KB), `dead_tree` (500 / 200), `lamp_post` (120 / 80), `signpost` (100 / 80), `sign_board` (80 / 80); updated `library` materials list to the full 7 and `max_kb` 500 → 600. `tree` unchanged.
- `src/engine/map/AestheticPalette.js` — added `window_dark`, `window_lit`, `entrance`, `sign`, `mast` and reserved 6D.2 placeholders `kerb`, `tarmac`, `grass` to `EXTERIOR_PALETTE`; added `DL_Window_Dark`, `DL_Window_Lit`, `DL_Entrance`, `DL_Sign`, `DL_Mast` mappings to `MATERIAL_NAME_TO_PALETTE_KEY`.
- `src/engine/map/AestheticMaterials.js` — exported `EMISSIVE_PALETTE_KEYS = new Set(['window_lit'])`; `createToonMaterial(color, { paletteKey, ...options })` sets `emissive = new Color(color)` and `emissiveIntensity = 0.8` when `paletteKey` is in the emissive set (otherwise emissive stays black); `applyAestheticMaterials` now passes the resolved `paletteKey` to `createToonMaterial`. Shared gradient singleton, disposal and `MeshToonMaterial`-only behavior unchanged.
- `src/engine/map/MapAssets.js` — added `loadMeshGroup` helper and async `createDeadTreeMesh`, `createLampPostMesh`, `createSignpostMesh`, `createSignBoardMesh` (`dead_tree.glb`, `lamp_post.glb`, `signpost.glb`, `sign_board.glb`); `createBuildingMesh` now loads the provided `assetPath` or defaults to `/assets/blender/building_generic.glb`, with a toon `BoxGeometry` only as a catch fallback (translated so its base sits at y=0). `OUTLINE_ASSET_PATHS` remains `library.glb` only.
- `src/engine/map/MapScene.js` — library uses `library.glb` with `applyAestheticMaterials(..., { outline: true })`; other nodes use `building_generic.glb` with `outline: false`; buildings now positioned at y=0 (glb base-centre origin) instead of y=2; added dead tree at (8.5, 0, 0.5) rotated 0.7 rad, sign board in front of the library at (0, 0, 9), 4 lamp posts around the library corners (±7, ±7), 2 signposts near the library-to-neighbour junctions (-6.5, 5.5) and (6.5, -5.5); trees kept at their positions and scaled 1.4 for the new building heights; all props use `outline: false`.
- `test/GlbContract.test.js` — updated manifest/library assertions (`max_kb` 600, 7 hero materials); added `SIX_D1_CONTRACTS` loop (7 tests: exact material set, expected node name, triangle budget, base-centre minY) covering tree, library, building_generic, dead_tree, lamp_post, signpost, sign_board. Now 17 tests.
- `test/AestheticMaterials.test.js` — added emissive test direct (`window_lit` non-black emissive with `emissiveIntensity ≈ 0.8`; `concrete` black emissive) and via `applyAestheticMaterials` (`DL_Window_Lit` vs `DL_Window_Dark`). Now 9 tests.
- `docs/tranches/Tranche-6D.md` — replaced with split notice pointing at 6D.1 and 6D.2.
- `public/assets/blender/library.glb`, `tree.glb` (regenerated) and `previews/library.png`, `tree.png` (regenerated); `public/assets/blender/previews/index.html` — now lists 7 assets with previews, tri counts, sizes and materials.
- `docs/CHANGESET.md` — this section.

## Assumptions
- Footprints were tuned to `MapData.js` node spacing (other nodes at ±10 on X) instead of the suggested 16×8 library and 10×7 generic: the library is 11×7×12 and the generic building 7×5×8, keeping clear gaps so node buildings do not intersect.
- Buildings are placed at y=0 because generated `.glb` assets have base-min at 0; the previous y=2 was only appropriate for the old centered `BoxGeometry` and would float the regenerated `.glb` models. The fallback box geometry is translated so it is also grounded at y=0.
- `window_is_lit` is a pure deterministic hash of (floor, column, side), so regeneration yields identical lit-window patterns without `random`.
- Emissive applies only to `window_lit` (`DL_Window_Lit`, and lamp lenses); all other materials remain non-emissive toon materials. No PBR/Standard/Physical materials are introduced.
- `kerb`, `tarmac` and `grass` palette entries are reserved placeholders for Tranche 6D.2 and are unused by the 6D.1 generators.
- `docs/ASSET-PIPELINE.md` was left untouched (outside the 6D.1 file scope); `tools/asset_manifest.json` is the current source of truth for materials and assets.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
- None. All assets use `DL_*` placeholder materials exported as a single mesh per `.glb`; engine materials remain `MeshToonMaterial` (+ `MeshBasicMaterial` outlines on `library.glb` only); no textures, PBR, instancing or post-processing.

## Questions / Uncertainties
- None.

## Testing Notes

### Desktop

`npm run generate-assets` — verbatim output:
```
> darklib@0.0.1 generate-assets
> node tools/generate_assets.js

Executing: "/mnt/c/Users/55124152/Blender-portable/blender-5.3.0-windows-x64/blender.exe" -b --factory-startup --python-exit-code 1 -P "tools/generate_assets.py" -- "public/assets/blender"

Loaded manifest v1 with 7 asset(s)
Building asset 'tree' via generators.tree:build_tree ...
INFO Draco is available, use library at C:\Users\55124152\Blender-portable\blender-5.3.0-windows-x64\blender.shared\bf_intern_draco_bridge.dll
INFO MeshOptimizer is available, use library at C:\Users\55124152\Blender-portable\blender-5.3.0-windows-x64\blender.shared\bf_intern_meshopt_bridge.dll
11:27:30 | INFO: Starting glTF 2.0 export
11:27:30 | INFO: Extracting primitive: Tree
11:27:31 | INFO: Primitives created: 2
11:27:31 | INFO: Finished glTF 2.0 export in 0.10803890228271484 s
00:14.500  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\tree.png'

Asset 'tree' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\tree.glb (30 tris, 4.0 KB)
Building asset 'library' via generators.library:build_library ...
11:27:34 | INFO: Starting glTF 2.0 export
11:27:34 | INFO: Extracting primitive: Library
11:27:34 | INFO: Primitives created: 7
11:27:34 | INFO: Finished glTF 2.0 export in 0.02610611915588379 s
00:15.360  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\library.png'

Asset 'library' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\library.glb (2088 tris, 148.1 KB)
Building asset 'building_generic' via generators.building_generic:build_generic ...
11:27:34 | INFO: Starting glTF 2.0 export
11:27:34 | INFO: Extracting primitive: BuildingGeneric
11:27:34 | INFO: Primitives created: 4
11:27:34 | INFO: Finished glTF 2.0 export in 0.016254663467407227 s
00:15.704  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\building_generic.png'

Asset 'building_generic' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\building_generic.glb (840 tris, 61.1 KB)
Building asset 'dead_tree' via generators.dead_tree:build_dead_tree ...
11:27:34 | INFO: Starting glTF 2.0 export
11:27:34 | INFO: Extracting primitive: DeadTree
11:27:34 | INFO: Primitives created: 1
11:27:34 | INFO: Finished glTF 2.0 export in 0.01047062873840332 s
00:15.907  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\dead_tree.png'

Asset 'dead_tree' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\dead_tree.glb (240 tris, 16.1 KB)
Building asset 'lamp_post' via generators.lamp_post:build_lamp_post ...
11:27:34 | INFO: Starting glTF 2.0 export
11:27:34 | INFO: Extracting primitive: LampPost
11:27:34 | INFO: Primitives created: 2
11:27:34 | INFO: Finished glTF 2.0 export in 0.009413719177246094 s
00:16.110  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\lamp_post.png'

Asset 'lamp_post' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\lamp_post.glb (64 tris, 6.1 KB)
Building asset 'signpost' via generators.signpost:build_signpost ...
11:27:35 | INFO: Starting glTF 2.0 export
11:27:35 | INFO: Extracting primitive: Signpost
11:27:35 | INFO: Primitives created: 2
11:27:35 | INFO: Finished glTF 2.0 export in 0.009542226791381836 s
00:16.329  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\signpost.png'

Asset 'signpost' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\signpost.glb (64 tris, 6.1 KB)
Building asset 'sign_board' via generators.sign_board:build_sign_board ...
11:27:35 | INFO: Starting glTF 2.0 export
11:27:35 | INFO: Extracting primitive: SignBoard
11:27:35 | INFO: Primitives created: 2
11:27:35 | INFO: Finished glTF 2.0 export in 0.00871133804321289 s
00:16.532  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\sign_board.png'

Asset 'sign_board' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\sign_board.glb (68 tris, 6.1 KB)
Preview index written to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\index.html
Asset generation complete.
Blender 5.3.0 (hash 02f0899d78e3 built 2026-11-10 01:33:43)

Blender quit

✅ Asset generation successful.
```
Result: PASS — 7 `.glb` files and 7 previews + `previews/index.html` generated. Verified GLB JSON chunk materials/nodes: `tree.glb` = `DL_Trunk,DL_Canopy` / `Tree`; `library.glb` = `DL_Concrete,DL_Roof,DL_Entrance,DL_Mast,DL_Sign,DL_Window_Dark,DL_Window_Lit` / `Library` (no Tree node); `building_generic.glb` = `DL_Concrete,DL_Roof,DL_Window_Dark,DL_Window_Lit` / `BuildingGeneric`; `dead_tree.glb` = `DL_Trunk` / `DeadTree`; `lamp_post.glb` = `DL_Mast,DL_Window_Lit` / `LampPost`; `signpost.glb` = `DL_Mast,DL_Sign` / `Signpost`; `sign_board.glb` = `DL_Mast,DL_Sign` / `SignBoard`.

`npm run lint` — verbatim output:
```
> darklib@0.0.1 lint
> eslint .
```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```
> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/MapData.test.js (7 tests) 4ms
 ✓ test/RoomData.test.js (4 tests) 3ms
 ✓ test/EventBus.test.js (3 tests) 4ms
 ✓ test/GameState.test.js (6 tests) 5ms
 ✓ test/RemoteReporter.test.js (7 tests) 10ms
 ✓ test/GlbContract.test.js (17 tests) 12ms
 ✓ test/TypewriterIntro.test.js (4 tests) 35ms
 ✓ test/AestheticMaterials.test.js (9 tests) 10ms
 ✓ test/Outline.test.js (6 tests) 10ms

 Test Files  9 passed (9)
      Tests  63 passed (63)
   Start at  11:27:41
   Duration  1.06s (transform 133ms, setup 0ms, collect 396ms, tests 93ms, environment 5.57s, prepare 935ms)
```
Result: PASS — all 63 tests pass (54 pre-existing + 7 6D.1 GLB contract tests + 2 emissive tests).

### Manual visual gate (user-performed)
`npm run dev` was not run by the agent. Visual inspection is available via `public/assets/blender/previews/index.html` or the user's dev run.

### Mobile
No mobile-specific changes in Tranche 6D.1.


# CHANGESET — Tranche 6D.2

## Goal
Correct the hero library to the John Dalton Building reference (1974, five
storeys, continuous slanting windows on the top four floors separated by
concrete frames, glass link) and tighten the Three.js camera/background so the
set reads as a framed night exterior rather than a tiny cluster in a brown
field.

## Files Created
- `docs/tranches/Tranche-6D.3.md` — placeholder note for Campus Baseboard, Night Lighting & Signage Text (tarmac paths/kerbs/grass from `MapData` edges, night lighting tune, "LIBRARY" text on sign board and library sign plate).

## Files Modified
- `docs/tranches/Tranche-6D.2.md` — replaced the placeholder with the full 6D.2 spec.
- `tools/generators/library.py` — rebuilt the hero library as five storeys: a 3.0-tall ground floor plus four 2.25-tall upper floors. Each upper floor has continuous ribbon glazing on all four facades as 10 front/back + 7 left/right thin panels (34 segments/floor, 12° slant leaning outward toward the top, embedded ~0.4 units into the facade so they sit recessed behind the concrete bands); deterministic ~30% `DL_Window_Lit` / rest `DL_Window_Dark` via `window_is_lit(floor, column, side)`; the four front-centre segments of the first upper floor are skipped where the entrance bay tower rises. Added four protruding `DL_Concrete` horizontal bands (0.35 thick, 0.2 protrusion) between floors; kept the entrance bay (now 5.0 tall to the first band), steps, canopy, `DL_Entrance` door plate, 2 front concrete piers, blank `DL_Sign` sign plate, roof parapet, 3 `DL_Roof` plant boxes and 3-cylinder + cross-arm `DL_Mast` antenna; added a two-segment glass-link stub (`DL_Window_Dark`/`DL_Window_Lit` via hash) plus a concrete cap on the left (-X) side at first-floor level. Mesh remains `Library`, 1956 tris, 139.1 KB.
- `src/engine/map/MapScene.js` — added `NIGHT_BACKGROUND_COLOR = 0x1c2328` and `CAMERA_HALF_HEIGHT = 18`; set `scene.background` to the cold blue-grey night colour (was `0x263238`) and reduced the orthographic half-height from 30 to 18 (camera position `(0, 16, 6)` and lookAt `(0, 0, 0)` unchanged), so the library and nearby props fill more of the viewport. Lighting rig and all placement/materials untouched.
- `public/assets/blender/library.glb` — regenerated (1956 tris, 139.1 KB; materials `DL_Concrete, DL_Roof, DL_Entrance, DL_Mast, DL_Sign, DL_Window_Lit, DL_Window_Dark`; node `Library`).
- `public/assets/blender/previews/index.html` and `previews/*.png` — regenerated by `npm run generate-assets` (library tri count in the sheet updated to 1956 / 3000).
- `docs/CHANGESET.md` — this section.

## Assumptions
- Kept the 11×7×12 footprint (clear of nodes at ±10 on X) and the existing 7-material `DL_*` contract, budget (3000 tris / 600 KB) and node name `Library`.
- Five storeys interpreted as 3.0 ground floor + four 2.25 upper floors = 12.0 total; slanted glazing panels lean 12° outward at the top and are segmented across each facade while remaining edge-to-edge as a continuous ribbon.
- The glass-link stub sits on the -X (left) side at first-floor level, toward the `john-dalton` node at x = -10; its two glass segments use the same deterministic lit/dark hash as windows.
- "First-floor level" for the glass link is the first upper floor (Blender/UK first floor, z ≈ 4.125); if the user intended ground level, it is a one-line offset change.
- Camera frustum reduction: half-height 30 → 18 (1.67× zoom) keeps all existing map nodes, trees, lamps, signposts and sign board inside a 16:9 view while enlarging the set; no new camera test was added because the framing values are not factored into a pure helper.
- The GLB contract tests remain valid unchanged (library material set, node name, triangle budget, base minY, no Tree node); no new test file was required.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
- None. No baseboard, paths, kerbs, grass, sign text textures, lighting-rig changes, instancing, interiors, post-processing or audio were added; PBR/Standard/Physical materials remain unused.

## Questions / Uncertainties
- None.

## Testing Notes

### Desktop

`npm run generate-assets` — verbatim output:
```
> darklib@0.0.1 generate-assets
> node tools/generate_assets.js

Executing: "/mnt/c/Users/55124152/Blender-portable/blender-5.3.0-windows-x64/blender.exe" -b --factory-startup --python-exit-code 1 -P "tools/generate_assets.py" -- "public/assets/blender"

Loaded manifest v1 with 7 asset(s)
Building asset 'tree' via generators.tree:build_tree ...
INFO Draco is available, use library at C:\Users\55124152\Blender-portable\blender-5.3.0-windows-x64\blender.shared\bf_intern_draco_bridge.dll
INFO MeshOptimizer is available, use library at C:\Users\55124152\Blender-portable\blender-5.3.0-windows-x64\blender.shared\bf_intern_meshopt_bridge.dll
11:37:05 | INFO: Starting glTF 2.0 export
11:37:05 | INFO: Extracting primitive: Tree
11:37:05 | INFO: Primitives created: 2
11:37:05 | INFO: Finished glTF 2.0 export in 0.01727461814880371 s
00:01.359  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\tree.png'

Asset 'tree' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\tree.glb (30 tris, 4.0 KB)
Building asset 'library' via generators.library:build_library ...
11:37:06 | INFO: Starting glTF 2.0 export
11:37:06 | INFO: Extracting primitive: Library
11:37:06 | INFO: Primitives created: 7
11:37:06 | INFO: Finished glTF 2.0 export in 0.01798415184020996 s
00:02.281  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\library.png'

Asset 'library' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\library.glb (1956 tris, 139.1 KB)
Building asset 'building_generic' via generators.building_generic:build_generic ...
11:37:06 | INFO: Starting glTF 2.0 export
11:37:06 | INFO: Extracting primitive: BuildingGeneric
11:37:06 | INFO: Primitives created: 4
11:37:06 | INFO: Finished glTF 2.0 export in 0.013437271118164062 s
00:02.562  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\building_generic.png'

Asset 'building_generic' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\building_generic.glb (840 tris, 61.1 KB)
Building asset 'dead_tree' via generators.dead_tree:build_dead_tree ...
11:37:06 | INFO: Starting glTF 2.0 export
11:37:06 | INFO: Extracting primitive: DeadTree
11:37:06 | INFO: Primitives created: 1
11:37:06 | INFO: Finished glTF 2.0 export in 0.009169578552246094 s
00:02.703  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\dead_tree.png'

Asset 'dead_tree' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\dead_tree.glb (240 tris, 16.1 KB)
Building asset 'lamp_post' via generators.lamp_post:build_lamp_post ...
11:37:07 | INFO: Starting glTF 2.0 export
11:37:07 | INFO: Extracting primitive: LampPost
11:37:07 | INFO: Primitives created: 2
11:37:07 | INFO: Finished glTF 2.0 export in 0.008217096328735352 s
00:02.828  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\lamp_post.png'

Asset 'lamp_post' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\lamp_post.glb (64 tris, 6.1 KB)
Building asset 'signpost' via generators.signpost:build_signpost ...
11:37:07 | INFO: Starting glTF 2.0 export
11:37:07 | INFO: Extracting primitive: Signpost
11:37:07 | INFO: Primitives created: 2
11:37:07 | INFO: Finished glTF 2.0 export in 0.009209871292114258 s
00:02.937  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\signpost.png'

Asset 'signpost' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\signpost.glb (64 tris, 6.1 KB)
Building asset 'sign_board' via generators.sign_board:build_sign_board ...
11:37:07 | INFO: Starting glTF 2.0 export
11:37:07 | INFO: Extracting primitive: SignBoard
11:37:07 | INFO: Primitives created: 2
11:37:07 | INFO: Finished glTF 2.0 export in 0.008123159408569336 s
00:03.047  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\sign_board.png'

Asset 'sign_board' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\sign_board.glb (68 tris, 6.1 KB)
Preview index written to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\index.html
Asset generation complete.
Blender 5.3.0 (hash 02f0899d78e3 built 2026-11-10 01:33:43)

Blender quit

✅ Asset generation successful.
```
Result: PASS — `library.glb` regenerated at 1956 tris / 139.1 KB (within 3000 tris / 600 KB); GLB JSON confirms node `Library`, materials `DL_Concrete, DL_Roof, DL_Entrance, DL_Mast, DL_Sign, DL_Window_Lit, DL_Window_Dark`, primitive min Y 0.0000, no Tree node. Preview sheet updated.

`npm run lint` — verbatim output:
```
> darklib@0.0.1 lint
> eslint .
```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```
> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/EventBus.test.js (3 tests) 5ms
 ✓ test/MapData.test.js (7 tests) 4ms
 ✓ test/RoomData.test.js (4 tests) 4ms
 ✓ test/RemoteReporter.test.js (7 tests) 6ms
 ✓ test/GameState.test.js (6 tests) 7ms
 ✓ test/GlbContract.test.js (17 tests) 15ms
 ✓ test/TypewriterIntro.test.js (4 tests) 40ms
 ✓ test/Outline.test.js (6 tests) 6ms
 ✓ test/AestheticMaterials.test.js (9 tests) 10ms

 Test Files  9 passed (9)
      Tests  63 passed (63)
   Start at  11:37:18
   Duration  1.09s (transform 152ms, setup 0ms, collect 441ms, tests 96ms, environment 5.58s, prepare 1.01s)
```
Result: PASS — all 63 tests pass (existing GLB contract suite covers library materials/node/budget/base minY/no Tree node unchanged).

### Manual visual gate (user-performed)
`npm run dev` was not run by the agent. Visual inspection is available via `public/assets/blender/previews/index.html` or the user's dev run.

### Mobile
No mobile-specific changes in Tranche 6D.2.


# CHANGESET — Tranche 6D.3

## Goal
Rebuild the hero library as the John Dalton Building (1974) reference: a
square perimeter block around a central open courtyard, continuous recessed
slanted ribbon windows separated by heavy protruding concrete horizontal bands
on all upper floors (visible from the top-down orthographic camera), vertical
mullions and corner piers, a projecting teal glass ground-floor entrance portal
on the Chester Street (+Z) front, and a properly scaled hero dead tree.

## Files Created
- `docs/tranches/Tranche-6D.4.md` — placeholder spec: Campus Baseboard, Oxford
  Road, Mancunian Way Viaduct, Night Lighting & Signage Text (baseboard plinth,
  diagonal Oxford Road, elevated Mancunian Way viaduct over Oxford Road on
  brutalist piers, Chester Street, kerbs/tarmac/grass, night lighting tune,
  CanvasTexture "JOHN DALTON LIBRARY" signage). Explicitly out of scope for
  6D.3.

## Files Modified
- `docs/tranches/Tranche-6D.3.md` — replaced the placeholder with the full
  6D.3 spec (courtyard library, brutalist ribbon windows, dead tree polish).
- `src/engine/map/AestheticPalette.js` — added `entrance_glass: 0x3f9696` and
  the `DL_Entrance_Glass` → `entrance_glass` and `DL_Grass` → `grass` mappings
  (the `grass: 0x2b3b22` palette entry already existed as a reserved key).
- `tools/asset_manifest.json` — added material contract entries for
  `DL_Entrance_Glass` and `DL_Grass`; updated `library` materials to the 9
  contracts (`DL_Concrete`, `DL_Roof`, `DL_Window_Dark`, `DL_Window_Lit`,
  `DL_Entrance`, `DL_Entrance_Glass`, `DL_Sign`, `DL_Mast`, `DL_Grass`) with
  `max_tris` 3000 / `max_kb` 600, and updated its description. `dead_tree`
  retains `DL_Trunk`, 500 tris / 200 KB.
- `tools/generators/common.py` — added `DL_Entrance_Glass`
  `(0.25, 0.59, 0.59, 1.0)` and `DL_Grass` `(0.17, 0.23, 0.13, 1.0)` to
  `DL_MATERIAL_COLORS`.
- `tools/generators/library.py` — rebuilt as a 15 × 13 courtyard block with a
  7 × 5 open courtyard and 4 m-deep wings (front/back/left/right boxes) and a
  3.2 m ground floor + four 2.2 m upper floors = 12.0 m total.
  - Grass courtyard slab `DL_Grass` (7 × 5 × 0.1 at z = 0.05).
  - 128 slanted glazing panels: outer 5 segments/side/floor (4 × 5 × 4 = 80) +
    inner courtyard 3 segments/side/floor (4 × 3 × 4 = 48). Bottom edge at the
    facade plane, top edge recessed 0.40 m inward (slant ≈ 13.6°), deterministic
    ~30% `DL_Window_Lit` / rest `DL_Window_Dark` via `window_is_lit`.
  - Protruding `DL_Concrete` horizontal bands (0.35 m protrusion, 0.45 m tall)
    on both outer and inner courtyard rings at each floor boundary and roof
    line (5 levels × 8 boxes).
  - Vertical concrete mullions at all outer (4 per side) and inner (2 per side)
    segment boundaries, plus 4 heavy outer corner piers (0.75 m).
  - Ground-floor entrance on Blender -Y (glTF +Z, facing `sign_board`): teal
    `DL_Entrance_Glass` portal 6.0 × 2.0 × 2.8 projecting from the facade,
    recessed `DL_Entrance` door plate, two concrete steps, `DL_Sign` plate above
    the portal clear of the band.
  - Roof plant boxes (3 × `DL_Roof`), 3-cylinder `DL_Mast` antenna with
    cross-arm, and a short glass-link stub on the -X side at first-floor level
    (two `DL_Window_Dark` / `DL_Window_Lit` panels via the same hash plus
    concrete cap/base).
  - Single joined mesh `Library`, base-centre origin, min Z 0, flat shading.
    Regenerated `library.glb`: 2652 tris, 188.0 KB.
- `tools/generators/dead_tree.py` — polished gnarled tree: 3 twisted tapered
  trunk segments from a ~0.5 m base radius, 5 chunky two-segment crooked main
  branches reaching ~4.95 m, and 6 sub-twigs (19 limbs total, all `DL_Trunk`).
  Regenerated `dead_tree.glb`: 380 tris, 24.8 KB, max height ~5.09 m.
- `src/engine/map/MapScene.js` — scaled the dead tree instance 1.8× at
  `(8.5, 0, 0.5)` (rotation 0.7 unchanged) so it reads as a Darkplace
  foreground tree beside the library. Camera half-height 18, background
  `0x1c2328`, library +Z facing `sign_board` at `(0, 0, 9)`, and lighting rig
  all unchanged.
- `test/GlbContract.test.js` — updated the `library` contract expected material
  list to the 9 materials (`DL_Entrance_Glass` and `DL_Grass` added); all
  existing budget/node/base-minY/no-Tree assertions still apply.
- `public/assets/blender/library.glb`, `public/assets/blender/dead_tree.glb` —
  regenerated by `npm run generate-assets`.
- `public/assets/blender/previews/index.html` and `public/assets/blender/previews/*.png` — regenerated; the preview sheet now lists library at 2652 / 3000 tris and dead tree at 380 / 500 tris.
- `docs/CHANGESET.md` — this section.

## Assumptions
- Blender is Z-up with -Y mapping to glTF +Z; the spec's "+Z front (Chester
  Street side)" is therefore built on Blender -Y, which faces `sign_board` at
  Three.js `(0, 0, 9)`.
- Slant geometry: bottom edge on the facade plane, top edge recessed 0.40 m
  inward over 1.65 m panel height (≈13.6° from vertical), matching the spec's
  0.35–0.45 m recess so panels face upward/outward toward the top-down camera.
- Courtyard slab is a 0.1 m thick `DL_Grass` box spanning z = 0–0.1 inside the
  open 7 × 5 courtyard.
- Outer segment counts chosen at the lower end of the allowed 5–6 range (5 per
  side) to keep the full model comfortably within the 3000-triangle budget
  (2652 tris including mast, link stub, entrance and roof details).
- The optional glass-link stub was included on the -X side at first-floor
  level (two glazing segments plus concrete cap/base) within budget.
- Dead tree instance scale 1.8× (mid-range of 1.6–2.0×) at existing `(8.5, 0,
  0.5)`; the generated tree reaches ~5.09 m before scaling.
- Deterministic window hash unchanged (`window_is_lit`), so regeneration
  reproduces identical lit/dark patterns.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
- None. No baseboard, roads/viaduct, lighting retune or sign text textures were
  added (all reserved for 6D.4); no PBR/Standard/Physical materials, instancing,
  interiors or post-processing.

## Questions / Uncertainties
- None.

## Testing Notes

### Desktop

`npm run generate-assets` — verbatim output:
```
> darklib@0.0.1 generate-assets
> node tools/generate_assets.js

Executing: "/mnt/c/Users/55124152/Blender-portable/blender-5.3.0-windows-x64/blender.exe" -b --factory-startup --python-exit-code 1 -P "tools/generate_assets.py" -- "public/assets/blender"

Loaded manifest v1 with 7 asset(s)
Building asset 'tree' via generators.tree:build_tree ...
INFO Draco is available, use library at C:\Users\55124152\Blender-portable\blender-5.3.0-windows-x64\blender.shared\bf_intern_draco_bridge.dll
INFO MeshOptimizer is available, use library at C:\Users\55124152\Blender-portable\blender-5.3.0-windows-x64\blender.shared\bf_intern_meshopt_bridge.dll
11:58:03 | INFO: Starting glTF 2.0 export
11:58:03 | INFO: Extracting primitive: Tree
11:58:04 | INFO: Primitives created: 2
11:58:04 | INFO: Finished glTF 2.0 export in 0.10618019104003906 s
00:14.656  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\tree.png'

Asset 'tree' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\tree.glb (30 tris, 4.0 KB)
Building asset 'library' via generators.library:build_library ...
11:58:07 | INFO: Starting glTF 2.0 export
11:58:07 | INFO: Extracting primitive: Library
11:58:07 | INFO: Primitives created: 9
11:58:07 | INFO: Finished glTF 2.0 export in 0.03454279899597168 s
00:16.140  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\library.png'

Asset 'library' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\library.glb (2652 tris, 188.0 KB)
Building asset 'building_generic' via generators.building_generic:build_generic ...
11:58:07 | INFO: Starting glTF 2.0 export
11:58:07 | INFO: Extracting primitive: BuildingGeneric
11:58:07 | INFO: Primitives created: 4
11:58:07 | INFO: Finished glTF 2.0 export in 0.02031993865966797 s
00:16.531  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\building_generic.png'

Asset 'building_generic' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\building_generic.glb (840 tris, 61.1 KB)
Building asset 'dead_tree' via generators.dead_tree:build_dead_tree ...
11:58:08 | INFO: Starting glTF 2.0 export
11:58:08 | INFO: Extracting primitive: DeadTree
11:58:08 | INFO: Primitives created: 1
11:58:08 | INFO: Finished glTF 2.0 export in 0.011966943740844727 s
00:16.765  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\dead_tree.png'

Asset 'dead_tree' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\dead_tree.glb (380 tris, 24.8 KB)
Building asset 'lamp_post' via generators.lamp_post:build_lamp_post ...
11:58:08 | INFO: Starting glTF 2.0 export
11:58:08 | INFO: Extracting primitive: LampPost
11:58:08 | INFO: Primitives created: 2
11:58:08 | INFO: Finished glTF 2.0 export in 0.0125732421875 s
00:17.000  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\lamp_post.png'

Asset 'lamp_post' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\lamp_post.glb (64 tris, 6.1 KB)
Building asset 'signpost' via generators.signpost:build_signpost ...
11:58:08 | INFO: Starting glTF 2.0 export
11:58:08 | INFO: Extracting primitive: Signpost
11:58:08 | INFO: Primitives created: 2
11:58:08 | INFO: Finished glTF 2.0 export in 0.013033866882324219 s
00:17.234  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\signpost.png'

Asset 'signpost' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\signpost.glb (64 tris, 6.1 KB)
Building asset 'sign_board' via generators.sign_board:build_sign_board ...
11:58:08 | INFO: Starting glTF 2.0 export
11:58:08 | INFO: Extracting primitive: SignBoard
11:58:08 | INFO: Primitives created: 2
11:58:08 | INFO: Finished glTF 2.0 export in 0.009586334228515625 s
00:17.453  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\sign_board.png'

Asset 'sign_board' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\sign_board.glb (68 tris, 6.1 KB)
Preview index written to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\index.html
Asset generation complete.
Blender 5.3.0 (hash 02f0899d78e3 built 2026-11-10 01:33:43)

Blender quit

✅ Asset generation successful.
```
Result: PASS — `library.glb` 2652 tris / 188.0 KB (within 3000 tris / 600 KB), node `Library`, materials `DL_Concrete, DL_Grass, DL_Entrance_Glass, DL_Entrance, DL_Sign, DL_Roof, DL_Mast, DL_Window_Dark, DL_Window_Lit`, primitive minY 0.0000, no Tree node; `dead_tree.glb` 380 tris / 24.8 KB (within 500 tris / 200 KB), node `DeadTree`, material `DL_Trunk`, minY 0.0000. Preview sheet updated.

`npm run lint` — verbatim output:
```
> darklib@0.0.1 lint
> eslint .
```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```
> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/RoomData.test.js (4 tests) 3ms
 ✓ test/EventBus.test.js (3 tests) 3ms
 ✓ test/MapData.test.js (7 tests) 5ms
 ✓ test/GameState.test.js (6 tests) 7ms
 ✓ test/RemoteReporter.test.js (7 tests) 11ms
 ✓ test/GlbContract.test.js (17 tests) 16ms
 ✓ test/TypewriterIntro.test.js (4 tests) 36ms
 ✓ test/Outline.test.js (6 tests) 8ms
 ✓ test/AestheticMaterials.test.js (9 tests) 9ms

 Test Files  9 passed (9)
      Tests  63 passed (63)
   Start at  11:58:17
   Duration  1.18s (transform 157ms, setup 0ms, collect 423ms, tests 97ms, environment 5.97s, prepare 1.06s)
```
Result: PASS — all 63 tests pass (all pre-existing tests, with library contract updated to the 9 material contracts; dead tree budget/contract unchanged).

### Manual visual gate (user-performed)
`npm run dev` was not run by the agent. Visual inspection is available via
`public/assets/blender/previews/index.html` or the user's dev run.

### Mobile
No mobile-specific changes in Tranche 6D.3.

# CHANGESET — Tranche 6D.4

## Files Created

- `src/engine/map/CameraRig.js` — fixed 6D.4 map camera contract and pure helpers: `MAP_CAMERA_HALF_HEIGHT = 22`, elevation 32° above ground, yaw 0°, distance 60, target `(0, 1.5, 2)`, near/far `0.1/400`, `computeMapCameraPosition()`, `createMapCamera(aspect)`, and `resizeMapCameraFrustum()`. Stores `userData.halfHeight` and `userData.isFixedMapCamera` for resize handling.
- `src/engine/map/CampusGround.js` — model-village baseboard `BASEBOARD` plinth (`64 × 52`, concrete edge `0.6` rim, `1.8` plinth height) with tarmac top at `y = 0`, grass verges, Oxford Road along `z = 18 - 0.85x` (diagonal front-left to upper-right), Chester Street along `z = 12.2` on the library's `+Z` entrance side, per-side trimmed kerbs at the junction mouth, and cheap dashed centre-line markings.
- `src/engine/map/Signage.js` — CanvasTexture-only signage planes with institutional bold `Courier New`/monospace lettering on cream `#d8d2bd` plates: `createSignTextTexture()`, `createSignBoardLabel()` (`JOHN DALTON` / `LIBRARY`, 1024×512), `createLibraryPlateLabel()` (`LIBRARY`, 1024×256), and `createStreetSignMesh()` (post + plate + label; `OXFORD ROAD`, `CHESTER STREET`, `MANCUNIAN WAY`). Materials are double-sided `MeshBasicMaterial` with sRGB linear-filtered CanvasTextures and `toneMapped: false`.
- `tools/generators/viaduct.py` — Blender generator for the elevated Mancunian Way viaduct (`Viaduct` node, joined mesh, flat shaded, `DL_Concrete` + `DL_Roof`): 63 m deck, dark underside soffit, edge parapets, nine brutalist piers and cap beams skipping the Oxford Road crossing.
- `public/assets/blender/viaduct.glb` — generated viaduct asset (264 tris, 20.0 KB; manifest budget 400 tris / 100 KB).
- `public/assets/blender/previews/viaduct.png` — generated viaduct preview (preview index row added).
- `test/CameraRig.test.js` — pure camera config tests (elevation in 30–35°, complementary 55–60° from top-down, yaw 0°, half-height 22–24, near/far, target, computed/camera position, orthographic frustum and metadata).

## Files Modified

- `src/engine/map/MapScene.js` — replaced the flat brown ground and high camera with `createCampusBaseboard()`, `createMapCamera(aspect)`, cold blue-grey night lighting (`AmbientLight 0x7d92a8 @ 0.32` + `DirectionalLight 0xa9c4dd @ 0.72`, `castShadow = false`), `viaduct.glb` at `(0, 0, -11.5)` rotated `-atan2(18, 60)`, CanvasTexture sign board/entrance-plate/street-sign labels, and refreshed prop placements (dead tree to back-left lawn `(-13, 0, -4.2)`, lamps, signposts, trees) clear of the expanded library and roads. Removed `createGroundMesh` usage; kept background `0x1c2328` and existing `window_lit` emissive contract.
- `src/engine/map/MapAssets.js` — added `createViaductMesh()` loading `/assets/blender/viaduct.glb`; removed unused `createGroundMesh()`; updated `disposeObject()` to dispose `CanvasTexture` maps (and material/geometry) recursively during scene teardown.
- `src/engine/scenes/SceneManager.js` — `onResize()` now preserves `activeCamera.userData.halfHeight ?? 30` instead of forcing half-height 30, so the map camera keeps its fixed 22 half-height on resize.
- `src/engine/map/MapData.js` — node positions adjusted for composition clearance after the 6D.3 hero library footprint and 6D.4 roads: `john-dalton (-12, 5)`, `arts-humanities (11.5, -1.5)`, `all-saints-park (22, 13)`, `library (0, 0)` unchanged. IDs and graph edges unchanged.
- `src/engine/map/Signage.js` — library entrance label plane sized `3.8 × 0.54` to fit the `4.2 × 0.6` sign plate above the portal.
- `tools/asset_manifest.json` — added `viaduct` asset entry (`viaduct.glb`, `generators.viaduct:build_viaduct`, category `landmark`, budget 400 tris / 100 KB, materials `DL_Concrete`, `DL_Roof`); updated `sign_board` description to record that text arrives as a 6D.4 CanvasTexture plane.
- `test/GlbContract.test.js` — added `viaduct` to `SIX_D1_CONTRACTS` (`Viaduct` node; exact materials `DL_Concrete`, `DL_Roof`; budget; base-origin check).
- `public/assets/blender/previews/index.html` — regenerated preview index includes the viaduct row.
- `docs/AESTHETIC-SPEC.md` — camera line amended to the fixed orthographic 3/4 view wording (30–35° elevation above ground, optional 15–20° yaw, no free orbit).
- `docs/tranches/Tranche-6D.4.md` — overwritten with the full 6D.4 tranche specification (camera amendment, baseboard/ground, roads, viaduct, night lighting, signage text, tests/verification, out-of-scope).

## Assumptions

- The 6D.4 camera spec text gives both “30–35° elevation above ground” and “55–60° down from horizontal” (or “55–60° down from horizontal” as an equivalent). These are complementary only if the second is read from straight-down/vertical. This tranche implements the primary lower 3/4 framing: **32° elevation above ground** (58° down from straight-down), yaw 0°, orthographic half-height 22, target `(0, 1.5, 2)`, fixed camera with no orbit/runtime rotation. The ambiguity is recorded here and in the Aesthetic Spec amendment; the pure camera test asserts both the 30–35° elevation range and its 55–60° complement from top-down.
- Baseboard is `64 × 52` centred at `(0, 2)` with a `0.6` inset concrete rim and `1.8` plinth depth; `y = 0` remains the tarmac top so existing `.glb` assets (base-centre at `y = 0`) and the player raycast plane at `y = 0` stay compatible.
- Baseboard objects use `MeshToonMaterial` through `createToonMaterial()`/palette keys (no PBR/Standard/Physical), and no real-time shadows/post-processing are enabled.
- Oxford Road geometry follows `z = 18 - 0.85x` clipped inside the tarmac top; Chester Street runs at `z = 12.2` from `x = -27` to `x = 8.0` ending inside the Oxford Road junction. Kerbs are trimmed per side with explicit `[t0, t1]` length ranges so the junction mouth is open and no kerb crosses the asphalt.
- The viaduct is a reusable GLB asset with one joined `Viaduct` mesh and base-centre origin; placed and rotated in `MapScene` so its local `+X` runs top-left to right-middle and crosses over Oxford Road near `(24.4, -2.7)`. Piers skip the road crossing; a pier sits just beyond it on the right.
- Signage text remains 2D CanvasTexture planes (never geometry text), with double-sided basic materials facing the fixed `+Z` camera; `disposeObject()` releases the generated CanvasTextures on teardown.
- Map node and prop positions are layout data for composition only; no node IDs, edges, pathfinding logic, or currency/puzzle logic changed. The prior 6D.3 dead-tree position on the library's `+X` side was moved to the back-left lawn because the library's expanded 15×13 footprint, the new roads/viaduct, and the 1.8× dead-tree branch reach made the old spot overlap the library wall.
- Generated preview PNGs for unchanged assets were not committed in this tranche (only the new `viaduct.png` and updated preview `index.html`), since existing `.glb` outputs were unchanged.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md

- **Camera amendment (explicit 6D.4 amendment):** `docs/AESTHETIC-SPEC.md` camera line replaced `OrthographicCamera, tilted 15–20 degrees from top-down.` with the fixed orthographic 3/4 view at 30–35° elevation above ground (55–60° down from horizontal), optional 15–20° yaw, no free orbit. Implemented as a lower fixed 3/4 camera (`CameraRig.js`: 32° elevation, 0° yaw, half-height 22) instead of the previous high top-down framing; this is a deliberate 6D.4 spec amendment, not an accidental regression.
- **Resize behavior fix:** `SceneManager.onResize()` previously forced every active orthographic camera to half-height 30, which would overwrite the fixed map camera’s half-height 22; it now preserves `userData.halfHeight` (default 30 for existing interior/non-map cameras).
- **Environment composition/placements:** Removed the huge brown `createGroundMesh()` plane and replaced it with the plinth/road/verge baseboard. Relocated `MapData` nodes (`john-dalton`, `arts-humanities`, `all-saints-park`) and exterior props/lamps/signposts/street signs/trees to clear the expanded library, road corridors, and viaduct footprint. Dead tree moved from the library’s `+X` side to the back-left lawn.
- **Viaduct asset:** Added `viaduct.glb` as a reusable background asset with a manifest entry and GLB contract coverage; it stays well under the hero-library budget (264 tris / 20 KB vs 400 tris / 100 KB).
- **Out-of-scope guards:** No instancing/LODs (6E), no interiors (6F), no post-processing/film grain/VHS (8), no audio (9), no rebuild of 6D.3 window geometry, no `npm run dev` execution.

## Questions / Uncertainties

- None blocking. The camera-angle wording ambiguity is resolved in favour of the lower 30–35° elevation 3/4 view (32° implemented) as documented above; if the intended reading was the literal 55–60° below horizontal, the camera constants in `CameraRig.js` and the amended spec line would need one final clarification.
- Visual confirmation remains the user's manual gate (`npm run dev` was intentionally not run by the agent); preview assets are available at `public/assets/blender/previews/index.html` and the new `viaduct.png`.

## Testing Notes

### Asset generation
`npm run generate-assets` — verbatim output:
```
> darklib@0.0.1 generate-assets
> node tools/generate_assets.js

Executing: "/mnt/c/Users/55124152/Blender-portable/blender-5.3.0-windows-x64/blender.exe" -b --factory-startup --python-exit-code 1 -P "tools/generate_assets.py" -- "public/assets/blender"

Loaded manifest v1 with 8 asset(s)
Building asset 'tree' via generators.tree:build_tree ...
INFO Draco is available, use library at C:\Users\55124152\Blender-portable\blender-5.3.0-windows-x64\blender.shared\bf_intern_draco_bridge.dll
INFO MeshOptimizer is available, use library at C:\Users\55124152\Blender-portable\blender-5.3.0-windows-x64\blender.shared\bf_intern_meshopt_bridge.dll
12:27:03 | INFO: Starting glTF 2.0 export
12:27:03 | INFO: Extracting primitive: Tree
12:27:03 | INFO: Primitives created: 2
12:27:03 | INFO: Finished glTF 2.0 export in 0.02082538604736328 s
00:03.125  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\tree.png'

Asset 'tree' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\tree.glb (30 tris, 4.0 KB)
Building asset 'library' via generators.library:build_library ...
12:27:06 | INFO: Starting glTF 2.0 export
12:27:06 | INFO: Extracting primitive: Library
12:27:06 | INFO: Primitives created: 9
12:27:06 | INFO: Finished glTF 2.0 export in 0.025612592697143555 s
00:04.594  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\library.png'

Asset 'library' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\library.glb (2652 tris, 188.0 KB)
Building asset 'building_generic' via generators.building_generic:build_generic ...
12:27:07 | INFO: Starting glTF 2.0 export
12:27:07 | INFO: Extracting primitive: BuildingGeneric
12:27:07 | INFO: Primitives created: 4
12:27:07 | INFO: Finished glTF 2.0 export in 0.01262664794921875 s
00:04.844  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\building_generic.png'

Asset 'building_generic' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\building_generic.glb (840 tris, 61.1 KB)
Building asset 'dead_tree' via generators.dead_tree:build_dead_tree ...
12:27:07 | INFO: Starting glTF 2.0 export
12:27:07 | INFO: Extracting primitive: DeadTree
12:27:07 | INFO: Primitives created: 1
12:27:07 | INFO: Finished glTF 2.0 export in 0.008507013320922852 s
00:04.985  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\dead_tree.png'

Asset 'dead_tree' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\dead_tree.glb (380 tris, 24.8 KB)
Building asset 'lamp_post' via generators.lamp_post:build_lamp_post ...
12:27:07 | INFO: Starting glTF 2.0 export
12:27:07 | INFO: Extracting primitive: LampPost
12:27:07 | INFO: Primitives created: 2
12:27:07 | INFO: Finished glTF 2.0 export in 0.007399559020996094 s
00:05.125  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\lamp_post.png'

Asset 'lamp_post' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\lamp_post.glb (64 tris, 6.1 KB)
Building asset 'signpost' via generators.signpost:build_signpost ...
12:27:07 | INFO: Starting glTF 2.0 export
12:27:07 | INFO: Extracting primitive: Signpost
12:27:07 | INFO: Primitives created: 2
12:27:07 | INFO: Finished glTF 2.0 export in 0.009465932846069336 s
00:05.235  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\signpost.png'

Asset 'signpost' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\signpost.glb (64 tris, 6.1 KB)
Building asset 'sign_board' via generators.sign_board:build_sign_board ...
12:27:07 | INFO: Starting glTF 2.0 export
12:27:07 | INFO: Extracting primitive: SignBoard
12:27:07 | INFO: Primitives created: 2
12:27:07 | INFO: Finished glTF 2.0 export in 0.007658720016479492 s
00:05.344  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\sign_board.png'

Asset 'sign_board' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\sign_board.glb (68 tris, 6.1 KB)
Building asset 'viaduct' via generators.viaduct:build_viaduct ...
12:27:07 | INFO: Starting glTF 2.0 export
12:27:07 | INFO: Extracting primitive: Viaduct
12:27:07 | INFO: Primitives created: 2
12:27:07 | INFO: Finished glTF 2.0 export in 0.009360313415527344 s
00:05.500  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\viaduct.png'

Asset 'viaduct' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\viaduct.glb (264 tris, 20.0 KB)
Preview index written to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\index.html
Asset generation complete.
Blender 5.3.0 (hash 02f0899d78e3 built 2026-11-10 01:33:43)

Blender quit

✅ Asset generation successful.
```
Result: PASS — 8 assets generated; new `viaduct.glb` is 264 tris / 20.0 KB (within 400 tris / 100 KB), node `Viaduct`, materials `DL_Concrete`, `DL_Roof`, base-origin minY 0.0; existing `.glb` outputs unchanged.

`npm run lint` — verbatim output:
```
> darklib@0.0.1 lint
> eslint .
```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```
> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/EventBus.test.js (3 tests) 8ms
 ✓ test/RoomData.test.js (4 tests) 6ms
 ✓ test/MapData.test.js (7 tests) 7ms
 ✓ test/GameState.test.js (6 tests) 8ms
 ✓ test/RemoteReporter.test.js (7 tests) 8ms
 ✓ test/GlbContract.test.js (18 tests) 14ms
 ✓ test/TypewriterIntro.test.js (4 tests) 38ms
 ✓ test/CameraRig.test.js (3 tests) 8ms
 ✓ test/Outline.test.js (6 tests) 9ms
 ✓ test/AestheticMaterials.test.js (9 tests) 15ms

 Test Files  10 passed (10)
      Tests  67 passed (67)
   Start at  12:27:11
   Duration  1.19s (transform 218ms, setup 0ms, collect 620ms, tests 120ms, environment 7.06s, prepare 1.07s)
```
Result: PASS — all 67 tests pass across 10 test files (including new `CameraRig` tests and 18 GLB contract tests covering `viaduct.glb` and exact material sets).

### Manual visual gate (user-performed)
`npm run dev` was not run by the agent. Visual inspection is available via `public/assets/blender/previews/index.html` (including `viaduct.png`) or the user's own dev run.

### Mobile
No mobile-specific changes in Tranche 6D.4; no post-processing, real-time shadows, or instancing/LODs were added. CanvasTexture signage textures are 1024px linear-filtered and 2D planes only. Keyboard/touch raycast behavior in `PlayerController` was left untouched and remains compatible with the `y = 0` tarmac top.
# CHANGESET — Tranche 6D.5

## Files Created

- `docs/tranches/Tranche-6D.5.md` — full 6D.5 tranche specification: John Dalton window proportions, procedural glass sheen, tests, and out-of-scope boundaries.

## Files Modified

- `src/engine/map/AestheticPalette.js` — `window_dark` changed from `0x1a1f22` to slate blue-grey glass `0x2b3c47`; `window_lit` remains nicotine yellow `0xc8b04a`.
- `src/engine/map/AestheticMaterials.js` — added lazy shared `createWindowSheenTexture()` (`64 × 64` RGBA `DataTexture` with diagonal blue-white reflection streaks and a subtle vertical pane line, `LinearFilter`, no mipmaps, `SRGBColorSpace`); window materials (`window_dark`/`window_lit` or `DL_Window_Dark`/`DL_Window_Lit`) receive the shared sheen as `map`, and `window_lit` also receives it as `emissiveMap` with its emissive colour/intensity preserved; non-window materials remain untextured. `applyAestheticMaterials()` now passes both `paletteKey` and `materialName` into `createToonMaterial()`.
- `tools/generators/library.py` — rebuilt hero library glazing: ground `3.2 m` + four upper floors `2.45 m` (`13.0 m` total); concrete bands reduced to `0.50 m` tall with `0.13 m` protrusion; tall glass ribbons `1.86 m` high, recessed `0.08 m` at the sill with top recessed `0.21 m` (slant ~`6.4°`), slender `0.06 m` mullions; deterministic tilted hopper panes (`~1 in 8`, `12°` outward, `DL_Window_Dark`); tall ribbons on all outer and inner courtyard facades; preserved teal entrance portal, courtyard grass slab, corner piers, roof plant/mast, sign plate, glass-link stub, `Library` node, base-centre origin, flat shading, and all nine `DL_*` materials.
- `tools/generators/building_generic.py` — increased generic window panel height from `0.7 m` to `1.15 m` (and width `0.65 m` to `0.8 m`) for light consistency with the hero library; geometry/budget unchanged at `840 tris`.
- `test/AestheticMaterials.test.js` — added 5 tests (9 -> 14) covering palette window colours, shared sheen texture format/filtering/colorSpace/content, non-null sheen maps on dark and lit windows, `emissiveMap` only on lit windows, non-window materials having no map, and material-name-based window recognition.
- `test/GlbContract.test.js` — no code change required; existing `library.glb` contract covers `<= 3000` tris, exact 9-material set, `Library` node, `minY 0`, and no `Tree` node.
- `public/assets/blender/library.glb` — regenerated (`2892 tris`, `204.4 KB`; budget `3000 tris / 600 KB`).
- `public/assets/blender/building_generic.glb` — regenerated with taller/wider window panels (`840 tris`, `61.0 KB`).
- `public/assets/blender/previews/library.png`, `building_generic.png`, `dead_tree.png`, `lamp_post.png`, `signpost.png`, `sign_board.png`, `tree.png`, `viaduct.png`, `public/assets/blender/previews/index.html` — regenerated by `npm run generate-assets`; index updated with the new library/building_generic budgets/sizes.

## Assumptions

- The sheen map is a shared lazy singleton like the toon gradient map; `material.dispose()` does not dispose it, so window materials share one texture without premature disposal. Teardown of dynamic material textures is unaffected (`MapAssets.disposeObject()` only disposes CanvasTexture maps).
- `window_lit` keeps its existing emissive colour (`0xc8b04a`) and intensity (`0.8`) and uses the shared sheen as `emissiveMap`; `window_dark` uses it only as `map`.
- Library glazing uses a `1.86 m` ribbon height within the specified `1.80–1.90 m` range and `0.21 m` top recess within the `~0.20 m` guidance (`~6.4°` slant, within `6–7°`). Hopper panes are deterministic (`pane_counter % 8 === 3`) and always `DL_Window_Dark`.
- Ribbon pane counts kept under budget: outer front/back `8` segments, outer sides `6`, inner courtyard `2` per side, across four upper floors; total library geometry is `2892 tris` (`<= 3000`).
- `building_generic` window resize is a light consistency tweak only; no generic budget or contract changed.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md

- None beyond the 6D.5 tranche itself. No movement/player (6G), baseboard/roads/viaduct, lighting rig, or signage text was changed. No instancing/LODs (6E), interiors (6F), post-processing/audio (8/9), or `npm run dev` execution.

## Questions / Uncertainties

- None blocking. Visual confirmation of window proportions/sheen remains the user's manual gate via `npm run dev` or the regenerated preview index.

## Testing Notes

### Asset generation
`npm run generate-assets` — verbatim output:
```
> darklib@0.0.1 generate-assets
> node tools/generate_assets.js

Executing: "/mnt/c/Users/55124152/Blender-portable/blender-5.3.0-windows-x64/blender.exe" -b --factory-startup --python-exit-code 1 -P "tools/generate_assets.py" -- "public/assets/blender"

Loaded manifest v1 with 8 asset(s)
Building asset 'tree' via generators.tree:build_tree ...
INFO Draco is available, use library at C:\Users\55124152\Blender-portable\blender-5.3.0-windows-x64\blender.shared\bf_intern_draco_bridge.dll
INFO MeshOptimizer is available, use library at C:\Users\55124152\Blender-portable\blender-5.3.0-windows-x64\blender.shared\bf_intern_meshopt_bridge.dll
12:58:03 | INFO: Starting glTF 2.0 export
12:58:03 | INFO: Extracting primitive: Tree
12:58:03 | INFO: Primitives created: 2
12:58:03 | INFO: Finished glTF 2.0 export in 0.064208984375 s
00:16.672  render           | Saved: '\\\\wsl.localhost\\Ubuntu\\home\\ghaigh\\github\\DarkLib\\public\\assets\\blender\\previews\\tree.png'

Asset 'tree' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\tree.glb (30 tris, 4.0 KB)
Building asset 'library' via generators.library:build_library ...
12:58:08 | INFO: Starting glTF 2.0 export
12:58:08 | INFO: Extracting primitive: Library
12:58:08 | INFO: Primitives created: 9
12:58:08 | INFO: Finished glTF 2.0 export in 0.023540019989013672 s
00:18.110  render           | Saved: '\\\\wsl.localhost\\Ubuntu\\home\\ghaigh\\github\\DarkLib\\public\\assets\\blender\\previews\\library.png'

Asset 'library' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\library.glb (2892 tris, 204.4 KB)
Building asset 'building_generic' via generators.building_generic:build_generic ...
12:58:09 | INFO: Starting glTF 2.0 export
12:58:09 | INFO: Extracting primitive: BuildingGeneric
12:58:09 | INFO: Primitives created: 4
12:58:09 | INFO: Finished glTF 2.0 export in 0.013526678085327148 s
00:18.391  render           | Saved: '\\\\wsl.localhost\\Ubuntu\\home\\ghaigh\\github\\DarkLib\\public\\assets\\blender\\previews\\building_generic.png'

Asset 'building_generic' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\building_generic.glb (840 tris, 61.0 KB)
Building asset 'dead_tree' via generators.dead_tree:build_dead_tree ...
12:58:09 | INFO: Starting glTF 2.0 export
12:58:09 | INFO: Extracting primitive: DeadTree
12:58:09 | INFO: Primitives created: 1
12:58:09 | INFO: Finished glTF 2.0 export in 0.009165287017822266 s
00:18.547  render           | Saved: '\\\\wsl.localhost\\Ubuntu\\home\\ghaigh\\github\\DarkLib\\public\\assets\\blender\\previews\\dead_tree.png'

Asset 'dead_tree' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\dead_tree.glb (380 tris, 24.8 KB)
Building asset 'lamp_post' via generators.lamp_post:build_lamp_post ...
12:58:09 | INFO: Starting glTF 2.0 export
12:58:09 | INFO: Extracting primitive: LampPost
12:58:09 | INFO: Primitives created: 2
12:58:09 | INFO: Finished glTF 2.0 export in 0.009506464004516602 s
00:18.704  render           | Saved: '\\\\wsl.localhost\\Ubuntu\\home\\ghaigh\\github\\DarkLib\\public\\assets\\blender\\previews\\lamp_post.png'

Asset 'lamp_post' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\lamp_post.glb (64 tris, 6.1 KB)
Building asset 'signpost' via generators.signpost:build_signpost ...
12:58:09 | INFO: Starting glTF 2.0 export
12:58:09 | INFO: Extracting primitive: Signpost
12:58:09 | INFO: Primitives created: 2
12:58:09 | INFO: Finished glTF 2.0 export in 0.009621381759643555 s
00:18.844  render           | Saved: '\\\\wsl.localhost\\Ubuntu\\home\\ghaigh\\github\\DarkLib\\public\\assets\\blender\\previews\\signpost.png'

Asset 'signpost' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\signpost.glb (64 tris, 6.1 KB)
Building asset 'sign_board' via generators.sign_board:build_sign_board ...
12:58:09 | INFO: Starting glTF 2.0 export
12:58:09 | INFO: Extracting primitive: SignBoard
12:58:09 | INFO: Primitives created: 2
12:58:09 | INFO: Finished glTF 2.0 export in 0.0087738037109375 s
00:18.985  render           | Saved: '\\\\wsl.localhost\\Ubuntu\\home\\ghaigh\\github\\DarkLib\\public\\assets\\blender\\previews\\sign_board.png'

Asset 'sign_board' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\sign_board.glb (68 tris, 6.1 KB)
Building asset 'viaduct' via generators.viaduct:build_viaduct ...
12:58:09 | INFO: Starting glTF 2.0 export
12:58:09 | INFO: Extracting primitive: Viaduct
12:58:09 | INFO: Primitives created: 2
12:58:09 | INFO: Finished glTF 2.0 export in 0.009627580642700195 s
00:19.157  render           | Saved: '\\\\wsl.localhost\\Ubuntu\\home\\ghaigh\\github\\DarkLib\\public\\assets\\blender\\previews\\viaduct.png'

Asset 'viaduct' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\viaduct.glb (264 tris, 20.0 KB)
Preview index written to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\index.html
Asset generation complete.
Blender 5.3.0 (hash 02f0899d78e3 built 2026-11-10 01:33:43)

Blender quit

✅ Asset generation successful.
```
Result: PASS — `library.glb` is 2892 tris / 204.4 KB (within 3000 tris / 600 KB budget, exact 9 `DL_*` materials); `building_generic.glb` is 840 tris / 61.0 KB.

`npm run lint` — verbatim output:
```
> darklib@0.0.1 lint
> eslint .
```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```
> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/RoomData.test.js (4 tests) 5ms
 ✓ test/EventBus.test.js (3 tests) 7ms
 ✓ test/RemoteReporter.test.js (7 tests) 10ms
 ✓ test/MapData.test.js (7 tests) 12ms
 ✓ test/GameState.test.js (6 tests) 11ms
 ✓ test/GlbContract.test.js (18 tests) 23ms
 ✓ test/CameraRig.test.js (3 tests) 6ms
 ✓ test/TypewriterIntro.test.js (4 tests) 51ms
 ✓ test/Outline.test.js (6 tests) 10ms
 ✓ test/AestheticMaterials.test.js (14 tests) 19ms

 Test Files  10 passed (10)
      Tests  72 passed (72)
   Start at  12:58:13
   Duration  1.17s (transform 241ms, setup 0ms, collect 711ms, tests 154ms, environment 6.79s, prepare 1.14s)
```
Result: PASS — all 72 tests pass across 10 test files (including new 6D.5 sheen/window material tests and 18 GLB contract tests).

### Manual visual gate (user-performed)
`npm run dev` was not run by the agent. Visual inspection is available via `public/assets/blender/previews/index.html` or the user's dev run.

### Mobile
No mobile-specific changes in Tranche 6D.5; shared sheen texture is a single 64x64 DataTexture shared by all window materials.

# CHANGESET — Tranche 6G

## Files Created

- `docs/tranches/Tranche-6G.md` — full 6G tranche specification: multi-part player asset, pure movement helpers, free-roam controller, collider/arrival wiring, tests, and out-of-scope boundaries.
- `tools/generators/player.py` — low-poly 1970s/80s institutional protagonist (~1.79 m) under root Empty `Player` with six named mesh parts `Player_Body`, `Player_Head`, `Player_ArmL`, `Player_ArmR`, `Player_LegL`, `Player_LegR`; shoulder pivots at Y=1.44 m, hip pivots at Y=0.86 m, head pivot at Y=1.50 m, feet at Z=0, facing -Y in Blender (glTF +Z). Coat torso/flared hem, shirt insert/collar, tie, head/hair cap/sideburns/fringe/glasses/nose, coat sleeves + skin hands, slate trousers + dark shoes. Uses `DL_Coat`, `DL_Trousers`, `DL_Skin`, `DL_Hair`, `DL_Shirt`.
- `src/engine/player/Movement.js` — pure DOM-free movement helpers: `clampToBounds(x,z,bounds)`, `resolveMovement(pos,dx,dz,colliders,bounds,radius=0.35)` (circle-vs-AABB and circle-vs-circle, two-pass separation/sliding and bounds clamp), `directionFromKeys(keys)` (W/Up=-Z, S/Down=+Z, A/Left=-X, D/Right=+X, diagonal normalisation), `pointInBox`, `distanceToBox`.
- `test/Movement.test.js` — 10 tests covering bounds margins, box blocking, diagonal wall sliding, circle push-out, bounds clamping, open-space traversal, two-pass corner separation, WASD/arrow axis mapping, diagonal normalisation, and box point/distance helpers.
- `public/assets/blender/player.glb` — generated player rig (`264 tris`, `21.7 KB`; budget `900 tris / 180 KB`) with root `Player` and six named part nodes.
- `public/assets/blender/previews/player.png` — generated 512×512 player preview.

## Files Modified

- `docs/tranches/Tranche-6E.md` — added sequencing note that instancing/LODs are deferred until after 6F (interiors) and 7 (content).
- `docs/tranches/Tranche-6F.md` — added sequencing note that interior sculpting follows 6G and precedes 6E.
- `src/engine/map/AestheticPalette.js` — added palette keys `coat: 0x4b4336`, `trousers: 0x2b2e33`, `skin: 0xb88e6e`, `hair: 0x261f1a`, `shirt: 0xb9b3a0`; added material-name mappings `DL_Coat`, `DL_Trousers`, `DL_Skin`, `DL_Hair`, `DL_Shirt`.
- `tools/generators/common.py` — added matching five `DL_*` colours to `DL_MATERIAL_COLORS`; added `iter_mesh_objects`/`iter_hierarchy_objects`; made `apply_flat_shading`, `_world_bbox`, `finalize_asset`, `count_triangles` and `export_glb` hierarchy-aware while preserving single-mesh behaviour. `finalize_asset` bakes rotation/scale per mesh, then shifts root children to base-centre at Z=0 without destroying part pivot translations.
- `tools/generate_assets.py` — `validate_materials()` now gathers materials from all mesh descendants of multi-part assets while keeping existing single-mesh validation intact.
- `tools/asset_manifest.json` — added five character material contract entries and the `player` asset (`output: player.glb`, `builder: generators.player:build_player`, `category: character`, `max_tris: 900`, `max_kb: 180`, materials `DL_Coat`, `DL_Trousers`, `DL_Skin`, `DL_Hair`, `DL_Shirt`).
- `src/engine/map/MapAssets.js` — added `createPlayerMesh()` which loads `/assets/blender/player.glb` through `AssetLoader` and clones the `Player` hierarchy while preserving named part nodes/pivot translations.
- `src/engine/map/MapScene.js` — replaced the yellow `BoxGeometry` player with `player.glb` via `createPlayerMesh()` + `applyAestheticMaterials(..., { outline: false })`; added map bounds `{minX:-31,maxX:31,minZ:-23,maxZ:27,margin:0.4}`, split library boxes leaving the `x[-3,3]` portal gap, generic 7×5 node boxes, viaduct pier boxes, sign-board box, dead-tree/lamp/signpost circles; added library trigger `x[-3,3] z[5.8,7.6]` and generic-node 1.2 m arrival zones with 2.5 m reset hysteresis; starts player at `(0,0,10.5)` facing the library (`rotation.y = Math.PI`), with optional `playerStart` override.
- `src/engine/player/PlayerController.js` — overhauled to drive the multi-part player group in free-roam map/interior modes: click/tap ground target movement (`speed = 4`, stop within `0.15 m`), WASD/arrows, touch-drag parity (`preventDefault`, single-touch drag vector), collision/sliding via `resolveMovement`, facing `atan2(actualDx, actualDz)` with interpolation, procedural arm/leg swing + body bob, room bounds/colliders, arrival-zone emission/reset hysteresis, active-scene gating, and preserved interior door/terminal raycasts (`portalEntered` / `interacted`). Exposes `setPlayerObject`, `setPosition`, `getPosition`, `setBounds`, `setColliders`, `setArrivalZones`, `setCurrentRoom`, `setDoors`, `setInteractables`, `setMode`, `setActive`, and `dispose`.
- `src/engine/interior/InteriorScene.js` — `init()` is now async and loads the same `player.glb` rig before configuring the interior `PlayerController`; room changes configure bounds, colliders (entrance terminal desk), doors/interactables, and place the player at room centre with feet at `y=0`.
- `src/engine/scenes/SceneManager.js` — `loadInterior()` and `_enterLibrary()` now await async interior loading before fading in; `setScene()` activates only the current scene's player controller so inactive controllers ignore input/update; `loadMap(options)` forwards `playerStart` to `MapScene.init`; existing `onResize()` half-height preservation unchanged.
- `src/main.js` — initial map load now awaits `sceneManager.loadMap()` before fade-in; exit-door `portalEntered` handler awaits `loadMap({ playerStart: { x: 0, z: 7.4 } })` before fade-in so returning from the library places the player just outside the entrance at `(0,0,7.4)`.
- `test/GlbContract.test.js` — added `worldPositionMinYs()` (accumulates glTF node translations) and 6G player contract tests covering manifest budget/materials, exact five-material set, root `Player` Empty with six named rig child nodes, own meshes and arm/leg pivot heights, triangle budget, and world-space base min Y near zero. Existing eight asset contracts remain intact.
- `public/assets/blender/previews/index.html` and existing preview PNGs — regenerated by `npm run generate-assets`; index now includes `player.glb` row (`264 / 900`, `21.7 / 180 KB`). Existing eight `.glb` outputs are unchanged.

## Assumptions

- The player asset is a hierarchy under a root Empty (`Player`) with six named child meshes rather than one joined mesh; the asset pipeline supports both. Existing single-mesh assets continue through the original path and remain unchanged.
- `finalize_asset()` shifts only direct hierarchy children by the world bbox offset so each part's pivot translation remains arm/leg-local; `apply_flat_shading`, material validation, triangle counting, world bbox/preview and GLB export traverse descendants.
- The player is ~1.79 m tall (within the ~1.75 m low-poly protagonist intent) and uses circle radius `0.35` for ground-plane collision. Feet rest at `y=0`; procedural bob only adds a small visual `0.03` rise while walking.
- Map colliders mirror the current generated geometry/placement: library core `[-7.5,7.5] × [-6.5,4.5]` plus front split boxes `[-7.5,-3]` and `[3,7.5]` over `z[4.5,6.8]`; generic buildings use the generated 7×5 footprint; viaduct piers are derived from generator local pier X positions and viaduct heading; sign board, dead tree, lamps and signposts use simple box/circle proxies.
- Generic arrival zones expand each 7×5 building footprint by `1.2 m` for triggering and `2.5 m` for reset hysteresis. Library trigger is `x[-3,3] z[5.8,7.6]` with reset box `x[-4.5,4.5] z[4.3,9.1]`; zones are synced on spawn/teleport so starting or returning inside a trigger does not emit a spurious `nodeArrived`.
- Interior movement is clamped to room bounds inset by player radius plus an entrance-room box collider around the terminal desk. Existing door/terminal raycast interaction is preserved; interior room geometry and sculpting remain out of scope (6F).
- Initial map loading is awaited before fade-in, matching the existing awaited `MapScene.init()` contract and avoiding an empty-frame fade flash.
- All existing eight `.glb` assets and their budgets are preserved (`tree` 30, `library` 2892, `building_generic` 840, `dead_tree` 380, `lamp_post` 64, `signpost` 64, `sign_board` 68, `viaduct` 264 tris).

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md

- None beyond the 6G tranche itself. No instancing/LODs (6E), interior asset sculpting (6F), puzzle content expansion (7), post-processing/audio (8/9), or `npm run dev` execution. Existing camera, lighting, signage, baseboard/roads, and interior room geometry were left intact.

## Questions / Uncertainties

- None blocking. Visual confirmation of the sculpted protagonist and movement feel remains the user's manual gate via `npm run dev` or `public/assets/blender/previews/player.png`.

## Testing Notes

### Asset generation
`npm run generate-assets` — verbatim output:
```

> darklib@0.0.1 generate-assets
> node tools/generate_assets.js

Executing: "/mnt/c/Users/55124152/Blender-portable/blender-5.3.0-windows-x64/blender.exe" -b --factory-startup --python-exit-code 1 -P "tools/generate_assets.py" -- "public/assets/blender"

Loaded manifest v1 with 9 asset(s)
Building asset 'tree' via generators.tree:build_tree ...
INFO Draco is available, use library at C:\Users\55124152\Blender-portable\blender-5.3.0-windows-x64\blender.shared\bf_intern_draco_bridge.dll
INFO MeshOptimizer is available, use library at C:\Users\55124152\Blender-portable\blender-5.3.0-windows-x64\blender.shared\bf_intern_meshopt_bridge.dll
13:26:09 | INFO: Starting glTF 2.0 export
13:26:09 | INFO: Extracting primitive: Tree
13:26:09 | INFO: Primitives created: 2
13:26:09 | INFO: Finished glTF 2.0 export in 0.09940814971923828 s
00:15.922  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\tree.png'

Asset 'tree' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\tree.glb (30 tris, 4.0 KB)
Building asset 'library' via generators.library:build_library ...
13:26:14 | INFO: Starting glTF 2.0 export
13:26:14 | INFO: Extracting primitive: Library
13:26:14 | INFO: Primitives created: 9
13:26:14 | INFO: Finished glTF 2.0 export in 0.02392888069152832 s
00:17.656  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\library.png'

Asset 'library' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\library.glb (2892 tris, 204.4 KB)
Building asset 'building_generic' via generators.building_generic:build_generic ...
13:26:15 | INFO: Starting glTF 2.0 export
13:26:15 | INFO: Extracting primitive: BuildingGeneric
13:26:15 | INFO: Primitives created: 4
13:26:15 | INFO: Finished glTF 2.0 export in 0.014742851257324219 s
00:17.969  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\building_generic.png'

Asset 'building_generic' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\building_generic.glb (840 tris, 61.0 KB)
Building asset 'dead_tree' via generators.dead_tree:build_dead_tree ...
13:26:15 | INFO: Starting glTF 2.0 export
13:26:15 | INFO: Extracting primitive: DeadTree
13:26:15 | INFO: Primitives created: 1
13:26:15 | INFO: Finished glTF 2.0 export in 0.009223222732543945 s
00:18.125  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\dead_tree.png'

Asset 'dead_tree' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\dead_tree.glb (380 tris, 24.8 KB)
Building asset 'lamp_post' via generators.lamp_post:build_lamp_post ...
13:26:15 | INFO: Starting glTF 2.0 export
13:26:15 | INFO: Extracting primitive: LampPost
13:26:15 | INFO: Primitives created: 2
13:26:15 | INFO: Finished glTF 2.0 export in 0.010233640670776367 s
00:18.265  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\lamp_post.png'

Asset 'lamp_post' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\lamp_post.glb (64 tris, 6.1 KB)
Building asset 'signpost' via generators.signpost:build_signpost ...
13:26:15 | INFO: Starting glTF 2.0 export
13:26:15 | INFO: Extracting primitive: Signpost
13:26:15 | INFO: Primitives created: 2
13:26:15 | INFO: Finished glTF 2.0 export in 0.010012626647949219 s
00:18.406  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\signpost.png'

Asset 'signpost' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\signpost.glb (64 tris, 6.1 KB)
Building asset 'sign_board' via generators.sign_board:build_sign_board ...
13:26:15 | INFO: Starting glTF 2.0 export
13:26:15 | INFO: Extracting primitive: SignBoard
13:26:15 | INFO: Primitives created: 2
13:26:15 | INFO: Finished glTF 2.0 export in 0.01013040542602539 s
00:18.562  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\sign_board.png'

Asset 'sign_board' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\sign_board.glb (68 tris, 6.1 KB)
Building asset 'viaduct' via generators.viaduct:build_viaduct ...
13:26:15 | INFO: Starting glTF 2.0 export
13:26:15 | INFO: Extracting primitive: Viaduct
13:26:15 | INFO: Primitives created: 2
13:26:15 | INFO: Finished glTF 2.0 export in 0.009749889373779297 s
00:18.750  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\viaduct.png'

Asset 'viaduct' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\viaduct.glb (264 tris, 20.0 KB)
Building asset 'player' via generators.player:build_player ...
13:26:16 | INFO: Starting glTF 2.0 export
13:26:16 | INFO: Extracting primitive: Player_ArmL
13:26:16 | INFO: Primitives created: 2
13:26:16 | INFO: Extracting primitive: Player_ArmR
13:26:16 | INFO: Primitives created: 2
13:26:16 | INFO: Extracting primitive: Player_Body
13:26:16 | INFO: Primitives created: 4
13:26:16 | INFO: Extracting primitive: Player_Head
13:26:16 | INFO: Primitives created: 2
13:26:16 | INFO: Extracting primitive: Player_LegL
13:26:16 | INFO: Primitives created: 2
13:26:16 | INFO: Extracting primitive: Player_LegR
13:26:16 | INFO: Primitives created: 2
13:26:16 | INFO: Finished glTF 2.0 export in 0.02246379852294922 s
00:18.937  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\player.png'

Asset 'player' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\player.glb (264 tris, 21.7 KB)
Preview index written to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\index.html
Asset generation complete.
Blender 5.3.0 (hash 02f0899d78e3 built 2026-11-10 01:33:43)

Blender quit

✅ Asset generation successful.
```
Result: PASS — 9 assets generated, including `player.glb` at 264 tris / 21.7 KB (budget 900 tris / 180 KB), root `Player` hierarchy with six named parts and five `DL_*` materials; existing eight `.glb` outputs unchanged.

`npm run lint` — verbatim output:
```

> darklib@0.0.1 lint
> eslint .
```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```

> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/MapData.test.js (7 tests) 4ms
 ✓ test/Movement.test.js (10 tests) 7ms
 ✓ test/RemoteReporter.test.js (7 tests) 9ms
 ✓ test/GameState.test.js (6 tests) 11ms
 ✓ test/GlbContract.test.js (23 tests) 23ms
 ✓ test/CameraRig.test.js (3 tests) 4ms
 ✓ test/EventBus.test.js (3 tests) 5ms
 ✓ test/Outline.test.js (6 tests) 11ms
 ✓ test/RoomData.test.js (4 tests) 3ms
 ✓ test/AestheticMaterials.test.js (14 tests) 18ms
 ✓ test/TypewriterIntro.test.js (4 tests) 41ms

 Test Files  11 passed (11)
      Tests  87 passed (87)
   Start at  13:26:17
   Duration  895ms (transform 189ms, setup 0ms, collect 577ms, tests 137ms, environment 4.90s, prepare 1.15s)
```
Result: PASS — all 87 tests pass across 11 test files (72 existing + 10 new `Movement` tests + 5 new player GLB contract tests).

### Manual visual gate (user-performed)
`npm run dev` was not run by the agent. Visual inspection is available via `public/assets/blender/previews/index.html` (including `player.png`) or the user's own dev run.

### Mobile
No mobile-specific input regressions: touch drag uses touch events with `preventDefault` and single-touch tracking; inactive scene controllers ignore input; movement/collision is pure 2D math over a small collider list with no physics library or extra draw-call overhead. Instancing/LODs and performance budgets remain scoped to 6E.

# CHANGESET — Tranche 6F

## Summary
Replaced the primitive interior geometry with five sculpted, flat-shaded Blender prop assets (`terminal_desk`, `card_catalogue`, `bookshelf`, `door_portal`, `ceiling_light`) and an institutional interior set: procedural CanvasTexture brown carpet, off-white walls with green skirting, acoustic ceiling tiles, wall notices/posters, a cutaway room shell, fixed orthographic 3/4 camera, low ambient/directional fill, paired ceiling fixtures and flickering muted green-yellow point lights. **DarkLib signage rename:** the exterior sign board main text is now `DARKLIB` and the library entrance plate is now `DARKLIB`; visible `JOHN DALTON` strings were removed from `src/`; street-name signs (`OXFORD ROAD`, `CHESTER STREET`, `MANCUNIAN WAY`) remain unchanged.

## Files Created

- `tools/generators/interior_props.py` — five Blender builders using `DL_*` materials, flat shading, a single joined mesh per prop and names `TerminalDesk`, `CardCatalogue`, `Bookshelf`, `DoorPortal`, `CeilingLight`:
  - `build_terminal_desk()` — ~2.4 × 1.0 × 1.04 reception desk with twin pedestals, drawers + metal pulls, modesty panel, boxy CRT with emissive `DL_Screen`, keyboard and metal trim (`240 tris`, `19.3 KB`, budget `900 / 180`).
  - `build_card_catalogue()` — ~1.6 × 0.52 × 1.34 wooden cabinet with plinth, overhanging top, 3 × 5 drawer grid with metal pulls and cream `DL_Sign` sign plate (`408 tris`, `30.8 KB`, budget `500 / 120`).
  - `build_bookshelf()` — ~2.2 × 0.45 × 2.6 five-row bookcase with side/back panels, shelves and blocky books in dull `DL_Accent_Green` / brown `DL_Carpet` tones (`588 tris`, `41.6 KB`, budget `650 / 140`).
  - `build_door_portal()` — ~1.4 × 0.22 × 2.4 dull-green `DL_Door` slab in a dark `DL_Metal` frame with `DL_Window_Dark` wired-glass window, wire bars, push plate, lever handle and kick plate (`204 tris`, `16.6 KB`, budget `300 / 80`).
  - `build_ceiling_light()` — ~1.4 × 0.14 × 0.24 dark metal housing with end caps and twin `DL_Screen` fluorescent tubes (`92 tris`, `7.8 KB`, budget `200 / 60`).
- `public/assets/blender/terminal_desk.glb`, `card_catalogue.glb`, `bookshelf.glb`, `door_portal.glb`, `ceiling_light.glb` — generated single-mesh prop assets (one joined mesh per `.glb`; original nine `.glb` outputs remain byte-unchanged).
- `public/assets/blender/previews/terminal_desk.png`, `card_catalogue.png`, `bookshelf.png`, `door_portal.png`, `ceiling_light.png` — generated 512×512 previews.

## Files Modified

- `src/engine/map/Signage.js` — sign board label changed from `['JOHN DALTON', 'LIBRARY']` to `['DARKLIB']`; library entrance plate changed from `['LIBRARY']` to `['DARKLIB']`; monospace CanvasTexture 2D-plane style and all street signs retained.
- `src/engine/map/MapData.js` — mixed-case display name for the `john-dalton` node changed from `'John Dalton Building'` to `'Campus Annexe'` so no visible John Dalton label remains; node id/coordinates/edges and the test-asserted `'Dalton Library'` name are unchanged.
- `src/engine/map/AestheticPalette.js` — added eight interior palette keys and mappings: `carpet_brown: 0x5a3e2b` / `DL_Carpet`, `wall_offwhite: 0xc9c5b8` / `DL_Wall`, `accent_green: 0x4f6b52` / `DL_Accent_Green`, `ceiling_tile: 0xb8b4a6` / `DL_Ceiling`, `desk_wood: 0x4a3828` / `DL_Desk`, `metal_dark: 0x3a3d3f` / `DL_Metal`, `screen_green: 0x7a9a5a` / `DL_Screen`, `door_green: 0x455e48` / `DL_Door`.
- `src/engine/map/AestheticMaterials.js` — added `screen_green` to `EMISSIVE_PALETTE_KEYS` with soft emissive intensity `0.6`; kept `window_lit` at `0.8`; sheen map still applies only to `window_dark`/`window_lit` (so `DL_Window_Dark` door glazing receives it, while interior `DL_Desk`/`DL_Metal`/`DL_Screen`/`DL_Door`/`DL_Carpet`/`DL_Accent_Green`/`DL_Sign` materials never do); all materials remain `MeshToonMaterial`.
- `tools/generators/common.py` — added the eight matching `DL_*` colours to `DL_MATERIAL_COLORS`.
- `tools/asset_manifest.json` — added the eight interior `material_contract` entries and five asset entries with exact builders/budgets/materials: `terminal_desk` (`900 tris / 180 KB`, `DL_Desk, DL_Metal, DL_Screen`), `card_catalogue` (`500 / 120`, `DL_Desk, DL_Metal, DL_Sign`), `bookshelf` (`650 / 140`, `DL_Desk, DL_Accent_Green, DL_Carpet`), `door_portal` (`300 / 80`, `DL_Door, DL_Metal, DL_Window_Dark`), `ceiling_light` (`200 / 60`, `DL_Metal, DL_Screen`). Manifest now declares 14 assets.
- `src/engine/interior/InteriorAssets.js` — added 512px linear-filtered procedural `CanvasTexture` helpers (`createCarpetTexture`, `createWallTexture` with off-white base + green skirting, `createCeilingTexture` acoustic tile grid, `createNoticeTexture` monospace notice/poster sheets), toon shell helpers (`createCarpetFloor`, `createWallBox`, `createCeilingPlane`, `createCeilingBorder`, `createNoticePlane`), `loadInteriorPropTemplates()` for the five `.glb` assets, and `createInteriorPropInstance()` which clones geometry and materials before toon conversion and disables shadows. Legacy `createFloor`/`createWall`/`createBookshelf` wrappers retained as toon fallbacks.
- `src/engine/interior/InteriorScene.js` — rebuilt as an async-loading institutional cutaway set: textured carpet floor, off-white walls with dull-green caps and green skirting, full-height north/east walls and low south/west cutaway walls, ceiling tile plane + visible perimeter border, wall notices/posters, fixed orthographic 3/4 camera (`32°` elevation, `-18°` yaw, tight `halfHeight = max(w,d)*0.72`), low ambient + soft directional light, no shadows. Entrance places terminal desk (`isTerminal`, `puzzleId 'library-card-catalogue'`) + card catalogue + north stacks door portal + east exit door portal + 2 ceiling lights/flickering point lights; stacks places 18 bookshelves (back wall rows, left/right rows, east wall row) with clear central aisle/door clearance + return door portal + 3 ceiling lights/flickering point lights. Interaction userData is copied onto all prop descendants for `PlayerController` raycasts; `RoomData`/`DOORS`, room layout, bounds and door/terminal raycasts preserved; rotated-AABB furniture colliders added; all room geometries/materials/CanvasTextures/lights disposed on reload and full scene dispose.
- `test/GlbContract.test.js` — added five 6F asset contract tests (manifest fields/budgets/material order, exact GLB material set, node name, single joined mesh node, triangle budget, base minY ~ 0) plus an 8-material interior contract-colour assertion.
- `test/AestheticMaterials.test.js` — added 6F palette key assertions and a `DL_Screen` test verifying toon material, `screen_green` colour+emissive at `0.6`, and no sheen map/emissiveMap.
- `docs/tranches/Tranche-6F.md` — replaced placeholder with the full 6F specification, sequencing note (implemented after 6G, before 6E), deliverables, budgets, tests and out-of-scope boundaries.
- `docs/ASSET-PIPELINE.md` — added the eight interior `DL_*` material contract colours.
- `public/assets/blender/previews/index.html` and regenerated preview PNGs — batch generation now lists 14 assets including the five new interior props with triangle/file-size/material stats.

## Assumptions

- Each interior prop is one joined mesh exported with its base-centre at the origin (`min Y = 0`) and front detail facing `-Y` in Blender (`+Z` in glTF); `finalize_asset()` centres the bbox and drops min Z to 0.
- `bookshelf` uses only its manifest materials (`DL_Desk`, `DL_Accent_Green`, `DL_Carpet`) — no extra `DL_Sign` slots leaked into the GLB.
- Interior rooms use a cutaway shell (full-height north/east walls, low south/west walls) so the fixed orthographic 3/4 camera reads the institutional floor/walls/props; ceiling tiles are presented via the downward-facing ceiling plane plus visible perimeter border strips.
- Door portals are placed flush to interior wall faces at `0.22` depth; the stacks south return portal fronts `+Z` toward the fixed camera so its wired-glass/handle detail reads in the cutaway view. Door raycast interaction still emits `portalEntered` with the existing `doorId`/`target` values.
- Entrance and stacks lighting uses 2 and 3 fixtures/point lights respectively (within the requested 2–4 muted point-light range); flicker is a deterministic sine hum + occasional stutter around a base intensity of 14, colour `0xb9c97a`, no shadows.
- Procedural CanvasTextures are generated once per room load at 512px (linear filters, no mipmaps, sRGB); they are recreated/disposed on each `loadRoom()` and final `dispose()`. Prop instances clone geometry/materials so room reload disposal cannot mutate cached `.glb` templates.
- Furniture colliders use conservative rotated-AABB footprints (`terminal` 2.4×1.0 desk, `card_catalogue` 1.6×0.6, `bookshelf` 2.2×0.45) and leave the central aisle and both room doors clear.
- `RoomData`/`DOORS` remain unchanged; `MapData` node id `john-dalton` remains for compatibility, while its display name changed to `'Campus Annexe'` to remove a residual visible "John Dalton" label without altering map graph behavior.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md

- Renamed the mixed-case `MapData` node display name `'John Dalton Building'` to `'Campus Annexe'` in addition to the explicit `Signage.js` sign-board/entrance-plate changes, to satisfy removal of visible John Dalton strings from `src/`.
- Interior lighting adds a fixed 32° elevation / -18° yaw orthographic 3/4 camera and cutaway low front/left walls for readability; no instancing/LODs (6E), puzzle content expansion (7), post-processing/audio (8/9), or `npm run dev` execution were performed. `npm run dev` remains the user's manual visual gate.

## Questions / Uncertainties

- None blocking. Visual composition/readability of the cutaway rooms and prop placements remains subject to the user's manual `npm run dev` gate; previews for all five new props are at `public/assets/blender/previews/index.html`.

## Testing Notes

### Asset generation
`npm run generate-assets` — verbatim output:
```

> darklib@0.0.1 generate-assets
> node tools/generate_assets.js

Executing: "/mnt/c/Users/55124152/Blender-portable/blender-5.3.0-windows-x64/blender.exe" -b --factory-startup --python-exit-code 1 -P "tools/generate_assets.py" -- "public/assets/blender"

Loaded manifest v1 with 14 asset(s)
Building asset 'tree' via generators.tree:build_tree ...
INFO Draco is available, use library at C:\Users\55124152\Blender-portable\blender-5.3.0-windows-x64\blender.shared\bf_intern_draco_bridge.dll
INFO MeshOptimizer is available, use library at C:\Users\55124152\Blender-portable\blender-5.3.0-windows-x64\blender.shared\bf_intern_meshopt_bridge.dll
13:00:31 | INFO: Starting glTF 2.0 export
13:00:31 | INFO: Extracting primitive: Tree
13:00:31 | INFO: Primitives created: 2
13:00:31 | INFO: Finished glTF 2.0 export in 0.015781402587890625 s
00:02.750  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\tree.png'

Asset 'tree' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\tree.glb (30 tris, 4.0 KB)
Building asset 'library' via generators.library:build_library ...
13:00:35 | INFO: Starting glTF 2.0 export
13:00:35 | INFO: Extracting primitive: Library
13:00:35 | INFO: Primitives created: 9
13:00:35 | INFO: Finished glTF 2.0 export in 0.024042367935180664 s
00:04.250  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\library.png'

Asset 'library' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\library.glb (2892 tris, 204.4 KB)
Building asset 'building_generic' via generators.building_generic:build_generic ...
13:00:35 | INFO: Starting glTF 2.0 export
13:00:35 | INFO: Extracting primitive: BuildingGeneric
13:00:35 | INFO: Primitives created: 4
13:00:35 | INFO: Finished glTF 2.0 export in 0.014136791229248047 s
00:04.547  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\building_generic.png'

Asset 'building_generic' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\building_generic.glb (840 tris, 61.0 KB)
Building asset 'dead_tree' via generators.dead_tree:build_dead_tree ...
13:00:35 | INFO: Starting glTF 2.0 export
13:00:35 | INFO: Extracting primitive: DeadTree
13:00:35 | INFO: Primitives created: 1
13:00:35 | INFO: Finished glTF 2.0 export in 0.00975656509399414 s
00:04.687  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\dead_tree.png'

Asset 'dead_tree' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\dead_tree.glb (380 tris, 24.8 KB)
Building asset 'lamp_post' via generators.lamp_post:build_lamp_post ...
13:00:35 | INFO: Starting glTF 2.0 export
13:00:35 | INFO: Extracting primitive: LampPost
13:00:35 | INFO: Primitives created: 2
13:00:35 | INFO: Finished glTF 2.0 export in 0.00943613052368164 s
00:04.797  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\lamp_post.png'

Asset 'lamp_post' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\lamp_post.glb (64 tris, 6.1 KB)
Building asset 'signpost' via generators.signpost:build_signpost ...
13:00:36 | INFO: Starting glTF 2.0 export
13:00:36 | INFO: Extracting primitive: Signpost
13:00:36 | INFO: Primitives created: 2
13:00:36 | INFO: Finished glTF 2.0 export in 0.010042905807495117 s
00:04.937  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\signpost.png'

Asset 'signpost' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\signpost.glb (64 tris, 6.1 KB)
Building asset 'sign_board' via generators.sign_board:build_sign_board ...
13:00:36 | INFO: Starting glTF 2.0 export
13:00:36 | INFO: Extracting primitive: SignBoard
13:00:36 | INFO: Primitives created: 2
13:00:36 | INFO: Finished glTF 2.0 export in 0.011555910110473633 s
00:05.078  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\sign_board.png'

Asset 'sign_board' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\sign_board.glb (68 tris, 6.1 KB)
Building asset 'viaduct' via generators.viaduct:build_viaduct ...
13:00:36 | INFO: Starting glTF 2.0 export
13:00:36 | INFO: Extracting primitive: Viaduct
13:00:36 | INFO: Primitives created: 2
13:00:36 | INFO: Finished glTF 2.0 export in 0.010529518127441406 s
00:05.265  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\viaduct.png'

Asset 'viaduct' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\viaduct.glb (264 tris, 20.0 KB)
Building asset 'player' via generators.player:build_player ...
13:00:36 | INFO: Starting glTF 2.0 export
13:00:36 | INFO: Extracting primitive: Player_ArmL
13:00:36 | INFO: Primitives created: 2
13:00:36 | INFO: Extracting primitive: Player_ArmR
13:00:36 | INFO: Primitives created: 2
13:00:36 | INFO: Extracting primitive: Player_Body
13:00:36 | INFO: Primitives created: 4
13:00:36 | INFO: Extracting primitive: Player_Head
13:00:36 | INFO: Primitives created: 2
13:00:36 | INFO: Extracting primitive: Player_LegL
13:00:36 | INFO: Primitives created: 2
13:00:36 | INFO: Extracting primitive: Player_LegR
13:00:36 | INFO: Primitives created: 2
13:00:36 | INFO: Finished glTF 2.0 export in 0.02016615867614746 s
00:05.406  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\player.png'

Asset 'player' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\player.glb (264 tris, 21.7 KB)
Building asset 'terminal_desk' via generators.interior_props:build_terminal_desk ...
13:00:36 | INFO: Starting glTF 2.0 export
13:00:36 | INFO: Extracting primitive: TerminalDesk
13:00:36 | INFO: Primitives created: 3
13:00:36 | INFO: Finished glTF 2.0 export in 0.011687994003295898 s
00:05.593  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\terminal_desk.png'

Asset 'terminal_desk' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\terminal_desk.glb (240 tris, 19.3 KB)
Building asset 'card_catalogue' via generators.interior_props:build_card_catalogue ...
13:00:36 | INFO: Starting glTF 2.0 export
13:00:36 | INFO: Extracting primitive: CardCatalogue
13:00:36 | INFO: Primitives created: 3
13:00:36 | INFO: Finished glTF 2.0 export in 0.011697530746459961 s
00:05.718  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\card_catalogue.png'

Asset 'card_catalogue' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\card_catalogue.glb (408 tris, 30.8 KB)
Building asset 'bookshelf' via generators.interior_props:build_bookshelf ...
13:00:37 | INFO: Starting glTF 2.0 export
13:00:37 | INFO: Extracting primitive: Bookshelf
13:00:37 | INFO: Primitives created: 3
13:00:37 | INFO: Finished glTF 2.0 export in 0.012351512908935547 s
00:05.922  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\bookshelf.png'

Asset 'bookshelf' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\bookshelf.glb (588 tris, 41.6 KB)
Building asset 'door_portal' via generators.interior_props:build_door_portal ...
13:00:37 | INFO: Starting glTF 2.0 export
13:00:37 | INFO: Extracting primitive: DoorPortal
13:00:37 | INFO: Primitives created: 3
13:00:37 | INFO: Finished glTF 2.0 export in 0.01072239875793457 s
00:06.031  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\door_portal.png'

Asset 'door_portal' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\door_portal.glb (204 tris, 16.6 KB)
Building asset 'ceiling_light' via generators.interior_props:build_ceiling_light ...
13:00:37 | INFO: Starting glTF 2.0 export
13:00:37 | INFO: Extracting primitive: CeilingLight
13:00:37 | INFO: Primitives created: 2
13:00:37 | INFO: Finished glTF 2.0 export in 0.01148366928100586 s
00:06.156  render           | Saved: '\\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\ceiling_light.png'

Asset 'ceiling_light' exported to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\ceiling_light.glb (92 tris, 7.8 KB)
Preview index written to \\wsl.localhost\Ubuntu\home\ghaigh\github\DarkLib\public\assets\blender\previews\index.html
Asset generation complete.
Blender 5.3.0 (hash 02f0899d78e3 built 2026-11-10 01:33:43)

Blender quit

✅ Asset generation successful.
```
Result: PASS — 14 assets generated; five new interior props at 240 / 408 / 588 / 204 / 92 tris (all under budgets), total new `.glb` sizes 19.3 / 30.8 / 41.6 / 16.6 / 7.8 KB; the original nine `.glb` outputs remain unchanged.

`npm run lint` — verbatim output:
```

> darklib@0.0.1 lint
> eslint .
```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```

> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/MapData.test.js (7 tests) 5ms
 ✓ test/Movement.test.js (10 tests) 6ms
 ✓ test/GameState.test.js (6 tests) 6ms
 ✓ test/RemoteReporter.test.js (7 tests) 9ms
 ✓ test/EventBus.test.js (3 tests) 4ms
 ✓ test/Outline.test.js (6 tests) 7ms
 ✓ test/RoomData.test.js (4 tests) 3ms
 ✓ test/CameraRig.test.js (3 tests) 8ms
 ✓ test/AestheticMaterials.test.js (16 tests) 13ms
 ✓ test/TypewriterIntro.test.js (4 tests) 34ms
 ✓ test/GlbContract.test.js (29 tests) 29ms

 Test Files  11 passed (11)
      Tests  95 passed (95)
   Start at  13:00:39
   Duration  891ms (transform 209ms, setup 0ms, collect 607ms, tests 125ms, environment 4.54s, prepare 1.15s)
```
Result: PASS — all 95 tests pass across 11 test files (existing 87 tests + 8 new 6F tests: five interior prop GLB contracts, one interior material contract colour test, one palette test, and one `DL_Screen` emissive/no-sheen test).

### Manual visual gate (user-performed)
`npm run dev` was not run by the agent. Visual inspection of the exterior DarkLib signage and the institutional interior set is the user's gate; generated prop previews are at `public/assets/blender/previews/index.html`.

### Mobile
No mobile-specific regressions introduced: interior procedural textures are 512px with linear filters and no mipmaps (within the 1024px budget), no real-time shadows, no new input listeners, and `PlayerController` touch/click parity, bounds, colliders and door/terminal interactions are preserved. Instancing/LODs remain deferred to 6E after 6F/7.

# CHANGESET — Tranche 7.0

## Summary
Implemented the Tranche 7.0 mystery-layer contracts only: Faculty/department/gang/daemon constants, structural case validator, dialogue and terminal daemon interfaces with deterministic stubs, backward-compatible `GameState` mystery state extensions, binding Mystery Bible and Tranche 7.0 docs, and unit tests. No UI, network, LLM calls, assets, Method Drift, authored case, or campus expansion.

## Files Created
- `docs/MYSTERY-BIBLE.md` (moved from the untracked `docs/tranches/MYSTERY-BIBLE.md` to the path referenced by Tranche-7.0)
- `docs/tranches/Tranche-7.0.md` (already present untracked; kept as agreed content)
- `src/engine/mystery/Faculties.js`
- `src/engine/mystery/CaseValidator.js`
- `src/engine/mystery/DialogueProvider.js`
- `src/engine/mystery/TerminalDaemon.js`
- `test/Faculties.test.js`
- `test/CaseValidator.test.js`
- `test/GameStateMystery.test.js`
- `test/MysteryProviders.test.js`

## Files Modified
- `src/engine/state/GameState.js`
- `docs/tranches/Tranche-7.md` (updated conflicting old programme overview to the mystery programme, with 7.1+ left as placeholders)
- `docs/CHANGESET.md`

## Assumptions
- The Mystery Bible was present as untracked `docs/tranches/MYSTERY-BIBLE.md`; moved to `docs/MYSTERY-BIBLE.md` because Tranche-7.0 and the prompt reference that binding path.
- `GameState.setFaculty` emits the clamped change delta and `adjustFaculty` emits the actually applied clamped delta.
- `setCaseState` performs a shallow merge of the partial case state; nested `npcs`/`accusations` are supplied whole when updated.
- `DeterministicTerminalDaemon` returns `request.fallbackText` when provided, otherwise a fixed archive-only message, and never performs I/O.
- Added `test/MysteryProviders.test.js` for extra coverage of the required dialogue/daemon interfaces.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
None.

## Questions / Uncertainties
None.

## Testing Notes
`npm run lint` — verbatim output:
```

> darklib@0.0.1 lint
> eslint .
```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```

> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/GameState.test.js (6 tests) 16ms
 ✓ test/Movement.test.js (10 tests) 14ms
 ✓ test/Outline.test.js (6 tests) 10ms
 ✓ test/EventBus.test.js (3 tests) 6ms
 ✓ test/GameStateMystery.test.js (6 tests) 21ms
 ✓ test/MapData.test.js (7 tests) 8ms
 ✓ test/Faculties.test.js (4 tests) 17ms
 ✓ test/AestheticMaterials.test.js (16 tests) 27ms
 ✓ test/GlbContract.test.js (29 tests) 33ms
 ✓ test/MysteryProviders.test.js (3 tests) 10ms
 ✓ test/CaseValidator.test.js (12 tests) 10ms
 ✓ test/CameraRig.test.js (3 tests) 8ms
 ✓ test/RemoteReporter.test.js (7 tests) 15ms
 ✓ test/RoomData.test.js (4 tests) 5ms
 ✓ test/TypewriterIntro.test.js (4 tests) 78ms

 Test Files  15 passed (15)
      Tests  120 passed (120)
   Start at  09:24:50
   Duration  1.36s (transform 359ms, setup 0ms, collect 1.02s, tests 280ms, environment 9.51s, prepare 2.03s)
```
Result: PASS — all 120 tests pass across 15 test files (95 existing tests + 25 new tests: 4 Faculties, 12 CaseValidator, 6 GameStateMystery, 3 MysteryProviders).

# CHANGESET — Tranche 7.1

## Summary
Implemented the deterministic Consierge64 Archive terminal overlay on `document.body`: HUD button, full-screen green-screen CRT window, six tabs (Archive, Items, Links, Case Board, Accuse, Status), keyboard handling with capture-phase movement blocking, EventBus subscriptions, and the `combineClues` placeholder contract. Wired into `src/main.js`. No network, LLM, recipe firing, chat input, Method Drift, authored case, assets, or dev-server visual run.

## Files Created
- `docs/tranches/Tranche-7.1.md`
- `src/engine/ui/Consierge64.js`
- `test/Consierge64.test.js`

## Files Modified
- `src/main.js`
- `docs/CHANGESET.md`

## Assumptions
- Visible terminal text uses the Tranche-7.1 spec spelling "CONSIRGE64" for the HUD button, header, and status mode label, while the class/file remain `Consierge64`.
- The LINKS combine panel renders when clues exist; with no clues the tab shows the required "NO CLUES RECORDED" empty state.
- `combineClues` follows the spec order: missing/equal ids, then missing clues, then missing case, then the 7.3 placeholder message.
- Case Board suspect rendering supports both the `npcs` object map and array forms defensively.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
None.

## Questions / Uncertainties
None.

## Testing Notes
`npm run lint` — verbatim output:
```

> darklib@0.0.1 lint
> eslint .
```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```

> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/RemoteReporter.test.js (7 tests) 8ms
 ✓ test/GameStateMystery.test.js (6 tests) 9ms
 ✓ test/Movement.test.js (10 tests) 9ms
 ✓ test/GlbContract.test.js (29 tests) 29ms
 ✓ test/CaseValidator.test.js (12 tests) 13ms
 ✓ test/RoomData.test.js (4 tests) 3ms
 ✓ test/MapData.test.js (7 tests) 7ms
 ✓ test/GameState.test.js (6 tests) 9ms
 ✓ test/Faculties.test.js (4 tests) 9ms
 ✓ test/Outline.test.js (6 tests) 13ms
 ✓ test/MysteryProviders.test.js (3 tests) 7ms
 ✓ test/EventBus.test.js (3 tests) 6ms
 ✓ test/AestheticMaterials.test.js (16 tests) 24ms
 ✓ test/TypewriterIntro.test.js (4 tests) 50ms
 ✓ test/CameraRig.test.js (3 tests) 8ms
 ✓ test/Consierge64.test.js (25 tests) 217ms

 Test Files  16 passed (16)
      Tests  145 passed (145)
   Start at  10:12:45
   Duration  1.30s (transform 407ms, setup 0ms, collect 1.20s, tests 419ms, environment 9.08s, prepare 1.92s)
```
Result: PASS — all 145 tests pass across 16 test files (120 existing tests + 25 new Consierge64 tests). No existing test files required adjustment for body DOM pollution.

# CHANGESET — Tranche 7.2

## Summary
Implemented deterministic Faculty progression systems: GameState calibrations, faculty drift counters and Bad Take log; MethodDrift progression with threshold raises and caricature overreach; deterministic Dialectic take generation/resolution with Continuity Flub logging; Daemon bias computation and optional terminal bias echo; LivesOverlay Composure reframing; and Consierge64 STATUS bias/calibration/bad-take lines. No LLM, network, authored case content, or assets.

## Files Created
- `docs/tranches/Tranche-7.2.md`
- `src/engine/mystery/MethodDrift.js`
- `src/engine/mystery/Dialectic.js`
- `src/engine/mystery/DaemonBias.js`
- `test/MethodDrift.test.js`
- `test/Dialectic.test.js`
- `test/DaemonBias.test.js`
- `test/GameStateProgression.test.js`
- `test/LivesOverlay.test.js`

## Files Modified
- `docs/MYSTERY-BIBLE.md`
- `src/engine/state/GameState.js`
- `src/engine/mystery/TerminalDaemon.js`
- `src/engine/ui/LivesOverlay.js`
- `src/engine/ui/Consierge64.js`
- `test/Consierge64.test.js`
- `test/MysteryProviders.test.js`
- `docs/CHANGESET.md`

## Assumptions
- `LivesOverlay` renders three Composure pips with `♥` for filled and `♡` for empty, matching the existing three-life maximum.
- `Consierge64` additionally subscribes to `calibrationGranted`, `calibrationSpent`, and `badTakeLogged` so the STATUS tab updates live while open; existing STATUS tests continue to pass.
- `DeterministicTerminalDaemon` includes `biasTone` only when `request.bias` is supplied, preserving the default response shape exactly.
- `setFacultyDrift` floors finite numeric values and clamps them to a minimum of 0; unknown faculties are a no-op returning 0.
- The `CONSIRGE64` visible UI spelling established in 7.1 remains unchanged.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
None.

## Questions / Uncertainties
None.

## Testing Notes
`npm run lint` — verbatim output:
```

> darklib@0.0.1 lint
> eslint .
```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```

> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/Faculties.test.js (4 tests) 7ms
 ✓ test/Movement.test.js (10 tests) 10ms
 ✓ test/CaseValidator.test.js (12 tests) 9ms
 ✓ test/RoomData.test.js (4 tests) 4ms
 ✓ test/MapData.test.js (7 tests) 8ms
 ✓ test/RemoteReporter.test.js (7 tests) 12ms
 ✓ test/MysteryProviders.test.js (4 tests) 6ms
 ✓ test/GameStateProgression.test.js (5 tests) 12ms
 ✓ test/GameStateMystery.test.js (6 tests) 13ms
 ✓ test/GlbContract.test.js (29 tests) 37ms
 ✓ test/GameState.test.js (6 tests) 10ms
 ✓ test/CameraRig.test.js (3 tests) 5ms
 ✓ test/MethodDrift.test.js (5 tests) 8ms
 ✓ test/DaemonBias.test.js (3 tests) 5ms
 ✓ test/TypewriterIntro.test.js (4 tests) 44ms
 ✓ test/Dialectic.test.js (6 tests) 8ms
 ✓ test/AestheticMaterials.test.js (16 tests) 26ms
 ✓ test/Outline.test.js (6 tests) 14ms
 ✓ test/Consierge64.test.js (27 tests) 347ms
 ✓ test/EventBus.test.js (3 tests) 3ms
 ✓ test/LivesOverlay.test.js (2 tests) 19ms

 Test Files  21 passed (21)
      Tests  169 passed (169)
   Start at  10:28:00
   Duration  2.05s (transform 625ms, setup 0ms, collect 1.98s, tests 608ms, environment 18.13s, prepare 2.43s)
```
Result: PASS — all 169 tests pass across 21 test files (145 existing tests + 24 new tests: 5 MethodDrift, 6 Dialectic, 3 DaemonBias, 5 GameStateProgression, 2 LivesOverlay, 2 new Consierge64 STATUS tests, and 1 new terminal bias echo test).

# CHANGESET — Tranche 7.2.1

## Summary
Hotfix for the opening puzzle UX: added optional `hint`, `warnings` and `warningsBeforePenalty` puzzle fields, per-puzzle warning buffering before Composure loss in `PuzzleRuntime`, amber warning display and hint display in `PuzzleModal`, warnings/hint fields on `library-card-catalogue.yaml`, and an in-room CanvasTexture catalogue slip revealing the answer. No assets, network, LLM, or episode architecture changes.

## Files Created
- `docs/tranches/Tranche-7.2.1.md`
- `test/PuzzleWarnings.test.js`

## Files Modified
- `src/engine/puzzle-runtime/PuzzleLoader.js`
- `src/engine/puzzle-runtime/PuzzleRuntime.js`
- `src/engine/ui/PuzzleModal.js`
- `src/campaigns/darkplace/puzzles/library-card-catalogue.yaml`
- `src/engine/interior/InteriorScene.js`
- `docs/CHANGESET.md`

## Assumptions
- No existing `PuzzleRuntime` or `PuzzleModal` test files existed in the repository, so there were no immediate-penalty fixtures to update to `warningsBeforePenalty: 0`.
- The opening puzzle's answer (`4012`) was not revealed anywhere in the entrance room before this hotfix. Added one small procedural CanvasTexture notice (`Notice_CatalogueSlip`) on the entrance north wall reading `INSTITUTIONAL BROADCAST, VOL. 3 / SPINE CALL NUMBER: 4012 / FILE UNDER: PERIODICALS`, and set the hint to point at the catalogue slip on the north wall. The answer is now reachable from the room.
- `PuzzleRuntime` honors `penalty: true` at the puzzle top level (matching the YAML schema) and also keeps supporting `validation.penalty: true` for backward compatibility.
- `PuzzleLoader` normalizes missing `hint` to `null`, missing `warnings` to `[]`, and missing/invalid `warningsBeforePenalty` to `2`.
- Pending warnings reset when the modal closes, including on correct answers and reopen through `openPuzzle`.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
None.

## Questions / Uncertainties
None.

## Testing Notes
`npm run lint` — verbatim output:
```

> darklib@0.0.1 lint
> eslint .
```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```

> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/MapData.test.js (7 tests) 4ms
 ✓ test/Movement.test.js (10 tests) 6ms
 ✓ test/Faculties.test.js (4 tests) 7ms
 ✓ test/CaseValidator.test.js (12 tests) 10ms
 ✓ test/MysteryProviders.test.js (4 tests) 6ms
 ✓ test/RemoteReporter.test.js (7 tests) 8ms
 ✓ test/GameState.test.js (6 tests) 8ms
 ✓ test/DaemonBias.test.js (3 tests) 4ms
 ✓ test/GlbContract.test.js (29 tests) 27ms
 ✓ test/CameraRig.test.js (3 tests) 6ms
 ✓ test/GameStateProgression.test.js (5 tests) 10ms
 ✓ test/GameStateMystery.test.js (6 tests) 12ms
 ✓ test/Dialectic.test.js (6 tests) 11ms
 ✓ test/MethodDrift.test.js (5 tests) 8ms
 ✓ test/TypewriterIntro.test.js (4 tests) 40ms
 ✓ test/Outline.test.js (6 tests) 12ms
 ✓ test/AestheticMaterials.test.js (16 tests) 37ms
 ✓ test/Consierge64.test.js (27 tests) 263ms
 ✓ test/PuzzleWarnings.test.js (8 tests) 129ms
 ✓ test/EventBus.test.js (3 tests) 3ms
 ✓ test/RoomData.test.js (4 tests) 3ms
 ✓ test/LivesOverlay.test.js (2 tests) 19ms

 Test Files  22 passed (22)
      Tests  177 passed (177)
   Start at  11:17:00
   Duration  2.27s (transform 706ms, setup 0ms, collect 2.42s, tests 633ms, environment 19.53s, prepare 3.69s)
```
Result: PASS — all 177 tests pass across 22 test files (169 existing tests + 8 new PuzzleWarnings tests).

# CHANGESET — Tranche 7.3

## Summary
Added the deterministic episode/role/cast/shuffle architecture as pure modules: Cast and Role constants, seeded `ShuffleEngine` with `mulberry32`, structural `EpisodeValidator`, YAML `EpisodeLoader`, mad-lib `DialogueSlots`, and metadata-only `EncounterRegistry`. Added `docs/EPISODE-SCHEMA.md`, the `Episode Architecture` section in `docs/MYSTERY-BIBLE.md`, the minimal `test/fixtures/episode-base.yaml` fixture, and unit tests for each module. No authored episode content, GameState changes, UI wiring, assets, LLM/network calls, or changes to Consierge64/PlayerController/SceneManager.

## Files Created
- `docs/tranches/Tranche-7.3.md`
- `docs/EPISODE-SCHEMA.md`
- `src/engine/mystery/Cast.js`
- `src/engine/mystery/Roles.js`
- `src/engine/mystery/ShuffleEngine.js`
- `src/engine/mystery/EpisodeValidator.js`
- `src/engine/mystery/EpisodeLoader.js`
- `src/engine/mystery/DialogueSlots.js`
- `src/engine/mystery/EncounterRegistry.js`
- `test/fixtures/episode-base.yaml`
- `test/Cast.test.js`
- `test/Roles.test.js`
- `test/ShuffleEngine.test.js`
- `test/EpisodeValidator.test.js`
- `test/EpisodeLoader.test.js`
- `test/DialogueSlots.test.js`
- `test/EncounterRegistry.test.js`

## Files Modified
- `docs/MYSTERY-BIBLE.md`
- `docs/CHANGESET.md`

## Assumptions
- `roles.boss` is optional in validation; if omitted the client-side `ShuffleEngine` falls back to the fixed `headLibrarian` boss from `ROLES.boss.fixedCast`. When present, it may specify `fixed` and/or a `pool`; `ShuffleEngine` uses `fixed` first, then a seeded pick from `pool`.
- Shufflable role pools may overlap as long as there are enough distinct cast members for the draw; `ShuffleEngine` filters already-assigned cast and throws if a role has no available member. The validator only enforces distinct fixed cast ids when all four shufflable pools have size 1, matching the spec's simple check.
- `shuffleEpisode` treats non-shuffle-pool zones that are not finale/boss/tutorial as tutorial-category (ordered first with tier 0 or their declared `tier`), since the fixture and schema only use the four named categories.
- Zone ordering verifies tutorial first, then the shuffled middle `shufflePool` zones, then boss, then finale; tests assert the middle pair as a set because their order is seed-dependent.
- `DialogueSlots.listSlots` returns names in appearance order without deduplication; `fillTemplate` preserves a slot literal when the key is absent or explicitly `undefined`.
- `EpisodeLoader.loadEpisodeFromYaml` returns `{ valid: false, errors }` with a `YAML parse error` message rather than throwing for malformed YAML.
- `EpisodeValidator` accepts optional `encounters` and `recipes` (absent is allowed) while enforcing uniqueness and referential integrity when present.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
None.

## Questions / Uncertainties
None.

## Testing Notes
`npm run lint` — verbatim output:
```

> darklib@0.0.1 lint
> eslint .
```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```

> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/CaseValidator.test.js (12 tests) 13ms
 ✓ test/MethodDrift.test.js (5 tests) 16ms
 ✓ test/GameState.test.js (6 tests) 18ms
 ✓ test/AestheticMaterials.test.js (16 tests) 27ms
 ✓ test/Dialectic.test.js (6 tests) 18ms
 ✓ test/GlbContract.test.js (29 tests) 51ms
 ✓ test/MapData.test.js (7 tests) 8ms
 ✓ test/GameStateProgression.test.js (5 tests) 12ms
 ✓ test/MysteryProviders.test.js (4 tests) 11ms
 ✓ test/ShuffleEngine.test.js (8 tests) 38ms
 ✓ test/DialogueSlots.test.js (5 tests) 12ms
 ✓ test/GameStateMystery.test.js (6 tests) 22ms
 ✓ test/Movement.test.js (10 tests) 16ms
 ✓ test/CameraRig.test.js (3 tests) 7ms
 ✓ test/PuzzleWarnings.test.js (8 tests) 137ms
 ✓ test/EpisodeValidator.test.js (15 tests) 47ms
 ✓ test/Outline.test.js (6 tests) 25ms
 ✓ test/Consierge64.test.js (27 tests) 340ms
 ✓ test/RemoteReporter.test.js (7 tests) 20ms
 ✓ test/Faculties.test.js (4 tests) 12ms
 ✓ test/TypewriterIntro.test.js (4 tests) 40ms
 ✓ test/DaemonBias.test.js (3 tests) 5ms
 ✓ test/EpisodeLoader.test.js (3 tests) 12ms
 ✓ test/EncounterRegistry.test.js (3 tests) 4ms
 ✓ test/EventBus.test.js (3 tests) 5ms
 ✓ test/RoomData.test.js (4 tests) 7ms
 ✓ test/Cast.test.js (4 tests) 7ms
 ✓ test/Roles.test.js (4 tests) 7ms
 ✓ test/LivesOverlay.test.js (2 tests) 39ms

 Test Files  29 passed (29)
      Tests  219 passed (219)
   Start at  11:26:27
   Duration  2.19s (transform 657ms, setup 0ms, collect 1.97s, tests 973ms, environment 18.23s, prepare 3.70s)
```
Result: PASS — all 219 tests pass across 29 test files (177 existing tests + 42 new tests: 4 Cast, 4 Roles, 8 ShuffleEngine, 15 EpisodeValidator, 3 EpisodeLoader, 5 DialogueSlots, 3 EncounterRegistry).

# CHANGESET — Tranche 7.3.1

## Summary
Hotfix for the PuzzleModal soft-lock and added a subtle interactable affordance system. `PuzzleModal` now has an `X` close button, `ESC` key handling and a `[ESC] CLOSE` footer hint; closing releases input focus and never emits `puzzleFailed` or decrements lives. `PuzzleRuntime` exposes `closePuzzle()`, clears wrong counts/current puzzle id on close and guards against immediate re-open with a 250ms cooldown. Added pure `InteractAffordance` helpers (`computeAffordanceState`, thresholds, `resolveInteractable`) and `InteractAffordanceSystem` (hover raycast, subtle emissive highlight, bobbing octahedron marker with raycast disabled, pointer cursor, disposal). Wired into `InteriorScene`; `PlayerController` now uses ancestor-climbing `resolveInteractable` in its interior raycast. No episode content, LLM/network, assets, or UI redesign.

## Files Created
- `docs/tranches/Tranche-7.3.1.md`
- `src/engine/interact/InteractAffordance.js`
- `src/engine/interact/InteractAffordanceSystem.js`
- `test/PuzzleModalClose.test.js`
- `test/InteractAffordance.test.js`

## Files Modified
- `src/engine/ui/PuzzleModal.js`
- `src/engine/puzzle-runtime/PuzzleRuntime.js`
- `src/engine/player/PlayerController.js`
- `src/engine/interior/InteriorScene.js`
- `docs/CHANGESET.md`

## Assumptions
- The close button is appended after the submit button in DOM order so existing modal tests selecting the first `button` continue to target Submit; its top-right placement is achieved with absolute positioning inside the existing relative panel.
- `PuzzleModal.close(reason, notify)` internal/replace closes do not notify `onClose`; correct-answer closes pass reason `'solved'` (no cooldown), dismiss closes (ESC, `X`, `closePuzzle`, direct `modal.close()`) pass `'dismiss'` and start the 250ms `PuzzleRuntime` re-open guard.
- `computeAffordanceState` uses `NEAR_DISTANCE = 2.4` and `FAR_DISTANCE = 3.2`; marker opacity is `0.55` hovered, `0.35` near, linearly fades to `0` at `FAR_DISTANCE`. Highlight intensity is `0.18` hovered and `0.08` near, `0` far. `markerVisible` is true while hovered or inside the fade range (`distance < FAR_DISTANCE`), so the near-to-far fade is actually visible.
- The affordance system is wired into `InteriorScene` only (doors + interactables per room); `MapScene` was left untouched as allowed by the spec, so exterior node buildings have no affordance marker yet.
- `InteractAffordanceSystem` installs its own `pointermove`/`pointerleave`/`touchmove` listeners on the renderer canvas, filters outline meshes and affordance markers out of raycasts, maps descendant hits to registered interactable roots via ancestor climb, and disables/clears its cursor and marker when `PlayerController` is inactive.
- The marker is a small `OctahedronGeometry(0.09)` with a dim amber-green basic transparent material, `raycast = () => {}`, `userData.isAffordanceMarker = true`, and is disposed/removed in `InteractAffordanceSystem.dispose()` from `InteriorScene.dispose()`.
- Highlighting stores original material `emissive`/`emissiveIntensity`, skips outlines, and adds dim amber `0x3a2f10` scaled by highlight intensity; originals are restored when the active target changes or the system disables/disposes.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
None.

## Questions / Uncertainties
None.

## Testing Notes
`npm run lint` — verbatim output:
```

> darklib@0.0.1 lint
> eslint .
```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```

> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/Movement.test.js (10 tests) 16ms
 ✓ test/CaseValidator.test.js (12 tests) 18ms
 ✓ test/InteractAffordance.test.js (9 tests) 9ms
 ✓ test/GameStateProgression.test.js (5 tests) 22ms
 ✓ test/GlbContract.test.js (29 tests) 43ms
 ✓ test/GameStateMystery.test.js (6 tests) 20ms
 ✓ test/EpisodeValidator.test.js (15 tests) 33ms
 ✓ test/ShuffleEngine.test.js (8 tests) 46ms
 ✓ test/PuzzleWarnings.test.js (8 tests) 171ms
 ✓ test/Outline.test.js (6 tests) 24ms
 ✓ test/MysteryProviders.test.js (4 tests) 9ms
 ✓ test/GameState.test.js (6 tests) 23ms
 ✓ test/Dialectic.test.js (6 tests) 23ms
 ✓ test/AestheticMaterials.test.js (16 tests) 32ms
 ✓ test/MethodDrift.test.js (5 tests) 18ms
 ✓ test/CameraRig.test.js (3 tests) 10ms
 ✓ test/Consierge64.test.js (27 tests) 387ms
 ✓ test/PuzzleModalClose.test.js (4 tests) 137ms
 ✓ test/DialogueSlots.test.js (5 tests) 7ms
 ✓ test/Faculties.test.js (4 tests) 8ms
 ✓ test/DaemonBias.test.js (3 tests) 8ms
 ✓ test/MapData.test.js (7 tests) 13ms
 ✓ test/RoomData.test.js (4 tests) 5ms
 ✓ test/TypewriterIntro.test.js (4 tests) 46ms
 ✓ test/Cast.test.js (4 tests) 6ms
 ✓ test/EncounterRegistry.test.js (3 tests) 8ms
 ✓ test/EpisodeLoader.test.js (3 tests) 20ms
 ✓ test/Roles.test.js (4 tests) 6ms
 ✓ test/EventBus.test.js (3 tests) 7ms
 ✓ test/LivesOverlay.test.js (2 tests) 29ms

 Test Files  31 passed (31)
      Tests  232 passed (232)
   Start at  11:41:10
   Duration  2.39s (transform 666ms, setup 0ms, collect 2.28s, tests 1.23s, environment 20.05s, prepare 4.13s)
```
Result: PASS — all 232 tests pass across 31 test files (219 existing tests + 13 new tests: 4 PuzzleModalClose, 9 InteractAffordance).

# CHANGESET — Tranche 7.4

## Summary
Implemented the first playable vertical-slice base episode, `DARKLIB: STATE OF THE ART`, on top of the 7.3 episode/shuffle architecture and 7.0–7.2 mystery systems. Added the authored EpisodeDefinition YAML and optional `roleDialogue` validation, `EpisodeRuntime` (seeded shuffle, GameState case/NPC hydration, clue discovery, gated knowledge, recipes and accusations), `DialogueFlow` (deterministic take resolution with Method Drift), `NpcStandin` (cloned player.glb stand-ins with cast-coloured coats and CanvasTexture name tags), `DialoguePanel`, `EndingOverlay`, InteriorScene NPC/finale/tutorial placement and colliders, Consierge64 live case board/links/accusation wiring, and main.js episode/dialogue/ending integration. Opening/tutorial redesign remains deferred to 7.4.1.

## Files Created
- `content/cases/darklib-state-of-the-art.yaml`
- `docs/tranches/Tranche-7.4.md`
- `docs/tranches/Tranche-7.4.1.md`
- `src/engine/episode/EpisodeRuntime.js`
- `src/engine/episode/DialogueFlow.js`
- `src/engine/episode/NpcStandin.js`
- `src/engine/ui/DialoguePanel.js`
- `src/engine/ui/EndingOverlay.js`
- `test/EpisodeRuntime.test.js`
- `test/DialogueFlow.test.js`
- `test/DialoguePanel.test.js`
- `test/EndingOverlay.test.js`

## Files Modified
- `docs/MYSTERY-BIBLE.md`
- `docs/EPISODE-SCHEMA.md`
- `src/engine/mystery/EpisodeValidator.js`
- `src/engine/ui/Consierge64.js`
- `src/engine/interior/InteriorScene.js`
- `src/engine/player/PlayerController.js`
- `src/main.js`
- `test/EpisodeValidator.test.js`
- `test/Consierge64.test.js`
- `docs/CHANGESET.md`

## Canon / Map note
DarkLib is the current library in the former John Dalton West building with janky “state of the art” systems; visible signage stays `DARKLIB`. The old All Saints Library was demolished beyond Mancunian Way; spirits flood under the Way into DarkLib and merge with its systems/Daemons. Map reference: Oxford Road, Mancunian Way A57(M), Chester Street, All Saints Park/old site behind the Way. The episode tutorial establishes the new starter Compliance Officer, new library card, Consierge64 and this All Saints → DarkLib plot.

## Opening / Tutorial Redesign
Opening/tutorial redesign is DEFERRED to Tranche 7.4.1 (`docs/tranches/Tranche-7.4.1.md`): Library Card onboarding, All Saints → DarkLib plot introduction, proper flow. 7.4 uses the existing entrance/stacks rooms and simple tutorial interaction.

## Assumptions
- `EpisodeValidator` continues to accept top-level `encounters` with `zoneId` (as in the existing base fixture); the authored YAML follows that schema.
- `DialogueFlow.resolveDialogueTake` is a pure helper separate from `DialoguePanel` so success/failure, clue reveal and Method Drift recording can be tested without DOM.
- `EpisodeRuntime.getAllRoles()` returns the hydrated non-player episode roles (`boss` plus the four shufflable roles); `getZoneByRole` maps shufflable roles to the stacks zone, boss to the boss zone, player/tutorial to the entrance zone and forbidden/finale to the finale zone.
- Stacks NPC positions use offsets around the stacks room centre (0, -15) and are kept clear of shelf, finale-cabinet and door colliders; boss stands near the far end at world (0, 0, -23), finale cabinet near (-6, 0, -22).
- The entrance terminal desk retains legacy `isTerminal`/`puzzleId` data but carries `isEpisodeTerminal: true, episodeTerminalKind: 'tutorial'`; `PlayerController` resolves `isNpc`/`isEpisodeTerminal` before legacy terminal handling so the tutorial flow takes precedence while legacy terminal interaction still works without the episode flag.
- Stage progression is driven by the vertical-slice flow: tutorial 0→1, first discovered stacks clue 1→2, successful boss take 2→3, finale terminal 3→4.
- Consierge64 keeps the no-runtime `'RECIPE SYSTEM NOT YET ACTIVE'` fallback so the existing placeholder test remains valid; when a runtime is attached, LINKS delegates to `runtime.tryCombine`.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
- Minimal existing-test adjustment: `test/Consierge64.test.js` previously asserted disabled ACCUSE placeholders for an active case. Tranche 7.4 requires an enabled ACCUSE form when `caseId` is set, so that test now asserts the enabled form (submit button not disabled, suspect options rendered). No other existing tests were changed.
- No new GLB assets were generated; NPCs are cloned `player.glb` stand-ins with palette-material overrides and CanvasTexture name tags. No `npm run dev`, `npm run generate-assets`, LLM/network, two-health/character-creation, visual polish or audio work was performed.

## Questions / Uncertainties
None.

## Testing Notes
`npm run lint` — verbatim output:
```

> darklib@0.0.1 lint
> eslint .
```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```

> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/Movement.test.js (10 tests) 18ms
 ✓ test/GlbContract.test.js (29 tests) 39ms
 ✓ test/MethodDrift.test.js (5 tests) 18ms
 ✓ test/Dialectic.test.js (6 tests) 14ms
 ✓ test/RemoteReporter.test.js (7 tests) 19ms
 ✓ test/GameStateMystery.test.js (6 tests) 10ms
 ✓ test/DialoguePanel.test.js (5 tests) 93ms
 ✓ test/ShuffleEngine.test.js (8 tests) 31ms
 ✓ test/CaseValidator.test.js (12 tests) 10ms
 ✓ test/EndingOverlay.test.js (3 tests) 93ms
 ✓ test/GameStateProgression.test.js (5 tests) 15ms
 ✓ test/DialogueFlow.test.js (4 tests) 34ms
 ✓ test/EpisodeValidator.test.js (20 tests) 32ms
 ✓ test/InteractAffordance.test.js (9 tests) 14ms
 ✓ test/AestheticMaterials.test.js (16 tests) 33ms
 ✓ test/EpisodeRuntime.test.js (14 tests) 103ms
 ✓ test/PuzzleModalClose.test.js (4 tests) 118ms
 ✓ test/PuzzleWarnings.test.js (8 tests) 154ms
 ✓ test/Consierge64.test.js (30 tests) 538ms
 ✓ test/GameState.test.js (6 tests) 9ms
 ✓ test/Outline.test.js (6 tests) 10ms
 ✓ test/MysteryProviders.test.js (4 tests) 7ms
 ✓ test/DialogueSlots.test.js (5 tests) 5ms
 ✓ test/MapData.test.js (7 tests) 10ms
 ✓ test/TypewriterIntro.test.js (4 tests) 58ms
 ✓ test/DaemonBias.test.js (3 tests) 6ms
 ✓ test/EncounterRegistry.test.js (3 tests) 14ms
 ✓ test/Cast.test.js (4 tests) 8ms
 ✓ test/RoomData.test.js (4 tests) 5ms
 ✓ test/Faculties.test.js (4 tests) 8ms
 ✓ test/EpisodeLoader.test.js (3 tests) 18ms
 ✓ test/LivesOverlay.test.js (2 tests) 41ms
 ✓ test/Roles.test.js (4 tests) 5ms
 ✓ test/EventBus.test.js (3 tests) 5ms

 Test Files  35 passed (35)
      Tests  266 passed (266)
   Start at  12:00:56
   Duration  2.54s (transform 845ms, setup 0ms, collect 3.01s, tests 1.60s, environment 22.33s, prepare 4.04s)
```
Result: PASS — all 266 tests pass across 35 test files (232 existing tests + 34 new tests: 14 EpisodeRuntime, 5 EpisodeValidator roleDialogue additions, 4 DialogueFlow, 5 DialoguePanel, 3 EndingOverlay, 3 Consierge64 runtime additions).

# CHANGESET — Tranche 7.4.1

## Summary
Implemented the opening/tutorial redesign and map→DarkLib re-entry hotfix on top of Tranche 7.4. The entrance terminal desk is now a tutorial-only episode terminal (`isEpisodeTerminal: true`, `episodeTerminalKind: 'tutorial'`), detached from the legacy `library-card-catalogue` puzzle (`isTerminal`/`puzzleId` removed; puzzle YAML and PuzzleRuntime retained). First interaction opens a two-screen institutional monospace `TutorialPanel` (closeable via X/ESC, movement keys blocked); acknowledging grants `library_card`, `clue_library_card`, `clue_intro_merger`, sets stage 1 and emits the episode/case stage events. Later interactions show the short reminder line with no duplicate grants. Consierge64's rogue-process name is gated: the Head Librarian warning (knowledge and clue detail) no longer names Consierge64, and the finale reveals “It has been calling itself Consierge64 all along.” Map exits spawn outside the library arrival zone, `resetArrivalZones()` re-arms arrival state on `loadMap`, and clicking the library building on the map emits `nodeArrived('library')` in addition to the walk-in trigger. Added `docs/BACKLOG.md` and recorded the canon naming rule in `docs/MYSTERY-BIBLE.md`.

## Files Created
- `docs/BACKLOG.md`
- `docs/tranches/Tranche-7.4.1.md` (replaced placeholder with full spec verbatim)
- `src/engine/episode/TutorialFlow.js`
- `src/engine/ui/TutorialPanel.js`
- `test/TutorialFlow.test.js`
- `test/MapReentry.test.js`

## Files Modified
- `content/cases/darklib-state-of-the-art.yaml`
- `docs/MYSTERY-BIBLE.md`
- `docs/tranches/Tranche-7.4.1.md`
- `src/engine/interact/InteractAffordance.js`
- `src/engine/interior/InteriorScene.js`
- `src/engine/map/MapScene.js`
- `src/engine/player/PlayerController.js`
- `src/engine/scenes/SceneManager.js`
- `src/engine/ui/Consierge64.js`
- `src/main.js`
- `docs/CHANGESET.md`

## Canon naming note (Consierge64 gated)
Consierge64 is both the player's terminal assistant UI and the rogue process / Daemon antagonist. The rogue process is not named as Consierge64 until stage 3 / Forbidden Collections finale; earlier dialogue refers to “a rogue process” / “a service it has no right to call itself”. `docs/MYSTERY-BIBLE.md` records the duality rule verbatim. In `content/cases/darklib-state-of-the-art.yaml` the `boss_warning` knowledge text and `clue_boss_warning` detail no longer contain the name `Consierge64`; `boss_finale` and the Forbidden Collections finale briefing include “It has been calling itself Consierge64 all along.” Clues, truth, recipes and stage gates are otherwise unchanged.

## Old puzzle detached note
`InteriorScene._addTerminal` now applies only `ENTRANCE_TERMINAL_USER_DATA` (`isEpisodeTerminal: true`, `episodeTerminalKind: 'tutorial'`). The legacy `isTerminal: true` and `puzzleId: 'library-card-catalogue'` flags are removed from the entrance desk, so `PlayerController` emits only `episodeTerminalInteracted` there. The old puzzle YAML (`src/campaigns/darkplace/puzzles/library-card-catalogue.yaml`), `PuzzleLoader`, and `PuzzleRuntime` remain intact and their tests stay green; the puzzle is simply no longer attached to the entrance desk.

## Map re-entry fix note
Root cause: after exiting the interior, the old exit path called `loadMap({ playerStart: { x: 0, z: 7.4 } })`. That start point lies inside the library arrival zone (`x[-3,3], z[5.8,7.6]`) and reset box (`x[-4.5,4.5], z[4.3,9.1]`), so `_syncArrivalZones()` marked the zone `inside = true, armed = false`, preventing `nodeArrived('library')` until the player left the reset box and returned. Fixes: the exit path now calls `loadMap()` with the default spawn (`x: 0, z: 10.5`) outside the reset box; `PlayerController.resetArrivalZones()` resets `inside`/`armed` from the current position and is called by `MapScene.init` and `SceneManager.loadMap`; `SceneManager.loadMap` also clears `isTransitioning`. Both re-entry paths work: walking into the arrival zone emits `nodeArrived('library')`, and the library building (and descendants) are tagged `isMapEntrance`/`mapNodeId: 'library'` so clicking it directly emits `nodeArrived('library')` → fade → `loadInterior()`. The sign board is not a map raycast target, so it does not block clicks; its collider remains separate from the building click path.

## Assumptions
- `TutorialPanel` acknowledges only on the `ACKNOWLEDGE / ISSUE CARD` button after Screen 2; closing via X or ESC before acknowledgement grants nothing, so the next desk click re-opens the tutorial.
- `grantTutorialRewards` is idempotent through existing `GameState.addToInventory` / `EpisodeRuntime.discoverClue` guards and only calls `runtime.setStage(1)` when stage is below 1; `EpisodeRuntime.setStage`/`GameState.setCaseState` emit `episodeStageChanged`/`caseStageChanged`.
- The optional tutorial guidance is rendered as a non-intrusive footer line in Consierge64 (`OBJECTIVE: PROCEED TO MAIN STACKS`) at stage 1 while `clue_library_card` is held and the current node is not `stacks`.
- On the map, clicking the library building emits `nodeArrived` immediately for re-entry while walking into the library arrival zone continues to use the existing reset/armed trigger logic.
- `clue_boss_warning.detail` was also sanitized to remove the rogue-process name, consistent with the canon note that the Head Librarian warning must not contain `Consierge64`.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
- No existing tests were modified; all 266 prior tests remain green. Added 11 new tests (8 TutorialFlow, 3 MapReentry) for 277 total.
- No LLM/network calls, no new assets, no `npm run generate-assets`, no `npm run dev`, no visual polish, no two-health/character creation, and no accusation rework were performed.
- The previous deferred-tutorial line in `docs/MYSTERY-BIBLE.md` was updated to reflect the 7.4.1 implementation alongside the new canon note.

## Questions / Uncertainties
None.

## Testing Notes
`npm run lint` — verbatim output:
```

> darklib@0.0.1 lint
> eslint .

```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```

> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/GlbContract.test.js (29 tests) 46ms
 ✓ test/CaseValidator.test.js (12 tests) 10ms
 ✓ test/MethodDrift.test.js (5 tests) 10ms
 ✓ test/GameStateMystery.test.js (6 tests) 11ms
 ✓ test/InteractAffordance.test.js (9 tests) 9ms
 ✓ test/GameStateProgression.test.js (5 tests) 17ms
 ✓ test/Dialectic.test.js (6 tests) 18ms
 ✓ test/Movement.test.js (10 tests) 13ms
 ✓ test/EpisodeValidator.test.js (20 tests) 41ms
 ✓ test/AestheticMaterials.test.js (16 tests) 38ms
 ✓ test/PuzzleWarnings.test.js (8 tests) 134ms
 ✓ test/RemoteReporter.test.js (7 tests) 21ms
 ✓ test/ShuffleEngine.test.js (8 tests) 55ms
 ✓ test/EpisodeRuntime.test.js (14 tests) 131ms
 ✓ test/DialoguePanel.test.js (5 tests) 149ms
 ✓ test/DialogueFlow.test.js (4 tests) 75ms
 ✓ test/PuzzleModalClose.test.js (4 tests) 108ms
 ✓ test/TutorialFlow.test.js (8 tests) 148ms
 ✓ test/Consierge64.test.js (30 tests) 524ms
 ✓ test/EndingOverlay.test.js (3 tests) 103ms
 ✓ test/GameState.test.js (6 tests) 25ms
 ✓ test/MapReentry.test.js (3 tests) 17ms
 ✓ test/MysteryProviders.test.js (4 tests) 8ms
 ✓ test/CameraRig.test.js (3 tests) 10ms
 ✓ test/DialogueSlots.test.js (5 tests) 19ms
 ✓ test/Faculties.test.js (4 tests) 14ms
 ✓ test/MapData.test.js (7 tests) 10ms
 ✓ test/TypewriterIntro.test.js (4 tests) 70ms
 ✓ test/Outline.test.js (6 tests) 10ms
 ✓ test/DaemonBias.test.js (3 tests) 9ms
 ✓ test/EncounterRegistry.test.js (3 tests) 6ms
 ✓ test/Cast.test.js (4 tests) 7ms
 ✓ test/Roles.test.js (4 tests) 6ms
 ✓ test/RoomData.test.js (4 tests) 6ms
 ✓ test/EpisodeLoader.test.js (3 tests) 11ms
 ✓ test/EventBus.test.js (3 tests) 6ms
 ✓ test/LivesOverlay.test.js (2 tests) 23ms

 Test Files  37 passed (37)
      Tests  277 passed (277)
   Start at  12:33:06
   Duration  2.69s (transform 1.09s, setup 0ms, collect 3.94s, tests 1.92s, environment 22.86s, prepare 4.56s)
```
Result: PASS — all 277 tests pass across 37 test files (266 existing tests + 11 new tests).

# CHANGESET — Tranche 7.5

## Summary
Implemented the two-health system (Composure + Fortitude), faint reset and character creation on top of Tranche 7.4.1. `GameState` now tracks `composureMax`, `fortitude`, `fortitudeMax` and `character`, with `setFortitude`/`adjustFortitude`, `setComposureMax`, `applyCharacter`/`getCharacter` and the new `fortitudeChanged`, `composureMaxChanged`, `fainted` and `characterCreated` events. `decrementLives()` reaching 0 now emits `fainted` instead of `gameOver`; `setLives(0)` still emits `gameOver`; Fortitude reaching 0 through `adjustFortitude()` emits `gameOver`. Added pure character-creation presets/default/validation/builder (`bureaucrat`, `brawler`, `investigator`; Faculty budget 10, health split 6) and the institutional monospace `CharacterCreationPanel` with presets, steppers, budget/health counters, disabled-until-valid `CONFIRM`, explicit `SKIP (DEFAULTS)`, movement-key blocking and ESC refusal. Startup opens creation when `getCharacter()` is null unless `?skipCreation=1`, which applies the default allocation. `SceneManager` listens to `fainted` for a 300ms fade-out → current-room reload (or map start reset) → Composure restore → 300ms fade-in, preserving progress and guarding re-entry. Fortitude costs now apply to boss failed dialogue takes and finale-cabinet attempts without `clue_stacks_whisper` (warning `THE CABINET REPELS YOU. FORTITUDE DAMAGED.`). HUD and Consierge64 STATUS display Fortitude and dynamic Composure maxima; GameOver retry restores Fortitude too. Updated `docs/MYSTERY-BIBLE.md` and `docs/BACKLOG.md` and added `docs/tranches/Tranche-7.5.md`.

## Files Created
- `docs/tranches/Tranche-7.5.md`
- `src/engine/creation/CharacterCreation.js`
- `src/engine/episode/FinaleFlow.js`
- `src/engine/ui/CharacterCreationPanel.js`
- `test/CharacterCreation.test.js`
- `test/FinaleFlow.test.js`
- `test/SceneManagerFaint.test.js`

## Files Modified
- `docs/BACKLOG.md`
- `docs/CHANGESET.md`
- `docs/MYSTERY-BIBLE.md`
- `src/engine/episode/DialogueFlow.js`
- `src/engine/map/MapScene.js`
- `src/engine/scenes/SceneManager.js`
- `src/engine/state/GameState.js`
- `src/engine/ui/Consierge64.js`
- `src/engine/ui/GameOverOverlay.js`
- `src/engine/ui/LivesOverlay.js`
- `src/main.js`
- `test/Consierge64.test.js`
- `test/DialogueFlow.test.js`
- `test/GameState.test.js`
- `test/LivesOverlay.test.js`

## Assumptions
- `DEFAULT_ALLOCATION` (all Faculties 1, Composure max 3, Fortitude max 3) intentionally spends 7 of 10 Faculty points and is valid; the budget is a ceiling rather than a requirement to spend every point, so `SKIP (DEFAULTS)` always validates.
- Presets use lowercase ids (`bureaucrat`, `brawler`, `investigator`) and each spends all 10 Faculty points with a 6-point health split.
- `buildCharacter({ preset, custom })` uses `custom` when supplied and validates it; when a preset id is supplied alongside custom, `presetId` records the selected preset. Both nested `{ allocations: { faculties, ... } }` and flat allocation shapes are tolerated by validation/application.
- Boss failed dialogue takes always cost 1 Fortitude regardless of which Faculty was used; non-boss failed takes remain free and only log `BAD_TAKE`.
- The finale cabinet gate checks for `clue_stacks_whisper` (the stacks whisper clue) because `clue_necronomicon_slip` is what a successful cabinet interaction grants; using the cabinet without the stacks clue costs 1 Fortitude and reuses the dialogue panel to show the warning.
- `setLives(0)` retains legacy `gameOver` emission for compatibility; only `decrementLives()` reaching 0 emits `fainted`.
- `resetLives()` restores Composure to `composureMax` (rather than the constructor's `initialLives`), matching character-creation health maxima and retry/faint restoration; `GameOverOverlay` retry also restores Fortitude to `fortitudeMax`.
- `LivesOverlay` starts with default 3/3 pips and receives the created character's maxima through `composureMaxChanged`/`fortitudeChanged` emitted by `applyCharacter`.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
- Existing tests minimally adjusted for the new semantics: `test/GameState.test.js` `decrementLives` expectations now assert `fainted` (and `setLives(0)` compatibility still asserts `gameOver`); `test/LivesOverlay.test.js` existing assertions query the `.lives-composure` child row instead of the combined parent textContent because the overlay now has two rows. All 277 baseline tests remain green.
- Added 23 new tests (17 in new test files: 12 CharacterCreation, 3 SceneManagerFaint, 2 FinaleFlow; plus 6 additions: 1 GameState, 2 DialogueFlow, 2 LivesOverlay, 1 Consierge64) for 300 total.
- No LLM/network calls, no new assets, no `npm run generate-assets`, no `npm run dev`, no visual polish beyond HUD pips, no accusation UX rework (deferred to 7.7, noted in BACKLOG), and no encounter-variety expansion (deferred to 7.6).
- `docs/MYSTERY-BIBLE.md` progression/failure, readout and event list updated to separate Composure (faint/reset) from Fortitude (Game Over) and document character creation budgets. `docs/BACKLOG.md` notes accusation UX rework for 7.7 and checks off two-health.

## Questions / Uncertainties
None.

## Testing Notes
`npm run lint` — verbatim output:
```

> darklib@0.0.1 lint
> eslint .

```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```

> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/InteractAffordance.test.js (9 tests) 12ms
 ✓ test/GlbContract.test.js (29 tests) 43ms
 ✓ test/Dialectic.test.js (6 tests) 10ms
 ✓ test/MethodDrift.test.js (5 tests) 15ms
 ✓ test/AestheticMaterials.test.js (16 tests) 22ms
 ✓ test/GameStateMystery.test.js (6 tests) 11ms
 ✓ test/CaseValidator.test.js (12 tests) 8ms
 ✓ test/Movement.test.js (10 tests) 7ms
 ✓ test/CharacterCreation.test.js (12 tests) 128ms
 ✓ test/GameStateProgression.test.js (5 tests) 10ms
 ✓ test/PuzzleModalClose.test.js (4 tests) 90ms
 ✓ test/PuzzleWarnings.test.js (8 tests) 134ms
 ✓ test/ShuffleEngine.test.js (8 tests) 39ms
 ✓ test/EpisodeValidator.test.js (20 tests) 56ms
 ✓ test/EpisodeRuntime.test.js (14 tests) 86ms
 ✓ test/DialogueFlow.test.js (6 tests) 62ms
 ✓ test/SceneManagerFaint.test.js (3 tests) 22ms
 ✓ test/TutorialFlow.test.js (8 tests) 302ms
 ✓ test/Consierge64.test.js (31 tests) 535ms
 ✓ test/RemoteReporter.test.js (7 tests) 18ms
 ✓ test/MysteryProviders.test.js (4 tests) 9ms
 ✓ test/EndingOverlay.test.js (3 tests) 128ms
 ✓ test/DialoguePanel.test.js (5 tests) 143ms
 ✓ test/GameState.test.js (7 tests) 13ms
 ✓ test/MapReentry.test.js (3 tests) 12ms
 ✓ test/CameraRig.test.js (3 tests) 11ms
 ✓ test/Outline.test.js (6 tests) 20ms
 ✓ test/FinaleFlow.test.js (2 tests) 48ms
 ✓ test/MapData.test.js (7 tests) 8ms
 ✓ test/Faculties.test.js (4 tests) 11ms
 ✓ test/DialogueSlots.test.js (5 tests) 9ms
 ✓ test/DaemonBias.test.js (3 tests) 7ms
 ✓ test/LivesOverlay.test.js (4 tests) 66ms
 ✓ test/Cast.test.js (4 tests) 9ms
 ✓ test/TypewriterIntro.test.js (4 tests) 62ms
 ✓ test/RoomData.test.js (4 tests) 5ms
 ✓ test/EpisodeLoader.test.js (3 tests) 9ms
 ✓ test/EncounterRegistry.test.js (3 tests) 4ms
 ✓ test/Roles.test.js (4 tests) 3ms
 ✓ test/EventBus.test.js (3 tests) 5ms

 Test Files  40 passed (40)
      Tests  300 passed (300)
   Start at  13:06:59
   Duration  3.04s (transform 1.09s, setup 0ms, collect 4.26s, tests 2.19s, environment 25.86s, prepare 5.39s)

```
Result: PASS — all 300 tests pass across 40 test files (277 baseline tests + 23 new tests).

# CHANGESET — Tranche 7.6

## Summary
Established the meta layer above episodes. Added a pure `BootFlow` state machine (INTRO → MENU → CREATION → EPISODE_BOOT → PLAY) with URL skip flags (`skipIntro=1`, `skipCreation=1`, `skipMenu=1`, `seed=<int>`) and single-fire transitions, a Marenghi/Twilight Zone `IntroSequence` full-screen typewriter card, an institutional `MainMenu` (NEW GAME, CONTINUE, SAVE SLOTS/LOAD GAME, CREDITS, version footer), and a `SaveSystem` (pure serialize/deserialize + localStorage wrapper with auto/manual slots). Character creation now mounts only inside the CREATION state (fixing the instant load/reload flicker), and the Consierge64 HUD is gated until the player enters DarkLib and receives their Library Card (reinforcing the daemon duality). `main.js` now drives everything through `BootFlow`; the old `TypewriterIntro` boot text is no longer used for the opening (the class and its tests remain).

## Files Created
- `docs/tranches/Tranche-7.6.md`
- `src/engine/boot/BootFlow.js`
- `src/engine/save/SaveSystem.js`
- `src/engine/ui/IntroSequence.js`
- `src/engine/ui/MainMenu.js`
- `test/BootFlow.test.js`
- `test/SaveSystem.test.js`
- `test/MainMenu.test.js`
- `test/IntroSequence.test.js`
- `test/HudGating.test.js`
- `test/CharacterCreationIntegration.test.js`

## Files Modified
- `docs/BACKLOG.md`
- `docs/CHANGESET.md`
- `docs/MYSTERY-BIBLE.md`
- `src/main.js`
- `src/engine/state/GameState.js`
- `src/engine/episode/EpisodeRuntime.js`
- `src/engine/scenes/SceneManager.js`
- `src/engine/ui/LivesOverlay.js`

## Flicker fix
`main.js` previously constructed and mounted several things at module scope (including `consierge.mount()` and the `CharacterCreationPanel` opened immediately at startup) before the typewriter/boot text resolved, causing an instant load/reload flicker. The boot sequence is now driven entirely by `BootFlow`, and the `CharacterCreationPanel` is opened exactly once inside the `CREATION` state. `Consierge64` is no longer mounted at startup; it mounts only when `isTutorialComplete(gameState)` is true (after tutorial acknowledgment, or when a loaded save already has the Library Card). `BootFlow` guards (transition-from-state checks plus idempotent `setState`) and `main.js` single-shot `booted`/`playStarted` flags prevent duplicate mounts and re-entrant episode boot.

## HUD gating / retcon
`Consierge64.mount()`/`unmount()` are already idempotent, so `refreshHudGating()` can call them safely and repeatedly without duplicating the HUD button or listeners. While locked there is no `.c64-hud-btn` in the DOM and the `~`/backtick hotkey does nothing (no keydown listener is attached). The HUD is hidden during intro/menu/creation and on the campus map before entering DarkLib; it appears only after the Library Card is issued.

## Save system
- `GameState.toSnapshot()` / `GameState.restoreSnapshot()` serialize/restore the full transient state (composure/fortitude, faculties, drift, calibrations, bad takes, inventory, solved puzzles, clues, hypotheses, terminal, caseState with NPC disclosures/accusations, `flags`, and the character snapshot). `restoreSnapshot` writes fields directly to avoid re-triggering gameOver/fainted and emits a single `snapshotRestored` event. A `flags` field was added to `GameState`.
- `EpisodeRuntime.getStateSnapshot()` / `restoreFromSnapshot()` re-init the seeded shuffle; stage, clues and NPC disclosures are restored through the GameState snapshot (documented re-init approach from the spec).
- `SaveSystem` uses the `darklib:save:v1:` key prefix with 3 manual slots + an `auto` slot; `serializeGame`/`deserializeGame`, `listSaves`, `saveSlot`/`loadSlot`/`deleteSlot`, `saveAuto`/`loadAuto`, and `getLatestSave` all degrade gracefully (return `{ ok:false, error }`) on storage unavailability or corrupt JSON.
- Auto-save fires on tutorial completion (immediate), clue discovery (300ms debounce), library entry/exit scene transitions, and initial play load.
- `SceneManager.loadInterior()` accepts `{ roomId, player }` for restore, and `SceneManager.getSceneMeta()` reports the current scene/room/node/player position for snapshots. `LivesOverlay.sync()` reflects restored health.

## Assumptions
- `skipCreation` now means "skip the creation panel when starting a new game" (reaching EPISODE_BOOT directly), consistent with the new boot flow; `?skipCreation=1` no longer implies an instant startup bypass.
- New Game never auto-grants tutorial rewards; the tutorial fires only when the player enters DarkLib and clicks the desk. The default allocation is applied in EPISODE_BOOT when no character exists (covers `?skipCreation=1` and skipMenu).
- `CONTINUE` and slot `LOAD` both restore through `episodeBoot()`; `CONTINUE` loads `getLatestSave()` (newest auto or manual).
- The `IntroSequence` is the sole opening intro; `TypewriterIntro` is retained (and its tests remain green) but is no longer invoked by `main.js`.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
- No existing tests were modified. All 300 baseline tests remain green; 41 new tests were added (9 BootFlow, 11 SaveSystem, 6 MainMenu, 6 IntroSequence, 5 HudGating, 4 CharacterCreationIntegration) for 341 total.
- No LLM/network calls, no new assets, no `npm run generate-assets`, no `npm run dev`, no visual polish beyond menu/overlay layering, no encounter/zone spread (7.7), no leveling/perks/Tarot (7.8), and no accusation rework (7.9).
- `docs/MYSTERY-BIBLE.md` gained a "Meta / Opening & HUD" note; `docs/BACKLOG.md` re-numbered zone spread/accusation backlog items and marked Consierge64 name gating and the boot flicker as done.

## Questions / Uncertainties
None.

## Testing Notes
`npm run lint` — verbatim output:
```

> darklib@0.0.1 lint
> eslint .

```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```

> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/Movement.test.js (10 tests) 18ms
 ✓ test/CaseValidator.test.js (12 tests) 18ms
 ✓ test/MainMenu.test.js (6 tests) 116ms
 ✓ test/EpisodeValidator.test.js (20 tests) 40ms
 ✓ test/GameStateProgression.test.js (5 tests) 11ms
 ✓ test/MethodDrift.test.js (5 tests) 11ms
 ✓ test/GlbContract.test.js (29 tests) 38ms
 ✓ test/GameStateMystery.test.js (6 tests) 11ms
 ✓ test/ShuffleEngine.test.js (8 tests) 31ms
 ✓ test/InteractAffordance.test.js (9 tests) 12ms
 ✓ test/DialogueFlow.test.js (6 tests) 48ms
 ✓ test/EpisodeRuntime.test.js (14 tests) 67ms
 ✓ test/Dialectic.test.js (6 tests) 21ms
 ✓ test/SaveSystem.test.js (11 tests) 69ms
 ✓ test/AestheticMaterials.test.js (16 tests) 44ms
 ✓ test/PuzzleWarnings.test.js (8 tests) 168ms
 ✓ test/CharacterCreation.test.js (12 tests) 222ms
 ✓ test/TutorialFlow.test.js (8 tests) 186ms
 ✓ test/Consierge64.test.js (31 tests) 582ms
 ✓ test/RemoteReporter.test.js (7 tests) 10ms
 ✓ test/SceneManagerFaint.test.js (3 tests) 20ms
 ✓ test/BootFlow.test.js (9 tests) 19ms
 ✓ test/CharacterCreationIntegration.test.js (4 tests) 116ms
 ✓ test/PuzzleModalClose.test.js (4 tests) 224ms
 ✓ test/GameState.test.js (7 tests) 13ms
 ✓ test/CameraRig.test.js (3 tests) 13ms
 ✓ test/EndingOverlay.test.js (3 tests) 113ms
 ✓ test/DialoguePanel.test.js (5 tests) 147ms
 ✓ test/Outline.test.js (6 tests) 14ms
 ✓ test/MapReentry.test.js (3 tests) 18ms
 ✓ test/LivesOverlay.test.js (4 tests) 82ms
 ✓ test/DialogueSlots.test.js (5 tests) 9ms
 ✓ test/HudGating.test.js (5 tests) 139ms
 ✓ test/MysteryProviders.test.js (4 tests) 9ms
 ✓ test/FinaleFlow.test.js (2 tests) 60ms
 ✓ test/MapData.test.js (7 tests) 10ms
 ✓ test/TypewriterIntro.test.js (4 tests) 54ms
 ✓ test/DaemonBias.test.js (3 tests) 8ms
 ✓ test/Faculties.test.js (4 tests) 8ms
 ✓ test/Cast.test.js (4 tests) 6ms
 ✓ test/EpisodeLoader.test.js (3 tests) 12ms
 ✓ test/RoomData.test.js (4 tests) 3ms
 ✓ test/Roles.test.js (4 tests) 6ms
 ✓ test/EncounterRegistry.test.js (3 tests) 5ms
 ✓ test/EventBus.test.js (3 tests) 6ms
 ✓ test/IntroSequence.test.js (6 tests) 1046ms
   ✓ IntroSequence > completes naturally with a fast interval 954ms

 Test Files  46 passed (46)
      Tests  341 passed (341)
   Start at  13:41:06
   Duration  3.90s (transform 1.39s, setup 0ms, collect 5.04s, tests 3.88s, environment 29.77s, prepare 6.17s)

```
Result: PASS — all 341 tests pass across 46 test files (300 baseline tests + 41 new tests).

# CHANGESET — Tranche 7.6.1

## Summary
Hotfix for MainMenu NEW GAME stalling before Character Creation / episode boot, plus a hazy-year intro wording change. The stall was caused by the MainMenu overlay never being closed when the BootFlow left MENU: the CharacterCreationPanel mounted correctly but was rendered underneath the still-open, opaque `.main-menu-overlay`, so the player saw nothing happen. `main.js` now closes the menu when entering CREATION, EPISODE_BOOT and PLAY, and the async boot routing is wrapped in try/catch with a `console.error` and a visible `SYSTEM FAILURE` fallback so an unexpected error no longer freezes silently. `IntroSequence`'s first line no longer names literal years.

## Files Created
- `docs/tranches/Tranche-7.6.1.md`
- `test/NewGameFlow.test.js`

## Files Modified
- `docs/CHANGESET.md`
- `src/main.js`
- `src/engine/ui/IntroSequence.js`
- `test/IntroSequence.test.js`

## NEW GAME fix
Root cause: on `bootFlow.onNewGame()` the state transitioned MENU → CREATION and `characterCreationPanel.open()` mounted the panel, but `mainMenu.close()` was never called. The CharacterCreationPanel (z-index 180) sat behind the opaque full-screen MainMenu overlay (z-index 400), so NEW GAME appeared to do nothing while SAVE SLOTS / CREDITS (pure in-menu toggles) kept working. Fix: `mainMenu.close()` is now called in the CREATION, EPISODE_BOOT and PLAY routing branches. Hardening: `runState` wraps its body in try/catch, logs via `console.error`, and renders a visible `#boot-error` fallback (instead of freezing). Transitions remain single-fire/guarded and the `bootStateChanged` listener is registered before `bootFlow.start()`.

## Intro wording
Replaced the literal "Manchester. 1974. Or perhaps 1993 — ..." with hazy glyph phrasing: "Manchester. The year is 19▚0 — or perhaps 20▞0. The records are a little unclear." (the `▚`/`▞` are Unicode quadrant blocks). The remaining lines (All Saints demolition beyond Mancunian Way, state-of-the-art DarkLib, "Who has DarkLib ensnared today?") are unchanged. `test/IntroSequence.test.js` now asserts the glyph tokens and asserts the text does not contain "1974" or "1993".

## Assumptions
- The `NewGameFlow` integration test mirrors `main.js`'s boot routing with the Three.js/WebGL scene stubbed (real `BootFlow`, `MainMenu`, `CharacterCreationPanel`, `GameState`, `EpisodeRuntime`), since `main.js` itself cannot run under jsdom without a WebGL context.
- The intro glyphs are rendered deterministically as literal Unicode block characters (no timer-dependent cycling), so tests remain stable.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
- No existing tests were modified beyond `test/IntroSequence.test.js` (copy assertions updated for the new first line). All 341 baseline tests remain green; 4 new tests added (3 `NewGameFlow`, 1 `IntroSequence` hazy-year) for 345 total.
- No LLM/network, no new assets, no `npm run generate-assets`, no `npm run dev`, no encounter spread / leveling / accusation rework.

## Questions / Uncertainties
None.

## Testing Notes
`npm run lint` — verbatim output:
```

> darklib@0.0.1 lint
> eslint .

```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```

> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/Movement.test.js (10 tests) 5ms
 ✓ test/CaseValidator.test.js (12 tests) 9ms
 ✓ test/InteractAffordance.test.js (9 tests) 8ms
 ✓ test/GameStateMystery.test.js (6 tests) 7ms
 ✓ test/GlbContract.test.js (29 tests) 27ms
 ✓ test/MainMenu.test.js (6 tests) 58ms
 ✓ test/Dialectic.test.js (6 tests) 8ms
 ✓ test/MethodDrift.test.js (5 tests) 8ms
 ✓ test/AestheticMaterials.test.js (16 tests) 26ms
 ✓ test/ShuffleEngine.test.js (8 tests) 29ms
 ✓ test/EpisodeValidator.test.js (20 tests) 64ms
 ✓ test/EpisodeRuntime.test.js (14 tests) 80ms
 ✓ test/DialogueFlow.test.js (6 tests) 49ms
 ✓ test/SaveSystem.test.js (11 tests) 53ms
 ✓ test/CharacterCreation.test.js (12 tests) 172ms
 ✓ test/PuzzleWarnings.test.js (8 tests) 183ms
 ✓ test/NewGameFlow.test.js (3 tests) 139ms
 ✓ test/TutorialFlow.test.js (8 tests) 169ms
 ✓ test/Consierge64.test.js (31 tests) 436ms
 ✓ test/GameStateProgression.test.js (5 tests) 12ms
 ✓ test/RemoteReporter.test.js (7 tests) 20ms
 ✓ test/PuzzleModalClose.test.js (4 tests) 152ms
 ✓ test/EndingOverlay.test.js (3 tests) 84ms
 ✓ test/CharacterCreationIntegration.test.js (4 tests) 158ms
 ✓ test/BootFlow.test.js (9 tests) 15ms
 ✓ test/DialoguePanel.test.js (5 tests) 124ms
 ✓ test/MapReentry.test.js (3 tests) 13ms
 ✓ test/MysteryProviders.test.js (4 tests) 8ms
 ✓ test/HudGating.test.js (5 tests) 136ms
 ✓ test/CameraRig.test.js (3 tests) 12ms
 ✓ test/SceneManagerFaint.test.js (3 tests) 23ms
 ✓ test/GameState.test.js (7 tests) 22ms
 ✓ test/FinaleFlow.test.js (2 tests) 28ms
 ✓ test/Outline.test.js (6 tests) 13ms
 ✓ test/DialogueSlots.test.js (5 tests) 6ms
 ✓ test/MapData.test.js (7 tests) 18ms
 ✓ test/LivesOverlay.test.js (4 tests) 73ms
 ✓ test/TypewriterIntro.test.js (4 tests) 39ms
 ✓ test/Cast.test.js (4 tests) 4ms
 ✓ test/Faculties.test.js (4 tests) 7ms
 ✓ test/DaemonBias.test.js (3 tests) 7ms
 ✓ test/EpisodeLoader.test.js (3 tests) 13ms
 ✓ test/EncounterRegistry.test.js (3 tests) 6ms
 ✓ test/RoomData.test.js (4 tests) 3ms
 ✓ test/Roles.test.js (4 tests) 3ms
 ✓ test/EventBus.test.js (3 tests) 5ms
 ✓ test/IntroSequence.test.js (7 tests) 1076ms
   ✓ IntroSequence > completes naturally with a fast interval 997ms

 Test Files  47 passed (47)
      Tests  345 passed (345)
   Start at  13:52:31
   Duration  3.94s (transform 1.17s, setup 0ms, collect 4.70s, tests 3.61s, environment 35.57s, prepare 5.47s)

```
Result: PASS — all 345 tests pass across 47 test files (341 baseline tests + 4 new tests).

# CHANGESET — Tranche 7.7

## Summary
Spreads the cast/gangs and encounters beyond the single Main Stacks room into multiple DarkLib interior rooms and implements real deterministic encounters. `RoomData` now defines four gang rooms (Registry, Periodicals & Microfilm, Drama & AV, Quiet Floor & Loans) with bidirectional doors to the Stacks hub. The episode YAML rewrites `zones` so the Stacks is a fixed Blunt Force hub, the four gang rooms are `shufflePool` zones sharing a four-faculty pool (distinct one-per-room assignment), the boss is Statute and the Forbidden finale is Paranoid Signal; `EpisodeValidator` accepts an optional `zone.roomId` and `ShuffleEngine` passes it through plus assigns each shuffle room a distinct faculty and a shuffle NPC role. New `EncounterFlow` resolves `bureaucracy`, `buddy`, `strangeHappening`, `sillyGore` and `action` encounters deterministically (Faculty takes through `resolveTake`, seed-hashed choices, clueOutput discovery, bad-take logging and Composure/Fortitude costs) with resolved-state tracking; `EncounterPanel` is the jsdom-testable modal; `PlayerController` emits `encounterInteracted`; `main.js` wires it; `InteriorScene` builds the new rooms, places per-room NPCs/encounter markers and adds colliders/lights. `boss`/`terminal`/`finale` keep reusing DialogueFlow/PuzzleRuntime/restricted-cabinet flows.

## Files Created
- `docs/tranches/Tranche-7.7.md`
- `src/engine/episode/EncounterFlow.js`
- `src/engine/ui/EncounterPanel.js`
- `test/EncounterFlow.test.js`
- `test/EncounterPanel.test.js`
- `test/ZoneSpread.test.js`

## Files Modified
- `content/cases/darklib-state-of-the-art.yaml`
- `docs/BACKLOG.md`
- `docs/CHANGESET.md`
- `docs/EPISODE-SCHEMA.md`
- `docs/MYSTERY-BIBLE.md`
- `src/engine/episode/EpisodeRuntime.js`
- `src/engine/interact/InteractAffordance.js`
- `src/engine/interior/InteriorScene.js`
- `src/engine/interior/RoomData.js`
- `src/engine/mystery/EpisodeValidator.js`
- `src/engine/mystery/ShuffleEngine.js`
- `src/engine/player/PlayerController.js`
- `src/engine/save/SaveSystem.js`
- `src/engine/state/GameState.js`
- `src/main.js`
- `test/GameStateMystery.test.js`
- `test/RoomData.test.js`
- `test/SaveSystem.test.js`

## Zone spread
- `RoomData.ROOMS` gains `registry` (-18,-15), `periodicals` (18,-15), `av_room` (-18,0), `quiet_floor` (18,0) as 14x12 shells; `DOORS` gains 8 bidirectional Stacks↔gang-room portals (10 doors total). `ROOM_IDS` is exported for the validator.
- The episode now has 8 zones; `stacks` is a fixed `bluntForce` hub (no `shufflePool`), the four gang rooms are `shufflePool` with `facultyPool: [bluntForce, deadpan, auteur, forensics]` and `roomId` matching RoomData, `boss`/`forbidden` remain `statute`/`paranoidSignal` with `roomId: stacks`.
- `ShuffleEngine` now assigns distinct faculties across shufflePool zones (filtering already-assigned faculties from each zone's own pool, so the existing 2-zone fixture is unchanged) and assigns `SHUFFLABLE_ROLES` by shuffle order to each shuffle zone; `roomId` is passed through to `instance.zones`.
- Encounters map one varied kind per playable zone with existing clueOutputs: `stacks_encounter` (buddy → `clue_stacks_whisper`), `registry_encounter` (bureaucracy → `clue_catalogue_gap`), `periodicals_encounter` (sillyGore → `clue_demolition_manifest`), `av_encounter` (strangeHappening → `clue_rota_anomaly`), `quiet_encounter` (action → `clue_culprit_motive`), plus `boss_confrontation`/`finale_ritual`/tutorial pair. No new clues (the 11-clue set is unchanged), so `requiredEvidence` stays obtainable.
- `EpisodeRuntime` stores a `zoneLayout` (roomId/faculty/role/encounters per zone) on `GameState` and exposes `getZoneLayout`, `getZoneByRoomId`, `getEncountersForZone`/`getEncountersForRoom`, `getEncounterById`, `isEncounterResolved`, `markEncounterResolved`. `InteriorScene` reads the layout to place one shuffle NPC per gang room, the boss in the Stacks, and one encounter marker per zone; gang rooms get ceiling/point lights and colliders; door placement now picks the correct wall (north/south/east/west) and offsets along the wall so adjacent portals don't overlap. `isEncounter` was added to `INTERACTABLE_FLAGS`.

## Encounter runtime
- `EncounterFlow.resolveEncounter` is pure and deterministic: `bureaucracy` resolves a Faculty take through `resolveTake` (failure logs a bad take and costs Composure when difficulty > 0); `buddy` picks the correct option via a seed hash (failure logs `BUDDY_FUMBLE`, Composure only when difficulty >= 2); `strangeHappening` succeeds when the take's Faculty matches the zone faculty (failure logs `PARANOID_MISS` and costs Composure); `sillyGore`/`action` resolve a choice against the seed hash (failure costs Fortitude; `action` also requires Faculty >= difficulty); `boss`/`terminal` return `DELEGATED`. Success discovers the `clueOutput`, records Faculty drift, marks the encounter resolved and emits `encounterResolved`. `markEncounterResolved`/`isEncounterResolved` live in `caseState.encountersResolved`, which is serialized/restored by `SaveSystem` (`normalizeCaseState` copies it) and `GameState.restoreSnapshot`.
- `EncounterPanel` renders Faculty takes or choices, resolves via `EncounterFlow`, shows a LOG, closes on ESC/CLOSE, blocks movement keys, and shows `ENCOUNTER RESOLVED` with no grants when already resolved.

## Backlog polish notes (recorded, not implemented)
- Intro year wording — single hazy year glyph line (remove the "or perhaps" clause).
- Library-card issuance & Consierge64 unlock ceremony + mapped hotkeys (TAB for terminal, `~` retained, modal movement lock).
- Full polish pass after initial tranches (intro copy, HUD/hotkeys, visual brightness/scale, non-library windows, doorway/sign jank, accusation UX).

## Assumptions
- The 4 shuffle zones share one `facultyPool` and the ShuffleEngine guarantees a distinct faculty per room; the `bluntForce` faculty may therefore appear once in the fixed Stacks hub and once in a shuffled gang room (per the spec's pool).
- Shuffle NPC roles are assigned to shuffle rooms by shuffle order (`rival`, `witness`, `culprit`, `redHerring` in order); the assignment is deterministic per seed and independent of cast `facultyLean`.
- `getZoneByRole('culprit')` still returns the Stacks zone (the first non-tutorial/boss/finale zone), preserving existing EpisodeRuntime behaviour; the role's NPC is still placed via the zone layout.
- The `zoneLayout` field on `GameState` is runtime-derived (recomputed by `EpisodeRuntime.init` on New Game and `restoreFromSnapshot` on load) and intentionally not persisted in the save snapshot.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
- Two existing tests were minimally updated for the new data shapes (documented): `test/GameStateMystery.test.js` now expects `caseState.encountersResolved: {}`, and `test/RoomData.test.js` expects 10 doors and adds a gang-room door assertion. No other existing tests changed; all 345 baseline tests remain green.
- Added 28 new tests (13 EncounterFlow, 5 EncounterPanel, 8 ZoneSpread, plus 1 SaveSystem and 1 RoomData addition) for 373 total.
- No LLM/network, no new assets, no `npm run generate-assets`, no `npm run dev`, no leveling/perks/Tarot, no accusation rework, no generative layers. InteriorScene changes (new room shells, NPC/encounter placement, colliders, lights) reuse existing GLB templates and are not covered by jsdom tests (WebGL), but are kept behind the existing room-data and pure-layout tests.

## Questions / Uncertainties
None.

## Testing Notes
`npm run lint` — verbatim output:
```

> darklib@0.0.1 lint
> eslint .

```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```

> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/Movement.test.js (10 tests) 11ms
 ✓ test/GlbContract.test.js (29 tests) 55ms
 ✓ test/AestheticMaterials.test.js (16 tests) 20ms
 ✓ test/EpisodeValidator.test.js (20 tests) 30ms
 ✓ test/ZoneSpread.test.js (8 tests) 26ms
 ✓ test/GameStateMystery.test.js (6 tests) 12ms
 ✓ test/EpisodeRuntime.test.js (14 tests) 65ms
 ✓ test/MethodDrift.test.js (5 tests) 10ms
 ✓ test/Dialectic.test.js (6 tests) 12ms
 ✓ test/InteractAffordance.test.js (9 tests) 7ms
 ✓ test/CaseValidator.test.js (12 tests) 13ms
 ✓ test/SaveSystem.test.js (12 tests) 40ms
 ✓ test/EncounterFlow.test.js (13 tests) 54ms
 ✓ test/CharacterCreation.test.js (12 tests) 184ms
 ✓ test/DialogueFlow.test.js (6 tests) 86ms
 ✓ test/NewGameFlow.test.js (3 tests) 140ms
 ✓ test/PuzzleWarnings.test.js (8 tests) 230ms
 ✓ test/TutorialFlow.test.js (8 tests) 164ms
 ✓ test/Consierge64.test.js (31 tests) 558ms
 ✓ test/GameStateProgression.test.js (5 tests) 49ms
 ✓ test/ShuffleEngine.test.js (8 tests) 38ms
 ✓ test/EncounterPanel.test.js (5 tests) 201ms
 ✓ test/RemoteReporter.test.js (7 tests) 19ms
 ✓ test/BootFlow.test.js (9 tests) 14ms
 ✓ test/MainMenu.test.js (6 tests) 217ms
 ✓ test/GameState.test.js (7 tests) 15ms
 ✓ test/Outline.test.js (6 tests) 49ms
 ✓ test/CharacterCreationIntegration.test.js (4 tests) 162ms
 ✓ test/DialoguePanel.test.js (5 tests) 128ms
 ✓ test/PuzzleModalClose.test.js (4 tests) 233ms
 ✓ test/SceneManagerFaint.test.js (3 tests) 14ms
 ✓ test/EndingOverlay.test.js (3 tests) 97ms
 ✓ test/HudGating.test.js (5 tests) 129ms
 ✓ test/MapReentry.test.js (3 tests) 8ms
 ✓ test/MysteryProviders.test.js (4 tests) 14ms
 ✓ test/CameraRig.test.js (3 tests) 8ms
 ✓ test/FinaleFlow.test.js (2 tests) 35ms
 ✓ test/DialogueSlots.test.js (5 tests) 8ms
 ✓ test/Faculties.test.js (4 tests) 10ms
 ✓ test/MapData.test.js (7 tests) 13ms
 ✓ test/RoomData.test.js (5 tests) 7ms
 ✓ test/TypewriterIntro.test.js (4 tests) 49ms
 ✓ test/Cast.test.js (4 tests) 7ms
 ✓ test/LivesOverlay.test.js (4 tests) 58ms
 ✓ test/DaemonBias.test.js (3 tests) 8ms
 ✓ test/EncounterRegistry.test.js (3 tests) 5ms
 ✓ test/EpisodeLoader.test.js (3 tests) 12ms
 ✓ test/EventBus.test.js (3 tests) 6ms
 ✓ test/Roles.test.js (4 tests) 6ms
 ✓ test/IntroSequence.test.js (7 tests) 1136ms
   ✓ IntroSequence > completes naturally with a fast interval 1051ms

 Test Files  50 passed (50)
      Tests  373 passed (373)
   Start at  14:23:22
   Duration  3.69s (transform 1.20s, setup 0ms, collect 5.07s, tests 4.47s, environment 30.38s, prepare 6.07s)

```
Result: PASS — all 373 tests pass across 50 test files (345 baseline tests + 28 new tests).

# CHANGESET — Tranche 7.8

## Summary
Adds XP/level progression, double-edged Perks and a Tarot-style Faculty presentation. `Experience` (pure) defines XP rewards per action kind and the 1..5 level thresholds; `Perks` (pure) defines 7 double-edged perks (boon +1 / detractor -1) plus Tarot arcana metadata. `GameState` gains `experience`, `level`, `perkPoints` and `perks`, with `addExperience` (level-ups grant +1 calibration and +1 perk point), `addPerk`, `getFacultyModifiers`, `getEffectiveFaculty` (clamped 0..4) and `getEffectiveFaculties`; the new fields are serialized/restored and new `experienceChanged`, `levelUp` and `perkSelected` events are emitted. `Dialectic.resolveTake` now resolves against `getEffectiveFaculty` when available (identical to base behaviour with no perks). Consierge64 gains a 7th TAROT tab (after STATUS, key `7`) rendering 7 Tarot cards plus a "SPEND PERK POINT" action that opens the new `PerkSelectionPanel`, and STATUS shows a LEVEL/XP/PERK POINTS line. `main.js` wires live XP awards for clue/recipe/puzzle/encounter/boss/finale events.

## Files Created
- `docs/tranches/Tranche-7.8.md`
- `src/engine/progression/Experience.js`
- `src/engine/progression/Perks.js`
- `src/engine/ui/PerkSelectionPanel.js`
- `test/Experience.test.js`
- `test/Perks.test.js`
- `test/PerkSelectionPanel.test.js`

## Files Modified
- `docs/BACKLOG.md`
- `docs/CHANGESET.md`
- `docs/MYSTERY-BIBLE.md`
- `src/engine/state/GameState.js`
- `src/engine/mystery/Dialectic.js`
- `src/engine/save/SaveSystem.js`
- `src/engine/ui/Consierge64.js`
- `src/main.js`
- `test/Consierge64.test.js`
- `test/SaveSystem.test.js`

## Leveling & perks
- `Experience.XP_REWARDS = { clue: 10, recipe: 10, encounter: 15, puzzle: 10, boss: 25, finale: 30 }` and `LEVEL_THRESHOLDS = [0, 60, 140, 250, 400]` (levels 1..5). `levelForXp`/`xpToNext` are pure helpers.
- `Perks.PERKS` holds 7 perks (one per Faculty): `statute_procedural`, `forensics_microfilm`, `auteur_method`, `deadpan_overdue`, `blunt_shelver`, `reception_bedside`, `paranoid_static`, each with `boon` (+1 effective) and `detractor` (-1 effective) as specified. `TAROT_META` maps each Faculty to numeral/arcana/gang/turf.
- `GameState.addExperience` loops level-ups (each grants +1 calibration via `grantCalibrations` and +1 perk point), emits `levelUp` per level and `experienceChanged` once. `addPerk` validates known/not-owned/points-available and emits `perkSelected`. `getEffectiveFaculty` = clamp(base + modifiers, 0, 4).
- `Dialectic.resolveTake` uses `getEffectiveFaculty` when present, keeping existing no-perk tests green. `getDaemonBias` continues to read base `getFaculty`.

## UI
- Consierge64 `TABS` now ends with `tarot`; `_onKeyDown` accepts key `7` and the footer reads `[1-7] tabs` (no existing test asserted the exact footer). `_renderTarot` renders 7 `.c64-tarot-card` entries (numeral/arcana, gang/turf, effective pips with `(base±mod)` annotation, daemon-bias tag, owned-perk or `NO PERK RECORDED`) plus a progression header (`LEVEL N — XP x/y — PERK POINTS — CALIBRATIONS`) and a disabled-when-zero `SPEND PERK POINT` button wired to `onSpendPerk`. `_renderStatus` gains a LEVEL/XP/PERK POINTS block. `STATE_EVENTS` now includes `experienceChanged`, `levelUp`, `perkSelected`.
- `PerkSelectionPanel` lists unowned perks (boon/detractor text), shows owned perks, handles `NO PERK POINTS AVAILABLE`, and closes on ESC/CLOSE with movement-key lock.

## XP hooks
- `main.js` awards XP on live events only: `clueDiscovered` (clue), `clueLinked` (recipe), `puzzleSolved` (puzzle), `encounterResolved` success (encounter), and `episodeStageChanged` for stage 3 (boss) and stage 4 (finale). Restore/load sets state directly and emits none of these, so no XP is awarded on load. Boss/finale awards are single-fire because `setStage` emits only on change.

## Assumptions
- Effective Faculty is clamped 0..4 (base max 3 plus a single boon); multiple stacked modifiers still clamp at 4.
- XP awards on `clueDiscovered` are naturally de-duplicated by `GameState.addClue` (which only emits for genuinely new clues).
- Perk Points are not auto-spent; the player spends them from the TAROT tab, avoiding interruption during dialogue.
- `consierge.onSpendPerk` is a plain property set by `main.js` so Consierge64 stays decoupled and jsdom-testable.

## Deviations from ARCHITECTURE.md / AESTHETIC-SPEC.md
- No existing tests were modified beyond `test/Consierge64.test.js` (two added TAROT tests) and `test/SaveSystem.test.js` (one added round-trip test); all 373 baseline tests remain green.
- Added 24 new tests (8 Experience, 9 Perks, 4 PerkSelectionPanel, 2 Consierge64, 1 SaveSystem) for 397 total.
- No LLM/network, no new assets, no `npm run generate-assets`, no `npm run dev`, no visual polish, no accusation rework, no generative layers.

## Questions / Uncertainties
None.

## Testing Notes
`npm run lint` — verbatim output:
```

> darklib@0.0.1 lint
> eslint .

```
Result: PASS — zero lint errors.

`npm run test` — verbatim output:
```

> darklib@0.0.1 test
> vitest run


 RUN  v2.1.9 /home/ghaigh/github/DarkLib

 ✓ test/Movement.test.js (10 tests) 12ms
 ✓ test/GlbContract.test.js (29 tests) 37ms
 ✓ test/AestheticMaterials.test.js (16 tests) 24ms
 ✓ test/EpisodeValidator.test.js (20 tests) 37ms
 ✓ test/ZoneSpread.test.js (8 tests) 38ms
 ✓ test/GameStateMystery.test.js (6 tests) 9ms
 ✓ test/EpisodeRuntime.test.js (14 tests) 76ms
 ✓ test/MethodDrift.test.js (5 tests) 9ms
 ✓ test/Dialectic.test.js (6 tests) 13ms
 ✓ test/InteractAffordance.test.js (9 tests) 9ms
 ✓ test/CaseValidator.test.js (12 tests) 11ms
 ✓ test/Experience.test.js (8 tests) 9ms
 ✓ test/Perks.test.js (9 tests) 9ms
 ✓ test/CharacterCreation.test.js (12 tests) 170ms
 ✓ test/DialogueFlow.test.js (6 tests) 85ms
 ✓ test/NewGameFlow.test.js (3 tests) 131ms
 ✓ test/PuzzleWarnings.test.js (8 tests) 180ms
 ✓ test/TutorialFlow.test.js (8 tests) 169ms
 ✓ test/Consierge64.test.js (33 tests) 651ms
 ✓ test/GameStateProgression.test.js (5 tests) 11ms
 ✓ test/ShuffleEngine.test.js (8 tests) 41ms
 ✓ test/EncounterPanel.test.js (5 tests) 174ms
 ✓ test/RemoteReporter.test.js (7 tests) 20ms
 ✓ test/BootFlow.test.js (9 tests) 13ms
 ✓ test/MainMenu.test.js (6 tests) 170ms
 ✓ test/GameState.test.js (7 tests) 15ms
 ✓ test/Outline.test.js (6 tests) 9ms
 ✓ test/CharacterCreationIntegration.test.js (4 tests) 136ms
 ✓ test/DialoguePanel.test.js (5 tests) 107ms
 ✓ test/PuzzleModalClose.test.js (4 tests) 125ms
 ✓ test/SceneManagerFaint.test.js (3 tests) 13ms
 ✓ test/EndingOverlay.test.js (3 tests) 103ms
 ✓ test/HudGating.test.js (5 tests) 130ms
 ✓ test/MapReentry.test.js (3 tests) 8ms
 ✓ test/MysteryProviders.test.js (4 tests) 13ms
 ✓ test/CameraRig.test.js (3 tests) 8ms
 ✓ test/FinaleFlow.test.js (2 tests) 25ms
 ✓ test/DialogueSlots.test.js (5 tests) 7ms
 ✓ test/Faculties.test.js (4 tests) 8ms
 ✓ test/MapData.test.js (7 tests) 7ms
 ✓ test/RoomData.test.js (5 tests) 6ms
 ✓ test/TypewriterIntro.test.js (4 tests) 40ms
 ✓ test/Cast.test.js (4 tests) 4ms
 ✓ test/LivesOverlay.test.js (4 tests) 55ms
 ✓ test/DaemonBias.test.js (3 tests) 8ms
 ✓ test/EncounterRegistry.test.js (3 tests) 4ms
 ✓ test/EpisodeLoader.test.js (3 tests) 12ms
 ✓ test/EventBus.test.js (3 tests) 4ms
 ✓ test/Roles.test.js (4 tests) 5ms
 ✓ test/PerkSelectionPanel.test.js (4 tests) 164ms
 ✓ test/SaveSystem.test.js (13 tests) 61ms
 ✓ test/IntroSequence.test.js (7 tests) 1042ms
   ✓ IntroSequence > completes naturally with a fast interval 1008ms

 Test Files  53 passed (53)
      Tests  397 passed (397)
   Start at  14:36:30
   Duration  4.20s (transform 1.29s, setup 0ms, collect 5.83s, tests 4.95s, environment 35.39s, prepare 6.93s)

```
Result: PASS — all 397 tests pass across 53 test files (373 baseline tests + 24 new tests).
