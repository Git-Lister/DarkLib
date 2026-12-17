# TRANCHE 6D.3 — John Dalton Courtyard Library, Brutalist Ribbon Windows & Dead Tree Polish

## Goal
Rebuild the hero library to match the John Dalton Building (1974) reference: a square perimeter block with a central courtyard, continuous slanted dark-glass ribbon windows separated by heavy protruding concrete horizontal bands on all upper floors (visible from the top-down orthographic camera), vertical mullions/piers, a teal glass ground-floor entrance portal on the Chester Street (+Z) side, and a properly scaled hero dead tree.

## Read first
- docs/ARCHITECTURE.md
- docs/AESTHETIC-SPEC.md
- docs/ASSET-PIPELINE.md
- docs/CHANGESET.md — 6D.2

## 1. Palette & manifest
- AestheticPalette.js: add entrance_glass: 0x3f9696; add DL_Grass -> grass, DL_Entrance_Glass -> entrance_glass.
- Manifest: add DL_Grass (grass) and DL_Entrance_Glass (entrance_glass) material entries; library materials [DL_Concrete, DL_Roof, DL_Window_Dark, DL_Window_Lit, DL_Entrance, DL_Entrance_Glass, DL_Sign, DL_Mast, DL_Grass], max_tris 3000, max_kb 600.

## 2. Library generator (tools/generators/library.py)
- Outer footprint 15 x 13 (X x Y), central courtyard 7 x 5, wing depth 4m, height 12.0 (ground 3.2 + 4 x 2.2).
- Courtyard slab z=0.05 DL_Grass.
- Upper 4 floors, outer and inner facades: continuous slanted glass ribbons.
  - Slant: bottom edge at facade plane, top recessed inward 0.35–0.45m so panels face upward/outward and are visible from the 15–20 deg top-down ortho camera.
  - Protruding DL_Concrete horizontal bands between floors (0.35m protrusion, 0.45m height).
  - Vertical concrete mullions/piers and corner piers.
  - Deterministic ~30% DL_Window_Lit via window_is_lit.
  - Panel counts: 5–6 outer segments/side/floor, 3 inner segments/side/floor; tune to stay <= 3000 tris.
- Ground floor +Z entrance: projecting teal DL_Entrance_Glass portal (~6.0 x 2.8 x 2.0), recessed DL_Entrance door, steps/plinth, DL_Sign plate above.
- Roof: flat ring around courtyard void, parapet, 2–3 plant boxes, DL_Mast antenna + cross-arm.
- Joined mesh "Library", base-centre, min Z 0, flat shading, DL_* materials before join.

## 3. Dead tree (tools/generators/dead_tree.py)
- Gnarled twisted trunk (~0.5 base radius, 2–3 angled segments), 4–5 thick crooked branches to ~4.5–5m, sub-twigs. DL_Trunk only. <= 500 tris. Node "DeadTree".
- MapScene: scale dead tree ~1.6–2.0x near library at ~(8.5, 0, 0.5).

## 4. Camera & placement
- Keep orthographic half-height 18, background 0x1c2328.
- Library +Z faces sign_board at (0,0,9).

## 5. Verification
- npm run generate-assets, npm run lint, npm run test; GLB contract updated for new library materials; 63+ tests green.
- CHANGESET — Tranche 6D.3 appended.
- Commit: feat: tranche 6D.3 John Dalton courtyard library, brutalist windows and dead tree polish

## Out of scope
- Baseboard, Oxford Road, Mancunian Way viaduct, lighting retune, signage text textures (6D.4).
- Instancing/LODs (6E), interiors (6F), post-processing/audio (8/9).
