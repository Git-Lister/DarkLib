import * as THREE from 'three';
import {
  EXTERIOR_PALETTE,
  MATERIAL_NAME_TO_PALETTE_KEY
} from './AestheticPalette.js';
import { addInvertedHullOutline } from './Outline.js';

const DEFAULT_GRADIENT_STEPS = 3;
const WINDOW_SHEEN_SIZE = 64;
const WINDOW_PALETTE_KEYS = new Set(['window_dark', 'window_lit']);

/**
 * Palette keys whose toon materials emit their own colour (lit windows and
 * interior CRT/fluorescent screens). Emissive materials still use
 * MeshToonMaterial — never PBR/Standard/Physical.
 */
export const EMISSIVE_PALETTE_KEYS = new Set(['window_lit', 'screen_green']);

const EMISSIVE_INTENSITY = {
  window_lit: 0.8,
  screen_green: 0.6
};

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
/** Shared 64x64 procedural glass sheen map for window materials. */
let sharedWindowSheenMap = null;

function gaussian(value, centre, width) {
  const delta = (value - centre) / width;
  return Math.exp(-(delta * delta));
}

/**
 * Creates (lazily, once) the shared 64x64 RGBA glass sheen DataTexture used
 * by window_dark/window_lit toon materials: diagonal blue-white reflection
 * streaks with a subtle vertical pane line, linear filtered, no mipmaps.
 * @returns {THREE.DataTexture}
 */
export function createWindowSheenTexture() {
  if (sharedWindowSheenMap) return sharedWindowSheenMap;

  const size = WINDOW_SHEEN_SIZE;
  const data = new Uint8Array(size * size * 4);

  // Slate blue glass base with bright blue-white diagonal reflection streaks
  // and a subtle darker vertical pane seam down the middle.
  const base = [166, 194, 220];
  const highlight = [248, 252, 255];
  const shadow = [120, 150, 182];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + y) / (size * 2);
      const streakA = gaussian(u, 0.3, 0.07);
      const streakB = 0.62 * gaussian(u, 0.62, 0.045);
      const streakC = 0.38 * gaussian(u, 0.84, 0.11);
      const sheen = Math.min(1, streakA * 0.92 + streakB + streakC);

      // Faint dark reflection band between the two main streaks.
      const darkBand = 0.42 * gaussian(u, 0.47, 0.095);

      // Subtle vertical pane line (one-pixel seam near the centre).
      const paneSeam = gaussian(x, (size - 1) / 2, 0.85);

      const shadeMix = Math.min(1, sheen + darkBand * 0.55);
      let r = base[0] + (highlight[0] - base[0]) * shadeMix;
      let g = base[1] + (highlight[1] - base[1]) * shadeMix;
      let b = base[2] + (highlight[2] - base[2]) * shadeMix;

      r = r * (1 - darkBand * 0.14) + shadow[0] * darkBand * 0.14;
      g = g * (1 - darkBand * 0.14) + shadow[1] * darkBand * 0.14;
      b = b * (1 - darkBand * 0.14) + shadow[2] * darkBand * 0.14;

      const dim = 1 - paneSeam * 0.12;
      r *= dim;
      g *= dim;
      b *= dim;

      const offset = (y * size + x) * 4;
      data[offset + 0] = Math.max(0, Math.min(255, Math.round(r)));
      data[offset + 1] = Math.max(0, Math.min(255, Math.round(g)));
      data[offset + 2] = Math.max(0, Math.min(255, Math.round(b)));
      data[offset + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  sharedWindowSheenMap = texture;
  return texture;
}

/**
 * Creates a flat-shaded toon material (MeshToonMaterial + stepped gradient
 * map). Never uses MeshStandardMaterial / MeshPhysicalMaterial / PBR.
 * When the resolved palette key is in EMISSIVE_PALETTE_KEYS (e.g. lit
 * windows), the material emits its own colour at 0.8 intensity; otherwise
 * emissive stays black. Window materials (window_dark/window_lit, or their
 * DL_Window_* material names) receive the shared glass sheen map; lit windows
 * also use it as emissiveMap. All other materials stay untextured.
 * @param {number|string|THREE.Color} color
 * @param {{
 *   paletteKey?: string,
 *   materialName?: string
 * } & object} [options] - additional MeshToonMaterial parameters
 *   (paletteKey/materialName are consumed, not passed through)
 * @returns {THREE.MeshToonMaterial}
 */
export function createToonMaterial(color, options = {}) {
  const { paletteKey, materialName, ...materialOptions } = options;
  const resolvedPaletteKey =
    paletteKey || (materialName && MATERIAL_NAME_TO_PALETTE_KEY[materialName]);

  if (!sharedGradientMap) {
    sharedGradientMap = createToonGradient(DEFAULT_GRADIENT_STEPS);
  }

  if (WINDOW_PALETTE_KEYS.has(resolvedPaletteKey)) {
    const sheenMap = createWindowSheenTexture();
    materialOptions.map = sheenMap;
    if (resolvedPaletteKey === 'window_lit') {
      materialOptions.emissiveMap = sheenMap;
    }
  }

  const material = new THREE.MeshToonMaterial({
    color,
    gradientMap: sharedGradientMap,
    ...materialOptions
  });

  if (resolvedPaletteKey && EMISSIVE_PALETTE_KEYS.has(resolvedPaletteKey)) {
    material.emissive = new THREE.Color(color);
    material.emissiveIntensity =
      EMISSIVE_INTENSITY[resolvedPaletteKey] ?? 0.8;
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
      const materialName = oldMaterial && oldMaterial.name;
      const color = EXTERIOR_PALETTE[paletteKey] ?? EXTERIOR_PALETTE.concrete;
      return createToonMaterial(color, { paletteKey, materialName });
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
