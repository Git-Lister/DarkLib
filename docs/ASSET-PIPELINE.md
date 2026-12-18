# DarkLib Asset Pipeline

## Overview
`tools/generate_assets.py` is a manifest-driven Blender generator orchestrator.
`npm run generate-assets` invokes `tools/generate_assets.js`, which runs Blender
headlessly with:

```
blender -b --factory-startup --python-exit-code 1 -P tools/generate_assets.py -- public/assets/blender
```

- `--factory-startup` prevents user add-ons (including Blender MCP Ultra on port
  9876) from auto-starting during batch runs.
- `--python-exit-code 1` makes any generator error (budget violation, material
  contract failure, missing builder, export error) exit non-zero.
- From WSL, the wrapper detects a Windows `blender.exe` and passes
  project-relative script/output paths with `cwd` set to the project root, since
  Windows Blender cannot resolve `/home/...` paths.

The orchestrator parses arguments after `--` (`output_dir`, default
`public/assets/blender`) and writes previews to `<output_dir>/previews`.

## Manifest (`tools/asset_manifest.json`)
Top-level fields:
- `version` — currently `1`.
- `material_contract`:
  - `prefix` — required material name prefix (`"DL_"`).
  - `materials` — map of material name to `{ "base_color": [r, g, b, a] }`
    placeholder RGBA floats.
  - `texture_rules` — `{ min_size_px: 512, max_size_px: 1024, filter: "linear",
    embed_in_glb: true }`.
- `assets` — array of asset entries, each:
  - `id` — unique asset id (also the preview filename stem).
  - `output` — output filename relative to `output_dir`.
  - `builder` — `"generators.<module>:<function>"`.
  - `category` — e.g. `prop`, `building`.
  - `max_tris` — triangle budget (positive integer).
  - `max_kb` — file-size budget in KB (positive number).
  - `materials` — required `DL_*` material names for the asset.
  - `description` — human-readable summary.

### Adding a new asset
1. Create `tools/generators/<module>.py` with a builder function that returns a
   finished Blender object.
2. Use the shared helpers in `tools/generators/common.py` (material assignment,
   joining, flat shading, etc.). Assign `DL_*` materials before joining parts.
3. Add an entry to `tools/asset_manifest.json` with `builder` set to
   `generators.<module>:<function>`, budgets, required materials and output name.
4. Run `npm run generate-assets`. The orchestrator clears the scene per asset,
   finalizes transforms, validates materials/budgets, exports `.glb`, renders a
   preview and updates `previews/index.html`. Any contract/budget failure exits
   non-zero.

## Material & texture contracts
- All mesh materials must start with `DL_`; the material name is the contract
  between the generator and the engine (`src/engine/map/AestheticPalette.js` maps
  names via `MATERIAL_NAME_TO_PALETTE_KEY`).
- Base colours (placeholder RGBA floats, names are authoritative):

| Material | Base colour (RGBA) |
| --- | --- |
| `DL_Concrete` | `0.42, 0.42, 0.39, 1.0` |
| `DL_Roof` | `0.33, 0.33, 0.30, 1.0` |
| `DL_Trunk` | `0.29, 0.21, 0.13, 1.0` |
| `DL_Canopy` | `0.18, 0.29, 0.18, 1.0` |
| `DL_Carpet` | `0.35, 0.24, 0.17, 1.0` |
| `DL_Wall` | `0.79, 0.77, 0.72, 1.0` |
| `DL_Accent_Green` | `0.31, 0.42, 0.32, 1.0` |
| `DL_Ceiling` | `0.72, 0.71, 0.65, 1.0` |
| `DL_Desk` | `0.29, 0.22, 0.16, 1.0` |
| `DL_Metal` | `0.23, 0.24, 0.25, 1.0` |
| `DL_Screen` | `0.48, 0.60, 0.35, 1.0` |
| `DL_Door` | `0.27, 0.37, 0.28, 1.0` |

- Materials use a Principled BSDF placeholder with roughness `1.0` and metallic
  `0.0`. No PBR/Standard/Physical look is authored here; the engine replaces
  materials with its toon palette.
- Texture rules (future texture work): 512–1024px, linear filtering by default,
  textures embedded in the `.glb`, no subdivision surfaces, flat shading.

## Budgets & origin rule
- Every asset declares `max_tris` and `max_kb`; generation fails if exceeded.
  Current caps: `tree.glb` 60 tris / 100 KB (3–4 polygon target, props 50–500
  tris range), `library.glb` 3000 tris / 500 KB (buildings 500–3000 tris).
- `finalize_asset()` applies rotation and scale, then shifts the mesh so its
  bounding box XY centre is at 0 and min Z is 0 (Blender Z-up). The exported
  glTF (Y-up) therefore has origin at base centre with min Y ≈ 0.
- The scene is cleared (`clear_scene()` uses
  `bpy.ops.wm.read_factory_settings(use_empty=True)`) before every asset, and
  `export_glb()` uses `use_selection=True` on the finished object only. Each
  `.glb` therefore contains only its own nodes/materials (no stray meshes).

## Previews
- `render_preview()` renders a 512x512 orthographic 3/4 PNG per asset into
  `public/assets/blender/previews/<asset-id>.png`. It tries the Workbench engine
  first, then Cycles CPU with low samples. Preview failures only warn and never
  fail the export.
- `write_preview_index_html()` writes `public/assets/blender/previews/index.html`
  (contact sheet) with preview images, triangle counts, file sizes and material
  names.

## Usage
```
npm run generate-assets
```
Generates `public/assets/blender/tree.glb`, `library.glb`,
`previews/tree.png`, `previews/library.png` and `previews/index.html`.
