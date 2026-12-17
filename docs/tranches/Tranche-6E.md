# TRANCHE 6E — Instancing, Merged Geometry, LODs & Mobile Performance Budgets

> Sequencing note: deferred until after 6F (interiors) and 7 (content), when repeated geometry justifies instancing/LODs.
> **STATUS: PLACEHOLDER** — scope subject to refinement after preceding tranches land.

## Goal
Optimize repeated geometry and hero assets to meet mobile performance budgets
without changing the established art direction.

## Deliverables
- Replace repeated individual meshes with `InstancedMesh` or merged static geometry
  for trees, lamps, facade modules, windows, kerbs, etc.
- Add LOD chains for hero buildings/props where justified; optional
  `gltfpack`/`meshopt` compression if budgets require.
- Enforce Aesthetic/Requirements performance constraints: pixel ratio <= 1.5, no
  MSAA, textures <= 1024px, no real-time shadows initially, draw-call audit.
- Verify touch/mouse parity and mobile loading/rendering budget.

## Out of Scope
- No new art direction changes.
- No new puzzle content.
- No post-processing or audio.

## Dependencies
- Tranche 6D (exterior set and hero library) and Tranche 6F (interior set) for the
  geometry being optimized.
- Tranche 6C (asset budgets and manifest-driven generation).
