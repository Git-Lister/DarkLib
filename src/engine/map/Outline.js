import * as THREE from 'three';
import { EXTERIOR_PALETTE } from './AestheticPalette.js';

/**
 * Creates the back-side near-black material used for inverted-hull outlines.
 * No textures.
 * @param {number|string|THREE.Color} [color=EXTERIOR_PALETTE.outline]
 * @returns {THREE.MeshBasicMaterial}
 */
export function createOutlineMaterial(color = EXTERIOR_PALETTE.outline) {
  return new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide
  });
}

/**
 * Adds an inverted-hull outline child to a mesh. The child shares the mesh's
 * geometry, is scaled slightly outward and rendered with a back-side
 * near-black material. Idempotent: calling it again is a no-op. Explicitly
 * opts in a single mesh; never call this for outline-everything behaviour.
 * @param {THREE.Mesh} mesh
 * @param {{ scale?: number }} [options]
 * @returns {THREE.Mesh|null} the outline child, or null if not applicable
 */
export function addInvertedHullOutline(mesh, { scale = 1.02 } = {}) {
  if (!mesh || !mesh.isMesh) return null;
  if (mesh.userData && mesh.userData.isOutline) return null;

  const existing = mesh.children.find(
    (child) => child.userData && child.userData.isOutline
  );
  if (existing) return existing;

  const outline = new THREE.Mesh(mesh.geometry, createOutlineMaterial());
  outline.name = `${mesh.name}_Outline`;
  outline.userData.isOutline = true;
  outline.scale.setScalar(scale);
  // Outlines are visual only and must never intercept pointer/raycast events.
  outline.raycast = () => {};

  mesh.add(outline);
  return outline;
}
