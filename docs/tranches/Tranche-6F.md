# TRANCHE 6F — Interior Set Sculpting & Institutional Atmosphere

> Sequencing note: implemented after 6G (player/movement overhaul), before 6E.

## Goal
Replace primitive interior geometry with sculpted Blender assets and an institutional 1970s/80s library atmosphere: brown institutional carpet, off-white walls with skirting, dull green accents, ceiling tiles, reception/terminal desk with CRT, card catalogue, bookshelves, door portals, ceiling lights, wall notices/posters, and flickering muted green-yellow point lights. Rename visible exterior/library signage to "DARKLIB".

## Read first
- `docs/ARCHITECTURE.md`
- `docs/AESTHETIC-SPEC.md`
- `docs/ASSET-PIPELINE.md`
- `docs/CHANGESET.md` — 6G, 6D.5

## 1. Signage rename
- Sign board main text: `"DARKLIB"`.
- Library entrance plate: `"DARKLIB"`.
- Remove visible `"JOHN DALTON"` text strings from `src/`; keep the monospace CanvasTexture signage style and 2D planes (no text geometry or external image files).
- Street-name signs (`OXFORD ROAD`, `CHESTER STREET`, `MANCUNIAN WAY`) remain unchanged.

## 2. Palette, materials & manifest
- Add interior palette keys in `src/engine/map/AestheticPalette.js`:
  - `carpet_brown: 0x5a3e2b`
  - `wall_offwhite: 0xc9c5b8`
  - `accent_green: 0x4f6b52`
  - `ceiling_tile: 0xb8b4a6`
  - `desk_wood: 0x4a3828`
  - `metal_dark: 0x3a3d3f`
  - `screen_green: 0x7a9a5a`
  - `door_green: 0x455e48`
- Map `DL_Carpet`, `DL_Wall`, `DL_Accent_Green`, `DL_Ceiling`, `DL_Desk`, `DL_Metal`, `DL_Screen`, `DL_Door`.
- `src/engine/map/AestheticMaterials.js`: add `screen_green` to `EMISSIVE_PALETTE_KEYS` with a soft emissive intensity of `0.6`; keep `window_lit` emissive at `0.8`. The shared glass sheen map applies only to `window_dark`/`window_lit` — never interior materials. All interior materials remain toon-only (`MeshToonMaterial`).
- `tools/generators/common.py`: add all eight new `DL_*` interior colours matching the palette.
- `tools/asset_manifest.json`: add the eight `material_contract` entries and five asset entries with exact budgets and materials:
  - `terminal_desk`: builder `generators.interior_props:build_terminal_desk`, `max_tris 900`, `max_kb 180`, materials `[DL_Desk, DL_Metal, DL_Screen]`
  - `card_catalogue`: builder `generators.interior_props:build_card_catalogue`, `max_tris 500`, `max_kb 120`, materials `[DL_Desk, DL_Metal, DL_Sign]`
  - `bookshelf`: builder `generators.interior_props:build_bookshelf`, `max_tris 650`, `max_kb 140`, materials `[DL_Desk, DL_Accent_Green, DL_Carpet]`
  - `door_portal`: builder `generators.interior_props:build_door_portal`, `max_tris 300`, `max_kb 80`, materials `[DL_Door, DL_Metal, DL_Window_Dark]`
  - `ceiling_light`: builder `generators.interior_props:build_ceiling_light`, `max_tris 200`, `max_kb 60`, materials `[DL_Metal, DL_Screen]`

## 3. Blender props (`tools/generators/interior_props.py`)
- Five flat-shaded, low-poly props built with `DL_*` materials assigned before joining; each exports a single joined mesh with node names `TerminalDesk`, `CardCatalogue`, `Bookshelf`, `DoorPortal`, `CeilingLight`, base-centre origin with min Z = 0 (Blender Z-up / glTF Y-up), front facing -Y in Blender (glTF +Z).
- `TerminalDesk`: chunky ~2.4 x 1.0 x 1.05 reception desk with desk top, twin pedestals, drawers with metal pulls, boxy CRT with emissive `DL_Screen`, keyboard and metal trim.
- `CardCatalogue`: wooden drawer cabinet ~1.6 x 0.6 x 1.35 with a 3 x 5 drawer grid, metal pulls and cream `DL_Sign` sign plate.
- `Bookshelf`: tall ~2.2 x 0.45 x 2.6 unit with five shelf rows and blocky books in dull green and brown carpet tones.
- `DoorPortal`: ~1.4 x 0.22 x 2.4 dull-green door with dark metal frame, small wired-glass `DL_Window_Dark` window with metal wire bars, handle, push plate and kick plate.
- `CeilingLight`: ~1.4 x 0.26 x 0.14 dark metal housing with twin fluorescent `DL_Screen` tubes.

## 4. Interior scene (`InteriorAssets.js`, `InteriorScene.js`)
- Toon materials only; procedural 512px linear-filtered `CanvasTexture`s for brown carpet, off-white walls with green skirting, acoustic ceiling tiles, and notices/posters; all textures/materials/geometries disposed on room reload and scene dispose.
- Cutaway institutional shell: carpet floor, full-height back/right walls, low cutaway front/left walls with dull-green caps, downward-facing ceiling tile plane plus visible ceiling-tile perimeter border.
- Entrance: terminal desk with `isTerminal` + `puzzleId: 'library-card-catalogue'` on its hit meshes, card catalogue prop, door portal to stacks, exit door portal on the east wall, 2 ceiling light fixtures and 2 flickering muted green-yellow point lights.
- Stacks: bookshelf rows/walls framing a clear central aisle and door clearance, door portal back to entrance, 3 ceiling light fixtures and 3 flickering muted green-yellow point lights.
- Fixed orthographic 3/4 interior camera consistent with the exterior: ~32° elevation, tight per-room half-height, fixed composition.
- Low ambient + soft directional fill, no shadows (`castShadow = false`).
- Preserve `RoomData`/`DOORS` layout, raycast door/terminal interactions, and `player.glb` movement/bounds/colliders. Add furniture colliders that keep doors and the central aisle clear.

## 5. Tests & verification
- Add GLB contract coverage for the five new assets: exact material sets, node names, single joined mesh, triangle budgets and base min Y ~ 0; add interior material contract, palette and `DL_Screen` emissive assertions.
- Keep all 87 existing tests green; lint must report zero errors.
- Run `npm run generate-assets`, `npm run lint`, `npm run test`; append `CHANGESET — Tranche 6F` with verbatim outputs; do not run `npm run dev` (user visual gate).
- Commit message: `feat: tranche 6F interior set sculpting and DarkLib signage`.

## Out of scope
- Instancing/LODs (6E, deferred until after 6F/7).
- Puzzle content expansion (7).
- Post-processing/audio (8/9).
- Do not change existing 9 GLB assets or the `npm run generate-assets` batch entrypoint (WSL wrapper, `--factory-startup`).
