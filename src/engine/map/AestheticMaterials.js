import * as THREE from 'three';
import {
  EXTERIOR_PALETTE,
  MATERIAL_NAME_TO_PALETTE_KEY
} from './AestheticPalette.js';
import { addInvertedHullOutline } from './Outline.js';

const DEFAULT_GRADIENT_STEPS = 3;

/**
 * Palette keys whose toon materials emit their own colour (lit windows).
 * Emissive materials still use MeshToonMaterial — never PBR/Standard/Physical.
 */
export const EMISSIVE_PALETTE_KEYS = new Set(['window_lit']);

/**
 * Creates a stepped toon gradient map as a small 1D DataTexture.
 * No external image files; nearest filtering keeps the steps crisp.
 * @param {number} [steps=3] - number of shading steps
 * @returns {THREE.DataTexture}
 */
export function createToonGradient(steps = DEFAULT_GRADIENT_STEPS) {
  const data = new Uint8Array(steps * 4);
  for (let i = 0; i < steps; i++) {
    const shade = Math.round((255 * (i + 1)) / steps);
    data[i * 4 + 0] = shade;
    data[i * 4 + 1] = shade;
    data[i * 4 + 2] = shade;
    data[i * 4 + 3] = 255;
  }

  const texture = new THREE.DataTexture(data, steps, 1, THREE.RGBAFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** Shared 3-step gradient map used by every toon material. */
let sharedGradientMap = null;

/**
 * Creates a flat-shaded toon material (MeshToonMaterial + stepped gradient
 * map). Never uses MeshStandardMaterial / MeshPhysicalMaterial / PBR.
 * When `paletteKey` is in EMISSIVE_PALETTE_KEYS (e.g. lit windows), the
 * material emits its own colour at 0.8 intensity; otherwise emissive stays
 * black.
 * @param {number|string|THREE.Color} color
 * @param {{ paletteKey?: string } & object} [options] - additional
 *   MeshToonMaterial parameters (paletteKey is consumed, not passed through)
 * @returns {THREE.MeshToonMaterial}
 */
export function createToonMaterial(color, options = {}) {
  const { paletteKey, ...materialOptions } = options;

  if (!sharedGradientMap) {
    sharedGradientMap = createToonGradient(DEFAULT_GRADIENT_STEPS);
  }

  const material = new THREE.MeshToonMaterial({
    color,
    gradientMap: sharedGradientMap,
    ...materialOptions
  });

  if (paletteKey && EMISSIVE_PALETTE_KEYS.has(paletteKey)) {
    material.emissive = new THREE.Color(color);
    material.emissiveIntensity = 0.8;
  }

  return material;
}

/**
 * Resolves a palette key for a mesh/material pair. Explicit
 * `mesh.userData.paletteKey` wins, then the glTF material name mapped via
 * MATERIAL_NAME_TO_PALETTE_KEY, falling back to 'concrete'.
 * @param {THREE.Object3D} mesh
 * @param {THREE.Material|undefined} material
 * @returns {string}
 */
function resolvePaletteKey(mesh, material) {
  const paletteKey = mesh.userData && mesh.userData.paletteKey;
  if (paletteKey) {
    if (Object.prototype.hasOwnProperty.call(EXTERIOR_PALETTE, paletteKey)) {
      return paletteKey;
    }
    if (MATERIAL_NAME_TO_PALETTE_KEY[paletteKey]) {
      return MATERIAL_NAME_TO_PALETTE_KEY[paletteKey];
    }
  }

  const materialName = material && material.name;
  if (materialName && MATERIAL_NAME_TO_PALETTE_KEY[materialName]) {
    return MATERIAL_NAME_TO_PALETTE_KEY[materialName];
  }

  return 'concrete';
}

/**
 * Replaces every mesh material under `root` with a palette-mapped toon
 * material, disposing the replaced materials after traversal. Skips outline
 * meshes (userData.isOutline). Optionally adds inverted-hull outlines to
 * meshes when `outline` is true.
 * @param {THREE.Object3D} root
 * @param {{ outline?: boolean }} [options]
 * @returns {THREE.Object3D} the same root, for chaining
 */
export function applyAestheticMaterials(root, { outline = false } = {}) {
  const meshes = [];
  root.traverse((object) => {
    if (object.isMesh && !(object.userData && object.userData.isOutline)) {
      meshes.push(object);
    }
  });

  const replacedMaterials = [];

  for (const mesh of meshes) {
    const sourceMaterials = Array.isArray(mesh.material)
      ? mesh.material
      : [mesh.material];

    const newMaterials = sourceMaterials.map((oldMaterial) => {
      const paletteKey = resolvePaletteKey(mesh, oldMaterial);
      const color = EXTERIOR_PALETTE[paletteKey] ?? EXTERIOR_PALETTE.concrete;
      return createToonMaterial(color, { paletteKey });
    });

    mesh.material = Array.isArray(mesh.material)
      ? newMaterials
      : newMaterials[0];

    for (const oldMaterial of sourceMaterials) {
      if (oldMaterial) {
        replacedMaterials.push(oldMaterial);
      }
    }

    if (outline) {
      addInvertedHullOutline(mesh);
    }
  }

  for (const oldMaterial of new Set(replacedMaterials)) {
    oldMaterial.dispose();
  }

  return root;
}
