# DarkLib Workflow

## Roles
- **Chat (design):** reads tranche spec + four contract docs, produces a precise implementation brief (files, signatures, behaviour, tests, acceptance criteria, out-of-scope, deviations).
- **OpenCode (implementation):** applies the brief, runs `npm run test` and `npm run lint`, fixes to green, appends a `CHANGESET — Tranche X` section with verbatim output, reports inconsistencies instead of inventing behaviour.
- **Human (gates):** runs `npm run generate-assets` when assets change, runs `npm run dev` for visual verification, reviews CHANGESET deviations/questions, approves commit and next tranche.

## Per-tranche loop
1. Read `docs/tranches/Tranche-X.md` plus `REQUIREMENTS.md`, `ARCHITECTURE.md`, `AESTHETIC-SPEC.md`, `CHANGESET.md`.
2. Chat produces the implementation brief; front-load OpenCode with exact constraints and any required fixes.
3. OpenCode implements and appends CHANGESET with verbatim `npm run test` / `npm run lint` output.
4. Human gate: `npm run generate-assets` if assets changed; `npm run dev` visual check.
5. Chat reviews Deviations / Questions in CHANGESET; accept or revise spec.
6. Commit.

## Standing rules
- Four-file contract: REQUIREMENTS, ARCHITECTURE, AESTHETIC-SPEC, CHANGESET.
- Engine/content separation: puzzles in YAML, tooling in `tools/`, docs in `docs/`, engine in `src/engine/`.
- Rendering: no `MeshStandardMaterial` / PBR unless explicitly approved. Current: `MeshLambertMaterial` with `flatShading: true`; Toon/outlines deferred to 6B.
- Async init (`MapScene.init`, `AssetLoader.loadAsset`) must be awaited by callers; `SceneManager` owns map↔interior fades.
- Batch Blender runs go through `npm run generate-assets` only (handles WSL paths, `--factory-startup` to avoid MCP Ultra port 9876 conflict, exit codes, output verification).
- Every tranche ends with verbatim test/lint output in `docs/CHANGESET.md`.