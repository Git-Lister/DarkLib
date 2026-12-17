import * as THREE from 'three';
import { loadAsset } from './AssetLoader.js';
import { EXTERIOR_PALETTE } from './AestheticPalette.js';
import { createToonMaterial } from './AestheticMaterials.js';

/**
 * Asset paths that opt in to inverted-hull outlines. Outlines are reserved
 * for key buildings/props only — never applied to everything by default.
 */
export const OUTLINE_ASSET_PATHS = new Set([
  '/assets/blender/library.glb'
]);

/**
 * Loads a cached .glb scene and clones its meshes into a fresh group so each
 * instance can be positioned independently.
 * @param {string} assetPath
 * @returns {Promise<THREE.Group>}
 */
async function loadMeshGroup(assetPath) {
  const scene = await loadAsset(assetPath);
  const group = new THREE.Group();
  scene.traverse((child) => {
    if (child.isMesh) {
      group.add(child.clone());
    }
  });
  return group;
}

/**
 * Creates a tree mesh from the generated tree.glb asset.
 * @returns {Promise<THREE.Group>}
 */
export async function createTreeMesh() {
  return loadMeshGroup('/assets/blender/tree.glb');
}

/**
 * Creates a gnarled dead-tree mesh from dead_tree.glb.
 * @returns {Promise<THREE.Group>}
 */
export async function createDeadTreeMesh() {
  return loadMeshGroup('/assets/blender/dead_tree.glb');
}

/**
 * Creates a lamp post mesh from lamp_post.glb.
 * @returns {Promise<THREE.Group>}
 */
export async function createLampPostMesh() {
  return loadMeshGroup('/assets/blender/lamp_post.glb');
}

/**
 * Creates a directional signpost mesh from signpost.glb.
 * @returns {Promise<THREE.Group>}
 */
export async function createSignpostMesh() {
  return loadMeshGroup('/assets/blender/signpost.glb');
}

/**
 * Creates a large sign board mesh from sign_board.glb.
 * @returns {Promise<THREE.Group>}
 */
export async function createSignBoardMesh() {
  return loadMeshGroup('/assets/blender/sign_board.glb');
}

/**
 * Creates the elevated Mancunian Way viaduct mesh from viaduct.glb.
 * @returns {Promise<THREE.Group>}
 */
export async function createViaductMesh() {
  return loadMeshGroup('/assets/blender/viaduct.glb');
}

/**
 * Creates a fresh clone of the multi-part player.glb hierarchy, preserving
 * named rig nodes (Player_Body, Player_Head, Player_ArmL/R, Player_LegL/R)
 * and their pivot translations for procedural walk animation.
 * @returns {Promise<THREE.Group>}
 */
export async function createPlayerMesh() {
  const scene = await loadAsset('/assets/blender/player.glb');
  const sourceRoot = scene.getObjectByName('Player') || scene;
  const clonedRoot = sourceRoot.clone(true);
  const group = new THREE.Group();
  group.name = 'Player';
  group.add(clonedRoot);
  return group;
}

/**
 * Creates a building mesh. When `assetPath` is provided, loads that .glb;
 * otherwise loads the generic campus building. A toon-shaded BoxGeometry is
 * kept only as a last-resort catch fallback if the asset cannot be loaded.
 * @param {number|string} [color] - hex color or CSS color string for fallback
 * @param {string} [assetPath='/assets/blender/building_generic.glb'] - path to
 *   a .glb/.gltf building asset
 * @returns {Promise<THREE.Object3D>}
 */
export async function createBuildingMesh(
  color = EXTERIOR_PALETTE.concrete,
  assetPath = '/assets/blender/building_generic.glb'
) {
  if (assetPath) {
    try {
      return await loadMeshGroup(assetPath);
    } catch (error) {
      console.warn(
        `Failed to load building asset "${assetPath}"; using fallback box.`,
        error
      );
    }
  }

  const geometry = new THREE.BoxGeometry(2, 4, 2);
  // Base at y=0 so the fallback matches the generated assets' origin rule.
  geometry.translate(0, 2, 0);
  const material = createToonMaterial(color);
  return new THREE.Mesh(geometry, material);
}

function disposeMaterial(material) {
  if (!material) return;
  if (material.map && material.map.isCanvasTexture) {
    material.map.dispose();
  }
  material.dispose();
}

/**
 * Recursively disposes geometries, materials and CanvasTexture maps of a
 * mesh or group.
 * @param {THREE.Object3D} object
 */
export function disposeObject(object) {
  object.traverse((child) => {
    if (child.isMesh) {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) {
          child.material.forEach(disposeMaterial);
        } else {
          disposeMaterial(child.material);
        }
      }
    }
  });
}
