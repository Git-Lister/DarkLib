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
 * Creates a tree mesh from the generated tree.glb asset.
 * @returns {Promise<THREE.Group>}
 */
export async function createTreeMesh() {
  const scene = await loadAsset('/assets/blender/tree.glb');
  const group = new THREE.Group();
  scene.traverse((child) => {
    if (child.isMesh) {
      group.add(child.clone());
    }
  });
  return group;
}

/**
 * Creates a building mesh. When `assetPath` is provided, loads the .glb model;
 * otherwise falls back to a BoxGeometry using a concrete toon material.
 * @param {number|string} [color] - hex color or CSS color string for fallback boxes
 * @param {string} [assetPath] - optional path to a .glb/.gltf building asset
 * @returns {Promise<THREE.Object3D>}
 */
export async function createBuildingMesh(color = EXTERIOR_PALETTE.concrete, assetPath) {
  if (assetPath) {
    const scene = await loadAsset(assetPath);
    const group = new THREE.Group();
    scene.traverse((child) => {
      if (child.isMesh) {
        group.add(child.clone());
      }
    });
    return group;
  }

  const geometry = new THREE.BoxGeometry(2, 4, 2);
  const material = createToonMaterial(color);
  return new THREE.Mesh(geometry, material);
}

/**
 * Creates a large flat ground plane with a grey/brown color.
 * @returns {THREE.Mesh}
 */
export function createGroundMesh() {
  const geometry = new THREE.PlaneGeometry(200, 200);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.MeshLambertMaterial({
    color: 0x795548,
    flatShading: true
  });
  return new THREE.Mesh(geometry, material);
}

/**
 * Recursively disposes geometries and materials of a mesh or group.
 * @param {THREE.Object3D} object
 */
export function disposeObject(object) {
  object.traverse((child) => {
    if (child.isMesh) {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    }
  });
}
