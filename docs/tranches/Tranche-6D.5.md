# TRANCHE 6D.5 — John Dalton Window Proportions & Glass Sheen

## Goal
Make the hero library glazing read like the John Dalton Building reference: tall glass ribbons clearly taller than the concrete bands, fully visible from the 32° fixed 3/4 camera, with slender mullions, occasional tilted hopper panes, and a blue-grey reflective glass sheen instead of flat black voids.

## Read first
- docs/ARCHITECTURE.md
- docs/AESTHETIC-SPEC.md
- docs/ASSET-PIPELINE.md
- docs/CHANGESET.md — 6D.4

## 1. Palette
- window_dark: 0x2b3c47 (slate blue-grey glass)
- window_lit: 0xc8b04a (nicotine yellow, emissive)

## 2. Procedural glass sheen (AestheticMaterials.js)
- Shared lazy DataTexture (64x64 RGBA) with diagonal blue-white reflection streak and subtle vertical pane line, LinearFilter, no mipmaps.
- Applied as map to window_dark and window_lit toon materials; optional emissiveMap for window_lit.
- Other materials untextured.

## 3. Library generator
- Ground 3.2m + four upper floors ~2.45m (~13.0m total).
- Concrete bands ~0.50m tall, protrude ~0.13m.
- Glass ribbon ~1.80-1.90m tall, recess ~0.08m, slant ~6-7° (top recessed ~0.20m), slender mullions ~0.06m.
- Deterministic hopper panes (~1 in 8) tilted outward ~12°, DL_Window_Dark.
- Outer and inner courtyard ribbons; <=3000 tris; keep 9 materials, Library node, base-centre, minY 0.

## 4. Tests & verification
- AestheticMaterials tests for window map/emissive and non-window no map.
- GLB contract library <=3000 tris, 9 materials, no Tree node.
- npm run generate-assets, lint, test; CHANGESET appended.
- Commit: feat: tranche 6D.5 library window proportions and glass sheen

## Out of scope
- Movement/player overhaul (6G), instancing/LODs (6E), interiors (6F), post-processing/audio (8/9).
