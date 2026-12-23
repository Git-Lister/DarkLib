/**
 * Procedural NPC stand-ins for the base episode: clones player.glb, applies
 * toon palette materials with a per-cast coat colour override, and adds a
 * CanvasTexture monospace name tag above the head. No new GLB assets.
 */
import * as THREE from 'three';
import { loadAsset } from '../map/AssetLoader.js';
import { applyAestheticMaterials } from '../map/AestheticMaterials.js';
import { CAST } from '../mystery/Cast.js';
import { ROLES } from '../mystery/Roles.js';

const PLAYER_ASSET_PATH = '/assets/blender/player.glb';

export const CAST_COAT_COLORS = Object.freeze({
  dutyOfficer: 0x6b2b2b,
  facilitiesManager: 0x3b5a3b,
  writerInResidence: 0x4b3b6b,
  registrarBursar: 0x555555,
  headLibrarian: 0x2f4a4f,
});

const NAME_TAG_BG = '#d8d2bd';
const NAME_TAG_INK = '#1a1f22';

/**
 * Creates a CanvasTexture name tag with monospace dark ink on cream stock.
 * @param {string} text
 * @returns {THREE.CanvasTexture}
 */
export function createNpcNameTagTexture(text) {
  const width = 512;
  const height = 96;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = NAME_TAG_BG;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = NAME_TAG_INK;
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, width - 8, height - 8);
    ctx.fillStyle = NAME_TAG_INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let fontSize = 26;
    ctx.font = `bold ${fontSize}px "Courier New", Courier, monospace`;
    while (fontSize > 14 && ctx.measureText(String(text)).width > width - 36) {
      fontSize -= 2;
      ctx.font = `bold ${fontSize}px "Courier New", Courier, monospace`;
    }
    ctx.fillText(String(text), width / 2, height / 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Creates a name-tag sprite with the cream CanvasTexture.
 * @param {string} text
 * @returns {THREE.Sprite}
 */
export function createNpcNameTag(text) {
  const texture = createNpcNameTagTexture(text);
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.name = 'NpcNameTag';
  sprite.scale.set(2.6, 0.4875, 1);
  return sprite;
}

/**
 * Builds an NPC stand-in group from a cloned player.glb.
 * @param {{ castId: string, role: string, eventBus?: any, gameState?: any }} params
 * @returns {Promise<THREE.Group>}
 */
export async function createNpcStandin({
  castId,
  role,
  eventBus,
  gameState,
} = {}) {
  void eventBus;
  void gameState;

  const source = await loadAsset(PLAYER_ASSET_PATH);
  const model = source.clone(true);

  const coatSlots = [];
  model.traverse((child) => {
    if (!child.isMesh) return;
    const materials = Array.isArray(child.material)
      ? child.material
      : [child.material];
    const indices = [];
    materials.forEach((material, index) => {
      if (!material) return;
      if (
        material.name === 'DL_Coat' ||
        (material.userData && material.userData.paletteKey === 'coat') ||
        (child.userData && child.userData.paletteKey === 'coat')
      ) {
        indices.push(index);
      }
    });
    if (indices.length > 0) {
      coatSlots.push({ mesh: child, indices });
    }
  });

  applyAestheticMaterials(model, { outline: false });

  const coatColor = CAST_COAT_COLORS[castId];
  if (typeof coatColor === 'number') {
    for (const { mesh, indices } of coatSlots) {
      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      for (const index of indices) {
        const material = materials[index];
        if (material && material.color) {
          material.color.setHex(coatColor);
        }
      }
    }
  }

  const root = new THREE.Group();
  root.name = `NpcStandin_${role || 'role'}_${castId || 'cast'}`;
  root.add(model);

  const castName = CAST[castId] ? CAST[castId].name : castId || 'Unknown';
  const roleLabel = ROLES[role] ? ROLES[role].label : role || 'Unknown';
  const tag = createNpcNameTag(`${castName} — ${roleLabel}`);
  tag.position.set(0, 2.08, 0);
  root.add(tag);

  root.userData = {
    isNpc: true,
    npcRole: role,
    castId,
  };

  return root;
}

export default createNpcStandin;
