# TRANCHE 6C — Modular Blender Generator, Material/Texture Contracts & Preview Sheets

> **STATUS: PLACEHOLDER** — scope subject to refinement after preceding tranches land.

## Goal
Refactor the asset pipeline into a modular, budget-enforced generator with formal
material/texture contracts and headless preview sheets.

## Deliverables
- Refactor `tools/generate_assets.py` from a monolithic script to modular per-asset
  generation (separate asset functions/modules or manifest-driven).
- Fix scene isolation between exports: clear/isolate the scene per asset so
  `library.glb` no longer contains a stray Tree mesh (noted in the 6B CHANGESET).
- Define and enforce asset budgets: triangle counts (buildings 500–3000 tris; props
  50–500 tris; model-railway tree 3–4 polygons target), file-size checks, origin at
  base centre, transforms applied, no subdivision, flat shading, embedded textures,
  `.glb` export.
- Formalize the `DL_*` material naming contract and texture/UV slot conventions
  (512–1024px, linear filtering by default).
- Add headless preview render/contact sheet generation (e.g. Blender background
  EEVEE/Workbench PNGs into `public/assets/blender/previews` or
  `docs/asset-previews`) for visual inspection without opening the GUI.
- Keep `npm run generate-assets` as the sole batch entrypoint; preserve
  `--factory-startup` and WSL wrapper behavior.

## Out of Scope
- No final hero asset sculpting (6D/6F).
- No instancing or LODs (6E).
- No gameplay logic changes.

## Dependencies
- Tranche 6A.1 (asset pipeline, WSL wrapper).
- Tranche 6B (material naming, palette, toon and outline baseline).
