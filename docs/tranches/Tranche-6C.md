# TRANCHE 6C — Modular Blender Generator, Material/Texture Contracts & Preview Sheets

## Goal
Turn the monolithic tools/generate_assets.py into a modular, manifest-driven generator with strict scene isolation, DL_* material/texture contracts, triangle/file-size budgets, origin-at-base-centre transforms, and headless preview PNG/contact-sheet generation. Fix the 6B stray-mesh bug: library.glb must not contain a Tree node.

## Read first
- docs/ARCHITECTURE.md
- docs/AESTHETIC-SPEC.md
- docs/WORKFLOW.md
- docs/CHANGESET.md — Tranche 6B

## 1. Manifest & module structure
Create:
- tools/asset_manifest.json
  - version (1)
  - material_contract: prefix "DL_", materials mapping with base_color RGBA floats, texture_rules {min_size_px:512, max_size_px:1024, filter:"linear", embed_in_glb:true}
  - assets array: each {id, output, builder:"generators.<module>:<func>", category, max_tris, max_kb, materials:[...], description}
  - Include tree (prop, output tree.glb, builder generators.tree:build_tree, max_tris 60, max_kb 100, materials DL_Trunk/DL_Canopy) and library (building, output library.glb, builder generators.library:build_library, max_tris 3000, max_kb 500, materials DL_Concrete/DL_Roof).
- tools/generators/__init__.py
- tools/generators/common.py with:
  - clear_scene() using bpy.ops.wm.read_factory_settings(use_empty=True)
  - apply_flat_shading(obj)
  - create_dl_material(name, rgba) (Principled BSDF base color, roughness 1.0, metallic 0.0) and get_or_create_material
  - assign_material(obj, mat)
  - join_objects(objs, name)
  - finalize_asset(obj): apply rotation/scale, compute world bbox, shift so bbox XY centre at 0 and min Z at 0 (Blender Z-up), apply location; guarantees glTF base-centre origin/min Y≈0
  - count_triangles(obj), check_budget(obj, cfg, filepath)
  - export_glb(obj, path) using use_selection=True (select only obj, active obj)
  - render_preview(obj, path, asset_cfg): 512x512 orthographic 3/4 preview, try Workbench, then Cycles CPU low samples, catch/warn without failing export
  - write_preview_index_html(previews_dir, assets_stats)
- tools/generators/tree.py: build_tree() — trunk (DL_Trunk) + canopy (DL_Canopy), assign materials before join, join, name Tree, flat shade, return obj.
- tools/generators/library.py: build_library() — main block (DL_Concrete) + roof (DL_Roof), assign before join, join, name Library, flat shade, return obj.
- tools/generate_assets.py: orchestrator. Parse argv after "--" (output_dir default public/assets/blender). previews_dir = os.path.join(output_dir, "previews"). Load manifest. For each asset: clear_scene -> import builder via generators.<module> -> call -> finalize_asset -> validate materials (all start with DL_, required list present) -> check_budget -> export_glb -> render_preview (warning only on failure) -> collect stats. Write previews/index.html. Print summary. Print "Asset generation complete." Ensure no stray objects exported and library.glb has no Tree.

## 2. Material/texture contract documentation
Create docs/ASSET-PIPELINE.md describing:
- manifest fields and how to add a new asset
- DL_* material naming contract and base colours
- texture rules (512–1024px, linear filtering default, embedded .glb, no subdivision, flat shading)
- budgets and origin/base-centre rule
- preview generation and where previews live
- npm run generate-assets usage (including WSL wrapper --factory-startup and relative paths)

## 3. Tests
Create test/GlbContract.test.js (pure Node, no WebGL, no external deps):
- Read tools/asset_manifest.json and validate schema: version, assets non-empty, each has required fields, material names start with DL_, positive budgets.
- Implement readGlbJson(filePath) parsing GLB header/chunks (magic 0x46546C67, JSON chunk type 0x4E4F534A).
- tree.glb assertions: JSON materials names include DL_Trunk and DL_Canopy; do not include DL_Concrete/DL_Roof; total triangles <= manifest max_tris; all POSITION accessor min[1] (glTF Y-up) >= -0.01 and global minY <= 0.02.
- library.glb assertions: materials include DL_Concrete and DL_Roof; do not include DL_Trunk/DL_Canopy; no node name matching /tree/i; total triangles <= manifest max_tris; base-centre minY check as above.
- Keep existing 44 tests passing.

## 4. Verification & CHANGESET
- Run `npm run generate-assets` (WSL wrapper; --factory-startup keeps MCP Ultra off port 9876). Confirm tree.glb, library.glb, previews/*.png and previews/index.html generated; library.glb has no Tree node/materials.
- Run `npm run lint` and `npm run test`; all pass (44 + new tests).
- Append CHANGESET — Tranche 6C to docs/CHANGESET.md with Files Created/Modified, Assumptions, Deviations, Questions, verbatim generate-assets/lint/test output, and note stray Tree fix + previews.
- Commit all changed files (tranche spec, generator/manifest/docs/tests, regenerated glbs, previews, changeset) with message: `feat: tranche 6C modular Blender generator, contracts and previews`
- Report files changed, commit hash, verbatim test/lint output.

## Out of scope
- No geometry redesign/sculpting (6D/6F), no authored textures yet, no instancing/LODs (6E), no engine material/outline logic changes, no post-processing/audio (8/9).
