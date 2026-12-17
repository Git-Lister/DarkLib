# TRANCHE 6D.1 — Hero Library Sculpt & Exterior Prop Set (Blender)

## Goal
Replace the placeholder library and primitive exterior with sculpted Darkplace model-village assets: a 1970s concrete-and-glass institutional block with window bands, entrance canopy, rooftop mast and signage plate; a gnarled dead tree; lamp posts; a directional signpost; a large blank sign board; and a generic secondary campus building for the non-library nodes. Wire them into the map so the exterior reads as a set rather than primitives.

## Read first
- docs/ARCHITECTURE.md
- docs/AESTHETIC-SPEC.md
- docs/ASSET-PIPELINE.md
- docs/WORKFLOW.md
- docs/CHANGESET.md — 6C

## 1. Palette additions (src/engine/map/AestheticPalette.js)

Add to EXTERIOR_PALETTE:
- window_dark: 0x1a1f22
- window_lit: 0xc8b04a   // nicotine yellow, emissive
- entrance: 0x2c2620
- sign: 0xd8d2bd
- mast: 0x3c3c3c
- kerb: 0x777672         // placeholder for 6D.2
- tarmac: 0x2c2c2f       // placeholder for 6D.2
- grass: 0x2b3b22        // placeholder for 6D.2

Add to MATERIAL_NAME_TO_PALETTE_KEY:
- DL_Window_Dark: 'window_dark'
- DL_Window_Lit: 'window_lit'
- DL_Entrance: 'entrance'
- DL_Sign: 'sign'
- DL_Mast: 'mast'

## 2. Emissive support (src/engine/map/AestheticMaterials.js)

- Export EMISSIVE_PALETTE_KEYS = new Set(['window_lit']).
- createToonMaterial(color, { paletteKey } = {}): if paletteKey in EMISSIVE_PALETTE_KEYS, set material.emissive = new Color(color) and emissiveIntensity = 0.8. Otherwise leave emissive black.
- applyAestheticMaterials: resolve palette key (userData.paletteKey or MATERIAL_NAME_TO_PALETTE_KEY[material.name] or fallback 'concrete') and pass it to createToonMaterial.
- Keep gradient singleton and disposal behavior unchanged.

## 3. Manifest updates (tools/asset_manifest.json)

Material contract additions (DL_* with base colours matching palette above).
Assets entries:
- tree: keep existing (prop, 60 tris, 100 KB, DL_Trunk/DL_Canopy)
- library: building, builder generators.library:build_library, max_tris 3000, max_kb 600, materials [DL_Concrete, DL_Roof, DL_Window_Dark, DL_Window_Lit, DL_Entrance, DL_Sign, DL_Mast]
- building_generic: building, builder generators.building_generic:build_generic, max_tris 1500, max_kb 300, materials [DL_Concrete, DL_Roof, DL_Window_Dark, DL_Window_Lit]
- dead_tree: prop, builder generators.dead_tree:build_dead_tree, max_tris 500, max_kb 200, materials [DL_Trunk]
- lamp_post: prop, builder generators.lamp_post:build_lamp_post, max_tris 120, max_kb 80, materials [DL_Mast, DL_Window_Lit]
- signpost: prop, builder generators.signpost:build_signpost, max_tris 100, max_kb 80, materials [DL_Mast, DL_Sign]
- sign_board: prop, builder generators.sign_board:build_sign_board, max_tris 80, max_kb 80, materials [DL_Sign, DL_Mast]

## 4. Generator modules (tools/generators/)

Use helpers from common.py. Assign DL_* materials before join. Flat shade. finalize_asset (base-centre, minZ=0). One joined mesh per glb with the required name.

### library.py — build_library()
Sculpted institutional block. Suggested proportions (adjust to map spacing inspected from MapData.js, roughly 2–3x previous footprint, ensure no node overlap):
- Main block ~16 wide (X) x 8 deep (Y) x 12 tall (Z), DL_Concrete
- Vertical entrance/stairs bay protruding ~2 forward at front centre
- Entrance canopy: flat slab at ~Z 2.5, projecting ~2.5, width ~6, DL_Roof
- Door recess: dark plate under canopy, DL_Entrance
- Roof parapet rim, DL_Roof
- Rooftop plant boxes (2–3 low volumes), DL_Roof
- Antenna mast: stacked thin cylinders + short cross-arm, total ~4–5 above roof, DL_Mast
- Window bands on all four facades: per floor (7 floors) rows of window panels. Panels as thin boxes recessed slightly into facade (not floating quads). Deterministic lit/dark via simple hash of (floor, col, side): ~30% DL_Window_Lit, rest DL_Window_Dark.
- A couple of vertical concrete piers (protruding narrow strips) for rhythm, DL_Concrete
- Sign plate: cream plate on front near entrance, DL_Sign (no text geometry; texture later in 6D.2)
- Join as mesh "Library". Keep tris <= 3000.

### building_generic.py — build_generic()
Secondary building: ~10 wide x 7 deep x 8 tall, 4–5 floors, window bands on 3–4 sides (same lit/dark hash), flat roof + small parapet. DL_Concrete/DL_Roof/DL_Window_Dark/DL_Window_Lit. Mesh "BuildingGeneric". Tris <= 1500.

### dead_tree.py — build_dead_tree()
Gnarled dead tree: thick twisted tapered trunk (stack of angled cylinders/prisms), 3–5 main branches angling up/out, each with 1–2 sub-branches. All DL_Trunk. No leaves. Mesh "DeadTree". Tris <= 500.

### lamp_post.py — build_lamp_post()
Slender pole ~5 tall (DL_Mast), small lamp housing at top (DL_Mast), lit lens under housing (DL_Window_Lit). Mesh "LampPost".

### signpost.py — build_signpost()
Pole ~3.5 tall (DL_Mast), 2–3 arrow plates (thin boxes) at different heights pointing left/right (DL_Sign). Mesh "Signpost".

### sign_board.py — build_sign_board()
Two short posts ~2 tall (DL_Mast) holding large cream board ~5 wide x 2.5 tall, bottom ~1.5 off ground (DL_Sign). Blank face (texture later). Mesh "SignBoard".

## 5. Engine wiring

### MapAssets.js
- Add async createDeadTreeMesh(), createLampPostMesh(), createSignpostMesh(), createSignBoardMesh() using AssetLoader with paths /assets/blender/dead_tree.glb etc., following existing pattern (clone cached scene, return mesh).
- Update createBuildingMesh(color, assetPath): if assetPath provided load it; else load '/assets/blender/building_generic.glb'. Keep BoxGeometry only as catch fallback if load fails.
- Ensure loaded assets get applyAestheticMaterials with outline=false unless path in OUTLINE_ASSET_PATHS.

### MapScene.js
- Library: still library.glb, applyAestheticMaterials(root, { outline: true }).
- Other node buildings: pass '/assets/blender/building_generic.glb' to createBuildingMesh.
- Place dead_tree near library node (offset e.g. +6 X, -2 on the axis OpenCode inspects), rotated slightly.
- Place sign_board in front of library entrance (offset along the facade normal).
- Place 2–4 lamp posts near library and along visible path lines if available (else near nodes).
- Place 1–2 signposts near node junctions.
- Keep tree.glb instances where they are (scale appropriately relative to new building heights).
- OUTLINE_ASSET_PATHS remains library only (no outlines on props/trees).

## 6. Tests

- Extend GLB contract tests (or add test/GlbNaming.test.js) with assertions:
  - library.glb: materials include DL_Concrete, DL_Roof, DL_Window_Dark, DL_Window_Lit, DL_Entrance, DL_Sign, DL_Mast; node name "Library"; tris <= 3000; no node matching /tree/i; base minY ~0.
  - building_generic.glb: materials include DL_Concrete, DL_Roof, DL_Window_Dark, DL_Window_Lit; node "BuildingGeneric"; tris <= 1500.
  - dead_tree.glb: DL_Trunk; node "DeadTree"; tris <= 500.
  - lamp_post.glb: DL_Mast, DL_Window_Lit.
  - signpost.glb: DL_Mast, DL_Sign.
  - sign_board.glb: DL_Sign, DL_Mast.
- Add emissive test to test/AestheticMaterials.test.js: createToonMaterial with paletteKey 'window_lit' yields MeshToonMaterial with non-black emissive; paletteKey 'concrete' yields black emissive.
- Keep all existing tests passing.

## 7. Verification & CHANGESET

- npm run generate-assets (7 glbs + previews/index.html)
- npm run lint, npm run test
- Append CHANGESET — Tranche 6D.1 with files created/modified, assumptions, deviations, questions, verbatim outputs
- Commit

## Out of scope
- No Three.js baseboard (tarmac/kerbs/grass), no lighting/camera retune, no sign text texture — these are 6D.2.
- No instancing/LODs (6E), no interior work (6F).
- No changes to existing outline rules, no PBR/Standard/Physical materials.
