import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST_PATH = path.join(ROOT, 'tools', 'asset_manifest.json');
const GLB_DIR = path.join(ROOT, 'public', 'assets', 'blender');

const GLB_MAGIC = 0x46546c67;
const GLB_CHUNK_JSON = 0x4e4f534a;
const GL_TRIANGLES = 4;

const REQUIRED_ASSET_FIELDS = [
  'id',
  'output',
  'builder',
  'category',
  'max_tris',
  'max_kb',
  'materials',
  'description'
];

const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

/**
 * Parses the JSON chunk of a binary glTF (.glb) file.
 * @param {string} filePath
 * @returns {object}
 */
function readGlbJson(filePath) {
  const buffer = fs.readFileSync(filePath);
  expect(buffer.length).toBeGreaterThanOrEqual(12);
  expect(buffer.readUInt32LE(0)).toBe(GLB_MAGIC);
  expect(buffer.readUInt32LE(4)).toBe(2);

  const totalLength = buffer.readUInt32LE(8);
  expect(totalLength).toBeLessThanOrEqual(buffer.length);

  let offset = 12;
  while (offset + 8 <= totalLength) {
    const chunkLength = buffer.readUInt32LE(offset);
    const chunkType = buffer.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    if (chunkType === GLB_CHUNK_JSON) {
      return JSON.parse(
        buffer.subarray(dataStart, dataStart + chunkLength).toString('utf8')
      );
    }
    offset = dataStart + chunkLength;
  }
  throw new Error(`No JSON chunk found in ${filePath}`);
}

function materialNames(gltf) {
  return (gltf.materials || []).map((material) => material.name || '');
}

function totalTriangles(gltf) {
  let triangles = 0;
  for (const mesh of gltf.meshes || []) {
    for (const primitive of mesh.primitives || []) {
      const mode = primitive.mode === undefined ? GL_TRIANGLES : primitive.mode;
      if (mode !== GL_TRIANGLES) continue;
      const accessorIndex = primitive.indices !== undefined
        ? primitive.indices
        : primitive.attributes.POSITION;
      const accessor = (gltf.accessors || [])[accessorIndex];
      if (accessor) {
        triangles += Math.floor(accessor.count / 3);
      }
    }
  }
  return triangles;
}

function positionMinYs(gltf) {
  const minYs = [];
  for (const mesh of gltf.meshes || []) {
    for (const primitive of mesh.primitives || []) {
      const posIndex = primitive.attributes && primitive.attributes.POSITION;
      if (posIndex === undefined) continue;
      const accessor = (gltf.accessors || [])[posIndex];
      if (accessor && Array.isArray(accessor.min) && accessor.min.length >= 2) {
        minYs.push(accessor.min[1]);
      }
    }
  }
  return minYs;
}

/**
 * Computes world-space min Y for every primitive by accumulating node
 * translations down the glTF node hierarchy (handles multi-node rigs whose
 * part pivots are translated above/below the base).
 * @param {object} gltf
 * @returns {number[]}
 */
function worldPositionMinYs(gltf) {
  const nodes = gltf.nodes || [];
  const minYs = [];
  const visit = (nodeIndex, parentY) => {
    const node = nodes[nodeIndex];
    if (!node) return;
    const translationY =
      Array.isArray(node.translation) && node.translation.length >= 2
        ? node.translation[1]
        : 0;
    const worldY = parentY + translationY;
    if (node.mesh !== undefined) {
      const mesh = (gltf.meshes || [])[node.mesh];
      for (const primitive of (mesh && mesh.primitives) || []) {
        const posIndex = primitive.attributes && primitive.attributes.POSITION;
        if (posIndex === undefined) continue;
        const accessor = (gltf.accessors || [])[posIndex];
        if (accessor && Array.isArray(accessor.min) && accessor.min.length >= 2) {
          minYs.push(accessor.min[1] + worldY);
        }
      }
    }
    for (const childIndex of node.children || []) {
      visit(childIndex, worldY);
    }
  };

  const sceneIndex = gltf.scene ?? 0;
  const scene = (gltf.scenes || [])[sceneIndex];
  const roots = scene && Array.isArray(scene.nodes)
    ? scene.nodes
    : nodes.map((_, index) => index);
  for (const rootIndex of roots) {
    visit(rootIndex, 0);
  }
  return minYs;
}

describe('Asset manifest schema', () => {
  it('declares version 1 and a DL_* material/texture contract', () => {
    expect(manifest.version).toBe(1);

    const contract = manifest.material_contract;
    expect(contract).toBeDefined();
    expect(contract.prefix).toBe('DL_');
    expect(contract.materials).toBeTypeOf('object');
    for (const [name, definition] of Object.entries(contract.materials)) {
      expect(name.startsWith('DL_')).toBe(true);
      expect(Array.isArray(definition.base_color)).toBe(true);
      expect(definition.base_color.length).toBe(4);
    }

    expect(contract.texture_rules).toMatchObject({
      min_size_px: 512,
      max_size_px: 1024,
      filter: 'linear',
      embed_in_glb: true
    });
  });

  it('has a non-empty assets array with required fields, DL_* materials and positive budgets', () => {
    expect(Array.isArray(manifest.assets)).toBe(true);
    expect(manifest.assets.length).toBeGreaterThan(0);

    for (const asset of manifest.assets) {
      for (const field of REQUIRED_ASSET_FIELDS) {
        expect(asset[field], `${asset.id || 'asset'} missing ${field}`).toBeDefined();
      }
      expect(typeof asset.id).toBe('string');
      expect(asset.id.length).toBeGreaterThan(0);
      expect(typeof asset.output).toBe('string');
      expect(asset.builder).toMatch(/^generators\.[A-Za-z0-9_]+:[A-Za-z0-9_]+$/);
      expect(asset.max_tris).toBeGreaterThan(0);
      expect(asset.max_kb).toBeGreaterThan(0);
      expect(Array.isArray(asset.materials)).toBe(true);
      expect(asset.materials.length).toBeGreaterThan(0);
      for (const name of asset.materials) {
        expect(name.startsWith('DL_')).toBe(true);
      }
    }
  });

  it('includes tree and library budgets per spec', () => {
    const tree = manifest.assets.find((asset) => asset.id === 'tree');
    const library = manifest.assets.find((asset) => asset.id === 'library');

    expect(tree).toBeDefined();
    expect(tree.output).toBe('tree.glb');
    expect(tree.builder).toBe('generators.tree:build_tree');
    expect(tree.category).toBe('prop');
    expect(tree.max_tris).toBe(60);
    expect(tree.max_kb).toBe(100);
    expect(tree.materials).toEqual(expect.arrayContaining(['DL_Trunk', 'DL_Canopy']));

    expect(library).toBeDefined();
    expect(library.output).toBe('library.glb');
    expect(library.builder).toBe('generators.library:build_library');
    expect(library.category).toBe('building');
    expect(library.max_tris).toBe(3000);
    expect(library.max_kb).toBe(600);
    expect(library.materials).toEqual(
      expect.arrayContaining([
        'DL_Concrete',
        'DL_Roof',
        'DL_Window_Dark',
        'DL_Window_Lit',
        'DL_Entrance',
        'DL_Sign',
        'DL_Mast'
      ])
    );
  });

  it('includes the 6G player character budget and rig materials', () => {
    const player = manifest.assets.find((asset) => asset.id === 'player');

    expect(player).toBeDefined();
    expect(player.output).toBe('player.glb');
    expect(player.builder).toBe('generators.player:build_player');
    expect(player.category).toBe('character');
    expect(player.max_tris).toBe(900);
    expect(player.max_kb).toBe(180);
    expect(player.materials).toEqual([
      'DL_Coat',
      'DL_Trousers',
      'DL_Skin',
      'DL_Hair',
      'DL_Shirt'
    ]);

    const contract = manifest.material_contract.materials;
    for (const name of player.materials) {
      expect(contract[name]).toBeDefined();
    }
  });
});

describe('tree.glb contract', () => {
  const treeAsset = manifest.assets.find((asset) => asset.id === 'tree');
  const treeGltf = readGlbJson(path.join(GLB_DIR, 'tree.glb'));

  it('includes DL_Trunk and DL_Canopy and no building materials', () => {
    const names = materialNames(treeGltf);
    expect(names).toContain('DL_Trunk');
    expect(names).toContain('DL_Canopy');
    expect(names).not.toContain('DL_Concrete');
    expect(names).not.toContain('DL_Roof');
  });

  it('stays within the manifest triangle budget', () => {
    expect(totalTriangles(treeGltf)).toBeLessThanOrEqual(treeAsset.max_tris);
  });

  it('has base-centre origin with min Y near zero (glTF Y-up)', () => {
    const minYs = positionMinYs(treeGltf);
    expect(minYs.length).toBeGreaterThan(0);
    for (const minY of minYs) {
      expect(minY).toBeGreaterThanOrEqual(-0.01);
    }
    expect(Math.min(...minYs)).toBeLessThanOrEqual(0.02);
  });
});

describe('library.glb contract', () => {
  const libraryAsset = manifest.assets.find((asset) => asset.id === 'library');
  const libraryGltf = readGlbJson(path.join(GLB_DIR, 'library.glb'));

  it('includes the 6D.1 hero materials and no tree materials', () => {
    const names = materialNames(libraryGltf);
    expect(names).toEqual(expect.arrayContaining([
      'DL_Concrete',
      'DL_Roof',
      'DL_Window_Dark',
      'DL_Window_Lit',
      'DL_Entrance',
      'DL_Sign',
      'DL_Mast'
    ]));
    expect(names).not.toContain('DL_Trunk');
    expect(names).not.toContain('DL_Canopy');
  });

  it('contains no Tree node (stray-mesh regression)', () => {
    const nodeNames = (libraryGltf.nodes || []).map((node) => node.name || '');
    expect(nodeNames.length).toBeGreaterThan(0);
    expect(nodeNames.some((name) => /tree/i.test(name))).toBe(false);
  });

  it('stays within the manifest triangle budget', () => {
    expect(totalTriangles(libraryGltf)).toBeLessThanOrEqual(libraryAsset.max_tris);
  });

  it('has base-centre origin with min Y near zero (glTF Y-up)', () => {
    const minYs = positionMinYs(libraryGltf);
    expect(minYs.length).toBeGreaterThan(0);
    for (const minY of minYs) {
      expect(minY).toBeGreaterThanOrEqual(-0.01);
    }
    expect(Math.min(...minYs)).toBeLessThanOrEqual(0.02);
  });
});

describe('player.glb contract (Tranche 6G)', () => {
  const playerAsset = manifest.assets.find((asset) => asset.id === 'player');
  const playerGltf = readGlbJson(path.join(GLB_DIR, 'player.glb'));
  const PART_NAMES = [
    'Player_Body',
    'Player_Head',
    'Player_ArmL',
    'Player_ArmR',
    'Player_LegL',
    'Player_LegR'
  ];

  it('has the exact character material set and no building/prop materials', () => {
    expect(materialNames(playerGltf).sort()).toEqual(
      ['DL_Coat', 'DL_Hair', 'DL_Shirt', 'DL_Skin', 'DL_Trousers'].sort()
    );
  });

  it('exports the Player root Empty with six named rig part children', () => {
    const nodes = playerGltf.nodes || [];
    const rootIndex = nodes.findIndex((node) => node.name === 'Player');
    expect(rootIndex).toBeGreaterThanOrEqual(0);

    const root = nodes[rootIndex];
    const childNames = (root.children || [])
      .map((index) => nodes[index] && nodes[index].name)
      .sort();
    expect(childNames).toEqual([...PART_NAMES].sort());

    // Each part must have its own mesh and pivot translation (arm/leg rigs).
    for (const partName of PART_NAMES) {
      const part = nodes.find((node) => node.name === partName);
      expect(part, `${partName} node`).toBeDefined();
      expect(part.mesh).toBeTypeOf('number');
    }
    const armL = nodes.find((node) => node.name === 'Player_ArmL');
    const legL = nodes.find((node) => node.name === 'Player_LegL');
    expect(armL.translation[1]).toBeGreaterThan(1.3);
    expect(legL.translation[1]).toBeGreaterThan(0.7);
  });

  it('stays within the manifest triangle budget', () => {
    expect(totalTriangles(playerGltf)).toBeLessThanOrEqual(playerAsset.max_tris);
  });

  it('has base min Y near zero in world space with a full-height character', () => {
    const minYs = worldPositionMinYs(playerGltf);
    expect(minYs.length).toBeGreaterThan(0);
    for (const minY of minYs) {
      expect(minY).toBeGreaterThanOrEqual(-0.01);
    }
    const baseY = Math.min(...minYs);
    expect(baseY).toBeLessThanOrEqual(0.02);
    expect(baseY).toBeGreaterThanOrEqual(-0.01);
  });
});

/**
 * Expected contract for every Tranche 6D.1 asset. Exact material sets catch
 * stray/leaked materials between exports; node names catch stray meshes.
 */
const SIX_D1_CONTRACTS = [
  { id: 'tree', node: 'Tree', materials: ['DL_Trunk', 'DL_Canopy'] },
  {
    id: 'library',
    node: 'Library',
    materials: [
      'DL_Concrete',
      'DL_Roof',
      'DL_Window_Dark',
      'DL_Window_Lit',
      'DL_Entrance',
      'DL_Entrance_Glass',
      'DL_Sign',
      'DL_Mast',
      'DL_Grass'
    ]
  },
  {
    id: 'building_generic',
    node: 'BuildingGeneric',
    materials: [
      'DL_Concrete',
      'DL_Roof',
      'DL_Window_Dark',
      'DL_Window_Lit'
    ]
  },
  { id: 'dead_tree', node: 'DeadTree', materials: ['DL_Trunk'] },
  { id: 'lamp_post', node: 'LampPost', materials: ['DL_Mast', 'DL_Window_Lit'] },
  { id: 'signpost', node: 'Signpost', materials: ['DL_Mast', 'DL_Sign'] },
  { id: 'sign_board', node: 'SignBoard', materials: ['DL_Sign', 'DL_Mast'] },
  { id: 'viaduct', node: 'Viaduct', materials: ['DL_Concrete', 'DL_Roof'] }
];

describe('Tranche 6D.1 GLB contracts', () => {
  for (const contract of SIX_D1_CONTRACTS) {
    it(`${contract.id}.glb has the expected materials, node and budgets`, () => {
      const asset = manifest.assets.find((entry) => entry.id === contract.id);
      expect(asset).toBeDefined();

      const gltf = readGlbJson(path.join(GLB_DIR, asset.output));

      expect(materialNames(gltf).sort()).toEqual(
        [...contract.materials].sort()
      );

      const nodeNames = (gltf.nodes || []).map((node) => node.name || '');
      expect(nodeNames).toContain(contract.node);

      expect(totalTriangles(gltf)).toBeLessThanOrEqual(asset.max_tris);

      const minYs = positionMinYs(gltf);
      expect(minYs.length).toBeGreaterThan(0);
      for (const minY of minYs) {
        expect(minY).toBeGreaterThanOrEqual(-0.01);
      }
      expect(Math.min(...minYs)).toBeLessThanOrEqual(0.02);
    });
  }
});

/**
 * Tranche 6F interior sculpted prop contracts: one joined mesh per asset,
 * exact material sets, manifest budgets and base-centre origin (min Y ~ 0).
 */
const SIX_F_CONTRACTS = [
  {
    id: 'terminal_desk',
    node: 'TerminalDesk',
    materials: ['DL_Desk', 'DL_Metal', 'DL_Screen'],
    maxTris: 900,
    maxKb: 180
  },
  {
    id: 'card_catalogue',
    node: 'CardCatalogue',
    materials: ['DL_Desk', 'DL_Metal', 'DL_Sign'],
    maxTris: 500,
    maxKb: 120
  },
  {
    id: 'bookshelf',
    node: 'Bookshelf',
    materials: ['DL_Desk', 'DL_Accent_Green', 'DL_Carpet'],
    maxTris: 650,
    maxKb: 140
  },
  {
    id: 'door_portal',
    node: 'DoorPortal',
    materials: ['DL_Door', 'DL_Metal', 'DL_Window_Dark'],
    maxTris: 300,
    maxKb: 80
  },
  {
    id: 'ceiling_light',
    node: 'CeilingLight',
    materials: ['DL_Metal', 'DL_Screen'],
    maxTris: 200,
    maxKb: 60
  }
];

describe('Tranche 6F interior prop GLB contracts', () => {
  for (const contract of SIX_F_CONTRACTS) {
    it(`${contract.id}.glb has the expected materials, node and budgets`, () => {
      const asset = manifest.assets.find((entry) => entry.id === contract.id);
      expect(asset).toBeDefined();
      expect(asset.output).toBe(`${contract.id}.glb`);
      expect(asset.builder).toBe(
        `generators.interior_props:build_${contract.id}`
      );
      expect(asset.max_tris).toBe(contract.maxTris);
      expect(asset.max_kb).toBe(contract.maxKb);
      expect(asset.materials).toEqual(contract.materials);

      const gltf = readGlbJson(path.join(GLB_DIR, asset.output));

      expect(materialNames(gltf).sort()).toEqual(
        [...contract.materials].sort()
      );

      const nodeNames = (gltf.nodes || []).map((node) => node.name || '');
      expect(nodeNames).toContain(contract.node);
      // Single joined mesh per prop glb.
      const meshNodes = (gltf.nodes || []).filter(
        (node) => node.mesh !== undefined
      );
      expect(meshNodes.length).toBe(1);
      expect(meshNodes[0].name).toBe(contract.node);

      expect(totalTriangles(gltf)).toBeLessThanOrEqual(asset.max_tris);

      const minYs = positionMinYs(gltf);
      expect(minYs.length).toBeGreaterThan(0);
      for (const minY of minYs) {
        expect(minY).toBeGreaterThanOrEqual(-0.01);
      }
      expect(Math.min(...minYs)).toBeLessThanOrEqual(0.02);
    });
  }

  it('declares the 8 interior material contract colours', () => {
    const contract = manifest.material_contract.materials;
    const expected = {
      DL_Carpet: [0.35, 0.24, 0.17, 1.0],
      DL_Wall: [0.79, 0.77, 0.72, 1.0],
      DL_Accent_Green: [0.31, 0.42, 0.32, 1.0],
      DL_Ceiling: [0.72, 0.71, 0.65, 1.0],
      DL_Desk: [0.29, 0.22, 0.16, 1.0],
      DL_Metal: [0.23, 0.24, 0.25, 1.0],
      DL_Screen: [0.48, 0.60, 0.35, 1.0],
      DL_Door: [0.27, 0.37, 0.28, 1.0]
    };

    for (const [name, baseColor] of Object.entries(expected)) {
      expect(contract[name], `${name} material`).toBeDefined();
      expect(contract[name].base_color).toEqual(baseColor);
    }
  });
});
