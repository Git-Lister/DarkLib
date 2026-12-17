import * as THREE from 'three';
import { EXTERIOR_PALETTE } from './AestheticPalette.js';
import { createToonMaterial } from './AestheticMaterials.js';

/**
 * Tranche 6D.4 CanvasTexture signage: institutional monospace/typewriter
 * lettering on cream sign plates. No text geometry, no external image files.
 */
export const SIGN_FONT_FAMILY = '"Courier New", Courier, monospace';
export const SIGN_BACKGROUND = '#d8d2bd';
export const SIGN_INK = '#1a1f22';

function drawFittedLines(ctx, lines, width, height) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = `bold 100px ${SIGN_FONT_FAMILY}`;
  const widest = Math.max(
    1,
    ...lines.map((line) => ctx.measureText(line).width)
  );
  const fontByWidth = (width * 0.86 / widest) * 100;
  const lineHeightFactor = 1.16;
  const fontByHeight =
    (height * 0.78) / (lines.length * lineHeightFactor);
  const fontSize = Math.max(8, Math.min(fontByWidth, fontByHeight));

  ctx.font = `bold ${fontSize}px ${SIGN_FONT_FAMILY}`;
  const lineHeight = fontSize * lineHeightFactor;
  const startY = height / 2 - ((lines.length - 1) * lineHeight) / 2;

  lines.forEach((line, index) => {
    ctx.fillText(line, width / 2, startY + index * lineHeight);
  });
}

/**
 * Creates a CanvasTexture with monospace signage lettering.
 * @param {string|string[]} text - text or lines to draw
 * @param {{
 *   width?: number,
 *   height?: number,
 *   background?: string,
 *   ink?: string,
 *   border?: boolean
 * }} [options]
 * @returns {THREE.CanvasTexture}
 */
export function createSignTextTexture(text, {
  width = 1024,
  height = 256,
  background = SIGN_BACKGROUND,
  ink = SIGN_INK,
  border = true
} = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);

  if (border) {
    const margin = Math.max(6, Math.round(height * 0.055));
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(3, Math.round(height * 0.018));
    ctx.strokeRect(
      margin,
      margin,
      width - margin * 2,
      height - margin * 2
    );
  }

  const lines = (Array.isArray(text) ? text : [text]).map((line) =>
    String(line).toUpperCase()
  );
  ctx.fillStyle = ink;
  drawFittedLines(ctx, lines, width, height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

function createLabelPlane(name, lines, planeWidth, planeHeight, textureWidth, textureHeight) {
  const texture = createSignTextTexture(lines, {
    width: textureWidth,
    height: textureHeight
  });
  const geometry = new THREE.PlaneGeometry(planeWidth, planeHeight);
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    side: THREE.DoubleSide,
    toneMapped: false
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  return mesh;
}

/**
 * Creates the "JOHN DALTON LIBRARY" text plane for the sign board. Position
 * locally on the sign_board group (front face at local z=+0.075).
 * @returns {THREE.Mesh}
 */
export function createSignBoardLabel() {
  const label = createLabelPlane(
    'SignBoard_Text',
    ['JOHN DALTON', 'LIBRARY'],
    4.6,
    2.3,
    1024,
    512
  );
  label.position.set(0, 2.75, 0.081);
  return label;
}

/**
 * Creates the "LIBRARY" text plane for the entrance sign plate on the
 * library +Z facade.
 * @returns {THREE.Mesh}
 */
export function createLibraryPlateLabel() {
  const label = createLabelPlane(
    'LibraryPlate_Text',
    ['LIBRARY'],
    3.8,
    0.54,
    1024,
    256
  );
  label.position.set(0, 3.15, 6.985);
  return label;
}

/**
 * Creates a small street-name sign (post + cream plate + CanvasTexture text).
 * Text faces +Z toward the fixed map camera.
 * @param {string} text
 * @param {number} x
 * @param {number} z
 * @returns {THREE.Group}
 */
export function createStreetSignMesh(text, x, z) {
  const group = new THREE.Group();
  group.name = `StreetSign_${text.replace(/\s+/g, '')}`;
  group.position.set(x, 0, z);

  const mastMaterial = createToonMaterial(EXTERIOR_PALETTE.mast);
  const poleGeometry = new THREE.CylinderGeometry(0.055, 0.065, 2.55, 8);
  const pole = new THREE.Mesh(poleGeometry, mastMaterial);
  pole.name = 'StreetSign_Pole';
  pole.position.set(0, 1.275, 0);
  group.add(pole);

  const plateMaterial = createToonMaterial(EXTERIOR_PALETTE.sign);
  const plateGeometry = new THREE.BoxGeometry(2.28, 0.62, 0.08);
  const plate = new THREE.Mesh(plateGeometry, plateMaterial);
  plate.name = 'StreetSign_Plate';
  plate.position.set(0, 2.25, 0);
  group.add(plate);

  const label = createLabelPlane(
    'StreetSign_Text',
    [text],
    2.2,
    0.55,
    1024,
    256
  );
  label.position.set(0, 2.25, 0.046);
  group.add(label);

  return group;
}
