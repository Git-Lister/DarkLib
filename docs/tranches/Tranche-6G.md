# TRANCHE 6G — Player Character & Free-Roam Movement Overhaul

## Goal
Replace the yellow BoxGeometry player with a sculpted low-poly 1970s/80s protagonist (multi-part player.glb) and overhaul movement into free-roam diorama navigation: click-to-move, WASD/arrows, touch drag parity, circle-vs-box/circle collision with wall sliding, facing direction, procedural walk animation, and walk-to-entrance node arrival. Keep interior click/door/terminal interactions working.

## Read first
- docs/ARCHITECTURE.md
- docs/AESTHETIC-SPEC.md
- docs/ASSET-PIPELINE.md
- docs/CHANGESET.md — 6D.5

## 1. Player asset (tools/generators/player.py)
- ~1.75m low-poly protagonist, feet at Z=0, facing -Y in Blender (glTF +Z).
- Parts: Player_Body (torso/coat + head or Head separate), Player_Head, Player_ArmL, Player_ArmR, Player_LegL, Player_LegR; arm pivots at shoulders (~1.45m), leg pivots at hips (~0.85m).
- Materials DL_Coat, DL_Trousers, DL_Skin, DL_Hair, DL_Shirt.
- Root Empty "Player"; export one player.glb with hierarchy (use_selection=True, +Y up, base minY 0, centred).
- Budget <= 900 tris / 180 KB. Manifest entry + palette mappings (coat 0x4b4336, trousers 0x2b2e33, skin 0xb88e6e, hair 0x261f1a, shirt 0xb9b3a0).

## 2. Movement helper (src/engine/player/Movement.js)
- clampToBounds(x,z,bounds{margin...})
- resolveMovement(pos,dx,dz,colliders,bounds,radius=0.35) circle-vs-AABB/circle, 2-pass sliding, bounds clamp.
- Colliders: {type:'box',minX,maxX,minZ,maxZ} or {type:'circle',x,z,r}.

## 3. PlayerController
- Map: start (0,0,10.5); click/tap ground moveTarget (speed ~4), WASD/arrows (W=-Z,S=+Z,A=-X,D=+X, diagonal normalised), touch drag parity, collision, facing atan2(vx,vz), walk limb swing + bob; stop within 0.15.
- Colliders: baseboard bounds (-31..31, -23..27, margin 0.4), library split boxes leaving portal gap x[-3,3] z[4.5,6.8], generic building boxes, viaduct piers, sign_board/dead_tree/lamps/signposts.
- Arrival: library trigger x[-3,3] z[5.8,7.6] emits nodeArrived('library') once (hysteresis/cooldown); generic nodes when within 1.2m of building edge/zone emit nodeArrived once.
- Interior: click floor + WASD clamped to room bounds/colliders; doors/terminal raycast unchanged; use player.glb group.

## 4. Wiring & tests
- MapAssets loads player.glb via AssetLoader, applyAestheticMaterials outline:false; MapScene builds colliders/bounds, replaces yellow cube, loads player, passes to PlayerController; InteriorScene uses player group; SceneManager return-from-interior places player at (0,0,7.4), fades unchanged.
- Tests: Movement.test.js (blocked, slide, circle push, bounds, axis mapping); GlbContract player assertions (nodes, materials, budget, minY); all existing 72 tests green.
- Verification: generate-assets, lint, test; CHANGESET — Tranche 6G; commit: feat: tranche 6G player character and free-roam movement overhaul

## Out of scope
- Instancing/LODs (6E, deferred after 6F/7), interior asset sculpting (6F), puzzle content expansion (7), post-processing/audio (8/9).
