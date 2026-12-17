# TRANCHE 6D.4 — Campus Baseboard, Oxford Road, Mancunian Way Viaduct, Night Lighting, Signage Text & Camera Framing

## Goal
Make the exterior read as a Darkplace model-village set: a baseboard plinth, Oxford Road running diagonally bottom-left to top-right, Chester Street by the library entrance, the elevated Mancunian Way viaduct crossing over Oxford Road, tuned night lighting, CanvasTexture signage text, and a lower fixed orthographic camera that reveals the library’s brutalist ribbon windows and courtyard.

## Read first
- docs/ARCHITECTURE.md
- docs/AESTHETIC-SPEC.md
- docs/ASSET-PIPELINE.md
- docs/CHANGESET.md — 6D.3

## 1. Camera amendment
- Replace the current high top-down camera with a fixed orthographic 3/4 view:
  - 55–60° down from horizontal (30–35° elevation above ground).
  - Optional yaw 15–20°; start at 0° if yaw complicates baseboard/sign layout.
  - Orthographic half-height 22–24.
  - Fixed camera; no orbit/free camera.
- Update AESTHETIC-SPEC.md camera line.
- Record as a 6D.4 deviation/amendment.

## 2. Baseboard and ground
- Model-village plinth: tarmac top, concrete edge.
- Tarmac plane, grass verges, concrete kerbs.
- Fit to the new camera; baseboard edge should be visible as a deliberate diorama edge, not a bug.

## 3. Roads
- Oxford Road: diagonal bottom-left to top-right.
- Chester Street: along library entrance side, connecting to Oxford Road.
- Simple kerbs; lane markings only if cheap.
- Roads must be authored for the new camera and not intersect buildings.

## 4. Mancunian Way viaduct
- Elevated concrete viaduct top-left to right-middle, crossing over Oxford Road.
- Concrete piers, parapet/barrier, underside volume.
- Prefer a GLB asset if reusable; otherwise Three.js helpers.
- Budget: keep it background-level, not a second hero library.

## 5. Night lighting
- Cold blue-grey ambient + directional moonlight/sky light.
- Preserve emissive window_lit.
- No expensive post-processing, no real-time shadows on mobile.

## 6. Signage text
- CanvasTexture text planes, not geometry text.
- "JOHN DALTON LIBRARY" / "LIBRARY" / street names.
- Institutional monospace/typewriter type.
- Face the camera or use double-sided materials.
- Dispose textures on teardown where practical.

## 7. Tests and verification
- Pure camera config test if extracted.
- GLB contract tests remain green; update if viaduct.glb added.
- npm run generate-assets, npm run lint, npm run test.
- CHANGESET — Tranche 6D.4 appended.
- Commit: feat: tranche 6D.4 baseboard, roads, viaduct, lighting and lower camera

## Out of scope
- Instancing/LODs (6E), interiors (6F), post-processing/film grain/VHS (8), audio (9).
- No rebuild of 6D.3 window geometry unless the lower camera proves it still unreadable.
