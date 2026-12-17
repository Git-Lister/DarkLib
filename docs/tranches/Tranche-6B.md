# TRANCHE 6B — Toon Shading, Inverted-Hull Outlines & Palette Discipline

## Goal
Move loaded `.glb` assets from generic flat-shaded Lambert materials to the DarkLib
"model village / TV prop" look:
- `MeshToonMaterial` with a 3-step gradient map.
- A centralized exterior palette.
- Inverted-hull outlines on key buildings/props only.
- Minimal material naming in `generate_assets.py` so the engine can map parts to palette colors.

Narrow tranche. No geometry, textures, instancing, LODs, interiors, post-processing or audio.

## Read first
- `docs/ARCHITECTURE.md`
- `docs/AESTHETIC-SPEC.md`
- `docs/WORKFLOW.md`
- `docs/CHANGESET.md` — Tranche 6A.1

## Context
- 6A.1 loads `tree.glb` and `library.glb` via `AssetLoader`; `MapScene` overrides
  loaded materials with `MeshLambertMaterial` + `flatShading: true`.
- The Aesthetic Spec requires `MeshToonMaterial` with a 3-step gradient map or
  `MeshLambertMaterial` flat-shaded; no PBR; inverted-hull outlines with back-side
  material scaled ~1.02; outlines only on key buildings/props.
- Current `.glb` files have no meaningful material names, so the engine cannot
  distinguish trunk from canopy or concrete from roof.

## 1. Minimal material naming in `tools/generate_assets.py`

Do not restructure the generator. Add only named material assignment.

- `create_tree()`:
  - trunk → `DL_Trunk`
  - canopy → `DL_Canopy`
  - join as before.
- `create_library()`:
  - main block → `DL_Concrete`
  - roof → `DL_Roof`
  - join as before.
- Simple placeholder materials only. No textures, no subdivision, no new geometry.
- Blender colors are placeholders; the **names** are the contract.
- After the change, run `npm run generate-assets` and confirm both `.glb` files export.

## 2. Palette module

Create `src/engine/map/AestheticPalette.js`.

```js
export const EXTERIOR_PALETTE = {
  concrete: 0x6b6a63,
  roof: 0x55534d,
  trunk: 0x4b3621,
  canopy: 0x2f4a2f,
  outline: 0x111111
};

export const MATERIAL_NAME_TO_PALETTE_KEY = {
  DL_Concrete: 'concrete',
  DL_Roof: 'roof',
  DL_Trunk: 'trunk',
  DL_Canopy: 'canopy'
};
Interior palette constants may be reserved for 6F but must not be used here.

3. Toon material factory
Create src/engine/map/AestheticMaterials.js.

createToonGradient(steps = 3):

returns a DataTexture with NearestFilter min/mag, no mipmaps, 3 grayscale steps,
non-color data, needsUpdate = true.

no external image files.

createToonMaterial(color, options = {}):

returns MeshToonMaterial with the 3-step gradient map.

no MeshStandardMaterial, no MeshPhysicalMaterial, no PBR.

applyAestheticMaterials(root, { outline = false } = {}):

traverses root;

skips objects with userData.isOutline;

reads material name or userData.paletteKey;

maps via MATERIAL_NAME_TO_PALETTE_KEY;

falls back to EXTERIOR_PALETTE.concrete;

replaces material with createToonMaterial(...);

collects and disposes replaced materials after traversal;

if outline === true, calls addInvertedHullOutline(mesh);

returns root.

4. Inverted-hull outline module
Create src/engine/map/Outline.js.

createOutlineMaterial(color = EXTERIOR_PALETTE.outline):

MeshBasicMaterial with side: THREE.BackSide;

no textures;

dark, near-black color.

addInvertedHullOutline(mesh, { scale = 1.02 } = {}):

no-op if mesh.userData.isOutline or outline child already exists;

creates child mesh sharing mesh.geometry;

applies createOutlineMaterial();

child scale 1.02;

child.name =${mesh.name}_Outline``;

child.userData.isOutline = true;

disables raycasting on the child;

adds child to mesh.

5. Outline selection
Define in MapScene or MapAssets:

js
const OUTLINE_ASSET_PATHS = new Set([
  '/assets/blender/library.glb'
]);
Rules:

Library: toon + outline.

Trees: toon only. No outlines.

Fallback BoxGeometry buildings: toon only; no outline unless explicitly opted in later.

Future hero props opt in via OUTLINE_ASSET_PATHS; never outline everything by default.

6. MapScene integration
Replace the manual Lambert override with applyAestheticMaterials.

Library: load library.glb; applyAestheticMaterials(root, { outline: true }).

Trees: load tree.glb; applyAestheticMaterials(root, { outline: false }).

Fallback boxes: createToonMaterial(EXTERIOR_PALETTE.concrete).

Keep AssetLoader caching and async loading unchanged.

Do not outline the scene root or non-mesh objects.

7. Tests
test/AestheticMaterials.test.js:

createToonGradient(3) returns a 3-step texture with nearest filtering.

createToonMaterial(...) returns MeshToonMaterial, not MeshStandardMaterial/MeshPhysicalMaterial.

applyAestheticMaterials maps DL_Trunk → trunk color and DL_Canopy → canopy color.

Missing material names fall back to concrete.

Old materials are disposed.

test/Outline.test.js:

addInvertedHullOutline adds one child with BackSide material.

Outline child scale 1.02, userData.isOutline === true, raycasting disabled.

Calling twice does not duplicate the outline.

A tree with outline: false gets no outline child.

8. Verification
npm run generate-assets — both .glb files regenerate.

npm run test — all existing tests plus new material/outline tests pass.

npm run lint — zero errors.

npm run dev:

library has stepped toon shading and a dark inverted-hull silhouette;

tree has toon shading and no outline;

no asset renders with MeshStandardMaterial / PBR.

Append verbatim npm run test and npm run lint output to docs/CHANGESET.md under Tranche 6B.

Out of scope
No geometry improvements or new asset types.

No textures, UV work or embedded texture atlases.

No instancing (InstancedMesh), LODs or compression.

No interior asset changes.

No post-processing, film grain, VHS/scanline treatment.

No audio.

No puzzle content changes.

No full generator refactor — that is Tranche 6C.

Acceptance criteria
npm run test and npm run lint pass.

npm run generate-assets still works through the WSL wrapper and does not start MCP Ultra on port 9876.

Library is toon-shaded and outlined; trees are toon-shaded without outlines.

Palette is centralized; no ad-hoc material colors scattered through MapScene.

CHANGESET.md records files created/modified, assumptions, deviations and verbatim test/lint output.