# TRANCHE 6F — Interior Set Sculpting & Institutional Atmosphere

> Sequencing note: implemented after 6G (player/movement overhaul), before 6E.
> **STATUS: PLACEHOLDER** — scope subject to refinement after preceding tranches land.

## Goal
Replace primitive interior geometry with sculpted Blender assets matching the
Tranche 6D fidelity and the institutional interior aesthetic.

## Deliverables
- Library entrance and stacks: reception/terminal desk, card catalogue, bookshelves,
  doors, ceiling tiles, brown institutional carpet, off-white walls, dull green
  accents, notices/posters.
- Flickering fluorescent yellow-green interior point lights (2–4 muted point lights
  per spec) and an orthographic 3/4 interior camera consistent with the exterior.
- Align door portals, collision/click interactables, and terminal placement with
  `PlayerController` and `RoomData`.

## Out of Scope
- No exterior rework (6D).
- No puzzle logic expansion beyond wiring existing terminal/puzzle hooks.
- No post-processing or audio.

## Dependencies
- Tranche 6C (modular generator, material/texture contracts).
- Tranche 6D (fidelity baseline, palette and lighting direction).
