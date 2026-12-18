import * as THREE from 'three';
import { loadAsset } from '../map/AssetLoader.js';
import { EXTERIOR_PALETTE } from '../map/AestheticPalette.js';
import {
  applyAestheticMaterials,
  createToonMaterial
} from '../map/AestheticMaterials.js';

/**
 * Tranche 6F interior assets: procedural CanvasTexture shell surfaces, toon
 * shell helpers and loaders/cloners for the five generated interior prop GLBs.
 * All textures are 512px linear-filtered CanvasTextures; no external images,
 * no PBR materials and no text geometry.
 */

export const INTERIOR_TEXTURE_SIZE = 512;
export const INTERIOR_FONT_FAMILY = '"Courier New", Courier, monospace';

/** Generated interior prop asset paths (manifest ids match object keys). */
export const INTERIOR_PROP_PATHS = Object.freeze({
  terminalDesk: '/assets/blender/terminal_desk.glb',
  cardCatalogue: '/assets/blender/card_catalogue.glb',
  bookshelf: '/assets/blender/bookshelf.glb',
  doorPortal: '/assets/blender/door_portal.glb',
  ceilingLight: '/assets/blender/ceiling_light.glb'
});

function hexCss(hex) {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

/**
 * Creates a 512px linear-filtered CanvasTexture. `draw` receives the 2D
 * context (if available; jsdom without canvas returns null and is tolerated).
 * @param {(ctx: CanvasRenderingContext2D, size: number) => void} draw
 * @param {{
 *   width?: number,
 *   height?: number,
 *   wrapS?: THREE.Wrapping,
 *   wrapT?: THREE.Wrapping,
 *   repeatX?: number,
 *   repeatY?: number
 * }} [options]
 * @returns {THREE.CanvasTexture}
 */
function createInteriorCanvasTexture(draw, {
  width = INTERIOR_TEXTURE_SIZE,
  height = INTERIOR_TEXTURE_SIZE,
  wrapS = THREE.ClampToEdgeWrapping,
  wrapT = THREE.ClampToEdgeWrapping,
  repeatX = 1,
  repeatY = 1
} = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, { width, height });
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.wrapS = wrapS;
  texture.wrapT = wrapT;
  texture.repeat.set(repeatX, repeatY);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Procedural institutional carpet: fine speckled loop pile on a neutral base
 * that multiplies with the brown `carpet_brown` toon palette colour.
 * @returns {THREE.CanvasTexture}
 */
export function createCarpetTexture() {
  return createInteriorCanvasTexture((ctx, { width, height }) => {
    ctx.fillStyle = '#f0ebe4';
    ctx.fillRect(0, 0, width, height);

    // Deterministic pseudo-random speckles so no external image is needed.
    let seed = 19743;
    const next = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    for (let i = 0; i < 7200; i++) {
      const x = Math.floor(next() * width);
      const y = Math.floor(next() * height);
      const shade = 188 + Math.floor(next() * 62);
      const alpha = 0.18 + next() * 0.28;
      ctx.fillStyle = `rgba(${shade}, ${shade - 6}, ${shade - 12}, ${alpha})`;
      ctx.fillRect(x, y, 1 + (i % 3), 1 + (i % 2));
    }

    // Subtle broad wear bands to break up large flat floors.
    ctx.fillStyle = 'rgba(255, 250, 242, 0.08)';
    for (let y = 0; y < height; y += 64) {
      ctx.fillRect(0, y, width, 18);
    }
  }, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeatX: 4,
    repeatY: 4
  });
}

/**
 * Procedural off-white institutional wall with a dull green skirting band
 * along the bottom edge and faint vertical panel seams/grime.
 * @returns {THREE.CanvasTexture}
 */
export function createWallTexture() {
  const wall = hexCss(EXTERIOR_PALETTE.wall_offwhite);
  const skirting = hexCss(EXTERIOR_PALETTE.door_green);
  const accent = hexCss(EXTERIOR_PALETTE.accent_green);

  return createInteriorCanvasTexture((ctx, { width, height }) => {
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, width, height);

    // Faint block-paint variation / scuffs.
    let seed = 24117;
    const next = () => {
      seed = (seed * 1103515245 + 12345) >>> 0;
      return seed / 0xffffffff;
    };
    for (let i = 0; i < 1600; i++) {
      const x = Math.floor(next() * width);
      const y = Math.floor(next() * height);
      const shade = next() > 0.5 ? 255 : 110;
      ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.035)`;
      ctx.fillRect(x, y, 2 + (i % 4), 1 + (i % 3));
    }

    // Institutional panel seams.
    ctx.strokeStyle = 'rgba(90, 88, 78, 0.16)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= width; x += width / 4) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height * 0.86);
      ctx.stroke();
    }

    // Skirting board along the bottom (~12% of wall height).
    const skirtingTop = Math.round(height * 0.86);
    ctx.fillStyle = skirting;
    ctx.fillRect(0, skirtingTop, width, height - skirtingTop);
    ctx.fillStyle = accent;
    ctx.fillRect(0, skirtingTop, width, Math.max(4, Math.round(height * 0.02)));
    ctx.fillStyle = 'rgba(18, 24, 19, 0.35)';
    ctx.fillRect(0, skirtingTop - 3, width, 3);
  }, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    repeatX: 2,
    repeatY: 1
  });
}

/**
 * Procedural suspended ceiling tiles: 4x4 acoustic tile grid with pinholes,
 * faint stains and darker grid lines.
 * @returns {THREE.CanvasTexture}
 */
export function createCeilingTexture() {
  const tile = hexCss(EXTERIOR_PALETTE.ceiling_tile);
  return createInteriorCanvasTexture((ctx, { width, height }) => {
    ctx.fillStyle = tile;
    ctx.fillRect(0, 0, width, height);

    const cells = 4;
    const step = width / cells;

    for (let row = 0; row < cells; row++) {
      for (let col = 0; col < cells; col++) {
        const x0 = col * step;
        const y0 = row * step;
        // Subtle per-tile tint variation.
        const tint = ((row * 7 + col * 5) % 5) * 3;
        ctx.fillStyle = `rgba(90, 86, 74, ${0.025 + tint * 0.003})`;
        ctx.fillRect(x0, y0, step, step);
      }
    }

    // Acoustic pinholes.
    let seed = 90210;
    const next = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };
    for (let i = 0; i < 2800; i++) {
      const x = Math.floor(next() * width);
      const y = Math.floor(next() * height);
      ctx.fillStyle = 'rgba(72, 69, 60, 0.22)';
      ctx.fillRect(x, y, 1 + (i % 2), 1);
    }

    // Suspended ceiling grid lines.
    ctx.strokeStyle = 'rgba(74, 72, 64, 0.6)';
    ctx.lineWidth = 4;
    for (let i = 0; i <= cells; i++) {
      const pos = i * step;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(width, pos);
      ctx.stroke();
    }
  }, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeatX: 2,
    repeatY: 2
  });
}

/**
 * Procedural institutional paper notice/poster: cream paper, border, bold
 * monospace heading and typewritten body lines. No external images.
 * @param {{title?: string, lines?: string[]}} [content]
 * @returns {THREE.CanvasTexture}
 */
export function createNoticeTexture({ title = 'NOTICE', lines = [] } = {}) {
  const paper = hexCss(EXTERIOR_PALETTE.sign);
  const ink = '#22261f';

  return createInteriorCanvasTexture((ctx, { width, height }) => {
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, width, height);

    // Yellowed edge mottling.
    ctx.fillStyle = 'rgba(122, 104, 68, 0.14)';
    ctx.fillRect(0, 0, width, 14);
    ctx.fillRect(0, height - 14, width, 14);
    ctx.fillRect(0, 0, 14, height);
    ctx.fillRect(width - 14, 0, 14, height);

    // Border.
    const margin = 28;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6;
    ctx.strokeRect(margin, margin, width - margin * 2, height - margin * 2);

    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Heading.
    ctx.font = `bold 54px ${INTERIOR_FONT_FAMILY}`;
    ctx.fillText(String(title).toUpperCase(), width / 2, 108);
    ctx.fillRect(margin + 36, 152, width - (margin + 36) * 2, 4);

    // Body lines, wrapped/fitted inside the border.
    const bodyLines = (Array.isArray(lines) ? lines : [lines])
      .filter((line) => line !== undefined && line !== null)
      .map((line) => String(line).toUpperCase());
    if (bodyLines.length > 0) {
      const availableWidth = width - (margin + 36) * 2;
      const availableHeight = height - 200 - margin - 24;
      const lineHeightFactor = 1.45;
      const byHeight = availableHeight / (bodyLines.length * lineHeightFactor);
      ctx.font = `bold 100px ${INTERIOR_FONT_FAMILY}`;
      const widest = Math.max(
        1,
        ...bodyLines.map((line) => ctx.measureText(line).width)
      );
      const byWidth = (availableWidth / widest) * 100;
      const fontSize = Math.max(16, Math.min(38, byWidth, byHeight));
      ctx.font = `bold ${fontSize}px ${INTERIOR_FONT_FAMILY}`;
      const lineHeight = fontSize * lineHeightFactor;
      const startY = 198 + (availableHeight - (bodyLines.length - 1) * lineHeight) / 2;
      bodyLines.forEach((line, index) => {
        ctx.fillText(line, width / 2, startY + index * lineHeight);
      });
    }
  }, {
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping
  });
}

/**
 * Creates a textured toon notice plane for an interior wall.
 * @param {{title?: string, lines?: string[], width?: number, height?: number, name?: string}} [options]
 * @returns {THREE.Mesh}
 */
export function createNoticePlane({
  title = 'NOTICE',
  lines = [],
  width = 1.1,
  height = 1.1,
  name = 'InteriorNotice'
} = {}) {
  const texture = createNoticeTexture({ title, lines });
  const material = createToonMaterial(0xffffff, {
    map: texture,
    side: THREE.DoubleSide
  });
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    material
  );
  mesh.name = name;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.userData = { isNotice: true };
  return mesh;
}

/**
 * Creates the procedural textured carpet floor plane (base at y=0).
 * @param {number} width
 * @param {number} depth
 * @param {THREE.Material} material
 * @returns {THREE.Mesh}
 */
export function createCarpetFloor(width, depth, material) {
  const geometry = new THREE.PlaneGeometry(width, depth);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'CarpetFloor';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

/**
 * Creates a textured flat-shaded wall box with its base at y=0.
 * @param {number} width
 * @param {number} height
 * @param {number} depth
 * @param {THREE.Material} material
 * @returns {THREE.Mesh}
 */
export function createWallBox(width, height, depth, material) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const wall = new THREE.Mesh(geometry, material);
  wall.name = 'Wall';
  wall.position.y = height / 2;
  wall.castShadow = false;
  wall.receiveShadow = false;
  return wall;
}

/**
 * Creates a downward-facing textured ceiling tile plane at y=0. It is culled
 * from the fixed overhead 3/4 camera so the room remains a cutaway set.
 * @param {number} width
 * @param {number} depth
 * @param {THREE.Material} material
 * @returns {THREE.Mesh}
 */
export function createCeilingPlane(width, depth, material) {
  const geometry = new THREE.PlaneGeometry(width, depth);
  geometry.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'CeilingTiles';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

/**
 * Creates the visible cutaway ceiling border strips (shallow tile boxes at
 * the top of the room perimeter) so ceiling tiles remain readable from the
 * fixed 3/4 camera without covering the play space.
 * @param {number} width
 * @param {number} depth
 * @param {number} borderWidth
 * @param {THREE.Material} material
 * @returns {THREE.Group}
 */
export function createCeilingBorder(width, depth, borderWidth, material) {
  const group = new THREE.Group();
  group.name = 'CeilingBorder';
  const thickness = 0.04;
  const sideDepth = Math.max(0.01, depth - borderWidth * 2);

  const strips = [
    { name: 'CeilingBorder_North', w: width, d: borderWidth, x: 0, z: -(depth - borderWidth) / 2 },
    { name: 'CeilingBorder_South', w: width, d: borderWidth, x: 0, z: (depth - borderWidth) / 2 },
    { name: 'CeilingBorder_West', w: borderWidth, d: sideDepth, x: -(width - borderWidth) / 2, z: 0 },
    { name: 'CeilingBorder_East', w: borderWidth, d: sideDepth, x: (width - borderWidth) / 2, z: 0 }
  ];

  for (const strip of strips) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(strip.w, thickness, strip.d),
      material
    );
    mesh.name = strip.name;
    mesh.position.set(strip.x, 0, strip.z);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    group.add(mesh);
  }
  return group;
}

/** @deprecated Use createCarpetFloor with a textured material. */
export function createFloor(width, depth, color) {
  const material = createToonMaterial(color);
  return createCarpetFloor(width, depth, material);
}

/** @deprecated Use createWallBox with a textured material. */
export function createWall(width, height, depth, color) {
  const material = createToonMaterial(color);
  return createWallBox(width, height, depth, material);
}

/** @deprecated Bookshelves are loaded from bookshelf.glb in Tranche 6F. */
export function createBookshelf(width, height, depth) {
  const group = new THREE.Group();
  const material = createToonMaterial(EXTERIOR_PALETTE.desk_wood);

  const shelfCount = 4;
  const shelfHeight = height / shelfCount;
  for (let i = 0; i < shelfCount; i++) {
    const shelf = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.1, depth),
      material
    );
    shelf.position.y = i * shelfHeight + shelfHeight / 2;
    shelf.castShadow = false;
    group.add(shelf);
  }

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, 0.2),
    material
  );
  frame.position.set(0, height / 2, depth / 2 + 0.1);
  frame.castShadow = false;
  group.add(frame);

  return group;
}

/**
 * Loads the five interior prop GLB templates once for the scene. Callers
 * clone them per room/prop so room reload disposal never mutates templates.
 * @returns {Promise<Record<string, THREE.Object3D>>}
 */
export async function loadInteriorPropTemplates() {
  const entries = await Promise.all(
    Object.entries(INTERIOR_PROP_PATHS).map(async ([key, path]) => {
      const template = await loadAsset(path);
      return [key, template];
    })
  );
  return Object.fromEntries(entries);
}

/**
 * Instantiates a fresh, independently disposable toon prop from a template:
 * clones geometry (so reload disposal is safe), converts DL_* materials to
 * toon materials via the palette and disables shadows.
 * @param {THREE.Object3D} template
 * @returns {THREE.Group}
 */
export function createInteriorPropInstance(template) {
  const source = template.clone(true);
  source.traverse((child) => {
    if (child.isMesh) {
      if (child.geometry) {
        child.geometry = child.geometry.clone();
      }
      // Clone materials so applyAestheticMaterials' disposal of replaced
      // materials never touches the cached template's shared instances.
      if (Array.isArray(child.material)) {
        child.material = child.material.map((material) => material.clone());
      } else if (child.material) {
        child.material = child.material.clone();
      }
      child.castShadow = false;
      child.receiveShadow = false;
    }
  });

  applyAestheticMaterials(source, { outline: false });
  source.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = false;
      child.receiveShadow = false;
    }
  });

  const group = new THREE.Group();
  group.add(source);
  return group;
}
