# TRANCHE 6D.2 — Library Facade Correction & Camera/Background Framing

## Goal
Correct the hero library to the John Dalton Building reference (1974, five storeys, continuous slanting windows on the top four floors separated by concrete frames, glass link) and adjust the Three.js camera/background so the set reads as a framed night exterior rather than a tiny cluster in a brown field.

## Read first
- docs/ARCHITECTURE.md
- docs/AESTHETIC-SPEC.md
- docs/ASSET-PIPELINE.md
- docs/CHANGESET.md — 6D.1

## 1. Library generator (tools/generators/library.py)

Reference: John Dalton Building, 1974, W. Heppell. Five storeys; continuous slanting windows on the top four floors separated by concrete frames; glass walkway.

Changes:
- Reduce to five storeys: ground floor + four upper floors.
- Upper four floors: continuous ribbon windows spanning each facade, recessed into the concrete frame. Glazing panels should be slanted/angled relative to the facade (not flat vertical grids) to evoke the continuous slanting windows. Separate each floor’s band with a protruding concrete horizontal band.
- Keep vertical concrete piers for rhythm.
- Ground floor: entrance bay, steps, canopy, door plate (DL_Entrance), sign plate (DL_Sign).
- Rooftop: low parapet, 2–3 plant boxes, antenna mast + cross-arm.
- Add a short glass-link stub on one side at first-floor level (DL_Window_Dark/DL_Window_Lit) suggesting the walkway to another block.
- Deterministic lit/dark hash on window segments (~30% DL_Window_Lit).
- Keep joined mesh name "Library", base-centre origin, min Z 0, flat shading, DL_* materials before join.
- Tris <= 3000; file <= 600 KB.

## 2. Camera and background

- Orthographic camera: reduce frustum size so the campus set fills more of the viewport. Current framing makes buildings small; aim for the library and nearby props to occupy a readable central area.
- Background: set to cold blue-grey night (e.g. 0x1c2328). Do not add baseboard, paths, kerbs, or grass yet.
- Keep lighting rig unchanged except background; night lighting tune is 6D.3.

## 3. Tests and verification

- GLB contract tests remain valid: library materials list, node name, budget, base minY, no Tree node.
- npm run generate-assets, npm run lint, npm run test.
- CHANGESET — Tranche 6D.2 appended.
- Commit: feat: tranche 6D.2 library facade correction and camera framing

## Out of scope
- Baseboard, paths, kerbs, grass (6D.3).
- Signage text textures (6D.3).
- Lighting tune beyond background colour (6D.3).
- Instancing/LODs (6E), interiors (6F), post-processing/audio (8/9).
