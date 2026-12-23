import * as THREE from 'three';
import { MAP_NODES } from './MapData.js';
import {
  createBuildingMesh,
  createTreeMesh,
  createDeadTreeMesh,
  createLampPostMesh,
  createSignpostMesh,
  createSignBoardMesh,
  createViaductMesh,
  createPlayerMesh,
  disposeObject,
  OUTLINE_ASSET_PATHS
} from './MapAssets.js';
import { EXTERIOR_PALETTE } from './AestheticPalette.js';
import { applyAestheticMaterials } from './AestheticMaterials.js';
import { createMapCamera } from './CameraRig.js';
import { createCampusBaseboard } from './CampusGround.js';
import {
  createSignBoardLabel,
  createLibraryPlateLabel,
  createStreetSignMesh
} from './Signage.js';
import PlayerController from '../player/PlayerController.js';

const LIBRARY_ASSET_PATH = '/assets/blender/library.glb';
const GENERIC_BUILDING_ASSET_PATH = '/assets/blender/building_generic.glb';

// Cold blue-grey night backdrop and moonlit/cold ambient lighting. No
// real-time shadows or post-processing; lit windows stay emissive via the
// toon material contract.
const NIGHT_BACKGROUND_COLOR = 0x1c2328;
const AMBIENT_COLOR = 0x7d92a8;
const AMBIENT_INTENSITY = 0.32;
const MOONLIGHT_COLOR = 0xa9c4dd;
const MOONLIGHT_INTENSITY = 0.72;

// Viaduct local +X runs top-left to right-middle across the baseboard,
// crossing over Oxford Road at roughly x=24.4, z=-2.7.
const VIADUCT_POSITION = { x: 0, z: -11.5 };
const VIADUCT_HEADING = -Math.atan2(18, 60);
// Local pier X positions mirror tools/generators/viaduct.py (skip Oxford Rd).
const VIADUCT_PIERS = [-29.5, -22.0, -14.5, -7.0, 0.5, 8.0, 15.5, 22.5, 30.8];

// Free-roam map bounds and fixed prop placements (also used for colliders).
const PLAYER_BOUNDS = { minX: -31, maxX: 31, minZ: -23, maxZ: 27, margin: 0.4 };
const PLAYER_START = { x: 0, z: 10.5 };
const DEAD_TREE_POSITION = { x: -13, z: -4.2 };
const LAMP_POSITIONS = [
  { x: -9.5, z: 8.5 },
  { x: 9.8, z: 8.5 },
  { x: -9.5, z: -8.5 },
  { x: 18, z: -9.5 }
];
const SIGNPOST_POSITIONS = [
  { x: -10.5, z: 9.8 },
  { x: 12.5, z: 15.5 }
];
const GENERIC_NODE_HALF_W = 3.5;
const GENERIC_NODE_HALF_D = 2.5;

function buildMapColliders() {
  const colliders = [
    // Library core + split front colliders leaving the x[-3,3] portal gap.
    { type: 'box', minX: -7.5, maxX: 7.5, minZ: -6.5, maxZ: 4.5 },
    { type: 'box', minX: -7.5, maxX: -3.0, minZ: 4.5, maxZ: 6.8 },
    { type: 'box', minX: 3.0, maxX: 7.5, minZ: 4.5, maxZ: 6.8 },
    // Sign board in front of the entrance.
    { type: 'box', minX: -2.5, maxX: 2.5, minZ: 8.85, maxZ: 9.15 },
    // Dead tree, lamps and signposts.
    { type: 'circle', x: DEAD_TREE_POSITION.x, z: DEAD_TREE_POSITION.z, r: 1.0 }
  ];

  for (const node of MAP_NODES) {
    if (node.id === 'library') continue;
    colliders.push({
      type: 'box',
      minX: node.x - GENERIC_NODE_HALF_W,
      maxX: node.x + GENERIC_NODE_HALF_W,
      minZ: node.z - GENERIC_NODE_HALF_D,
      maxZ: node.z + GENERIC_NODE_HALF_D
    });
  }

  const cos = Math.cos(VIADUCT_HEADING);
  const sin = Math.sin(VIADUCT_HEADING);
  for (const localX of VIADUCT_PIERS) {
    const x = VIADUCT_POSITION.x + localX * cos;
    const z = VIADUCT_POSITION.z - localX * sin;
    colliders.push({
      type: 'box',
      minX: x - 0.6,
      maxX: x + 0.6,
      minZ: z - 0.6,
      maxZ: z + 0.6
    });
  }

  for (const pos of LAMP_POSITIONS) {
    colliders.push({ type: 'circle', x: pos.x, z: pos.z, r: 0.3 });
  }
  for (const pos of SIGNPOST_POSITIONS) {
    colliders.push({ type: 'circle', x: pos.x, z: pos.z, r: 0.25 });
  }

  return colliders;
}

function buildArrivalZones() {
  const zones = [
    {
      nodeId: 'library',
      minX: -3,
      maxX: 3,
      minZ: 5.8,
      maxZ: 7.6,
      resetBox: { minX: -4.5, maxX: 4.5, minZ: 4.3, maxZ: 9.1 }
    }
  ];

  for (const node of MAP_NODES) {
    if (node.id === 'library') continue;
    const triggerPad = 1.2;
    const resetPad = 2.5;
    zones.push({
      nodeId: node.id,
      minX: node.x - GENERIC_NODE_HALF_W - triggerPad,
      maxX: node.x + GENERIC_NODE_HALF_W + triggerPad,
      minZ: node.z - GENERIC_NODE_HALF_D - triggerPad,
      maxZ: node.z + GENERIC_NODE_HALF_D + triggerPad,
      resetBox: {
        minX: node.x - GENERIC_NODE_HALF_W - resetPad,
        maxX: node.x + GENERIC_NODE_HALF_W + resetPad,
        minZ: node.z - GENERIC_NODE_HALF_D - resetPad,
        maxZ: node.z + GENERIC_NODE_HALF_D + resetPad
      }
    });
  }

  return zones;
}

/**
 * MapScene renders the fixed 3/4 orthographic model-village campus: baseboard,
 * roads, viaduct, building models at node coordinates, exterior props (dead
 * tree, lamps, signposts, sign board with CanvasTexture text), scattered trees,
 * night lighting, and the player character.
 */
export default class MapScene {
  constructor(eventBus, gameState) {
    /** @type {import('../events/EventBus.js').default} */
    this.eventBus = eventBus;
    /** @type {import('../state/GameState.js').default} */
    this.gameState = gameState;
    /** @type {THREE.Scene|null} */
    this.scene = null;
    /** @type {THREE.OrthographicCamera|null} */
    this.camera = null;
    /** @type {THREE.WebGLRenderer|null} */
    this.renderer = null;
    /** @type {PlayerController|null} */
    this.playerController = null;
    /** @type {THREE.Object3D|null} */
    this.libraryBuilding = null;
  }

  /**
   * Initialise the map scene: night scene, fixed orthographic 3/4 camera,
   * cold ambient + directional moonlight, baseboard/roads, viaduct, buildings,
   * exterior props, signage text, trees, and player controller. Loads .glb
   * assets asynchronously and applies the toon aesthetic palette.
   * @param {THREE.WebGLRenderer} renderer
   * @param {{playerStart?: {x:number,z:number}}} [options]
   * @returns {Promise<void>}
   */
  async init(renderer, options = {}) {
    this.renderer = renderer;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(NIGHT_BACKGROUND_COLOR);

    const aspect =
      renderer.domElement.clientWidth / renderer.domElement.clientHeight || 1;
    this.camera = createMapCamera(aspect);

    // Night lighting: cold blue-grey ambient + one directional moonlight.
    const ambient = new THREE.AmbientLight(AMBIENT_COLOR, AMBIENT_INTENSITY);
    this.scene.add(ambient);

    const moonlight = new THREE.DirectionalLight(
      MOONLIGHT_COLOR,
      MOONLIGHT_INTENSITY
    );
    moonlight.position.set(-14, 24, 12);
    moonlight.castShadow = false;
    this.scene.add(moonlight);

    // Model-village baseboard plinth with tarmac, grass verges, Oxford Road,
    // Chester Street, kerbs and lane markings.
    const baseboard = createCampusBaseboard();
    this.scene.add(baseboard);

    // Elevated Mancunian Way viaduct running top-left to right-middle and
    // crossing over Oxford Road (toon only, background structure).
    const viaduct = await createViaductMesh();
    applyAestheticMaterials(viaduct, { outline: false });
    viaduct.position.set(VIADUCT_POSITION.x, 0, VIADUCT_POSITION.z);
    viaduct.rotation.y = VIADUCT_HEADING;
    this.scene.add(viaduct);

    // Buildings at node coordinates. The library node uses the hero
    // library.glb (toon + outline); other nodes use building_generic.glb
    // (toon only). Both are generated with a base-centre origin at y=0.
    for (const node of MAP_NODES) {
      const assetPath = node.id === 'library'
        ? LIBRARY_ASSET_PATH
        : GENERIC_BUILDING_ASSET_PATH;
      const building = await createBuildingMesh(
        EXTERIOR_PALETTE.concrete,
        assetPath
      );
      applyAestheticMaterials(building, {
        outline: OUTLINE_ASSET_PATHS.has(assetPath)
      });
      building.position.set(node.x, 0, node.z);
      if (node.id === 'library') {
        building.add(createLibraryPlateLabel());
        building.traverse((child) => {
          child.userData = {
            ...(child.userData || {}),
            isMapEntrance: true,
            mapNodeId: 'library'
          };
        });
        this.libraryBuilding = building;
      }
      this.scene.add(building);
    }

    // Gnarled dead tree as the hero prop beside the library, on the back-left
    // lawn clear of the expanded library footprint, roads and viaduct.
    const deadTree = await createDeadTreeMesh();
    applyAestheticMaterials(deadTree, { outline: false });
    deadTree.position.set(DEAD_TREE_POSITION.x, 0, DEAD_TREE_POSITION.z);
    deadTree.rotation.y = 0.7;
    deadTree.scale.setScalar(1.8);
    this.scene.add(deadTree);

    // Large sign board in front of the library entrance (+Z facade) with its
    // CanvasTexture title facing the fixed camera.
    const signBoard = await createSignBoardMesh();
    applyAestheticMaterials(signBoard, { outline: false });
    signBoard.add(createSignBoardLabel());
    signBoard.position.set(0, 0, 9);
    this.scene.add(signBoard);

    // Street-name signs beside the roads, facing the fixed camera (+Z).
    this.scene.add(createStreetSignMesh('OXFORD ROAD', -8, 21.4));
    this.scene.add(createStreetSignMesh('CHESTER STREET', -15, 9.8));
    this.scene.add(createStreetSignMesh('MANCUNIAN WAY', 17, -1.3));

    // Lamp posts around the library / visible path lines.
    for (const pos of LAMP_POSITIONS) {
      const lamp = await createLampPostMesh();
      applyAestheticMaterials(lamp, { outline: false });
      lamp.position.set(pos.x, 0, pos.z);
      this.scene.add(lamp);
    }

    // Directional signposts near the library-to-neighbour junctions.
    for (const pos of SIGNPOST_POSITIONS) {
      const signpost = await createSignpostMesh();
      applyAestheticMaterials(signpost, { outline: false });
      signpost.position.set(pos.x, 0, pos.z);
      this.scene.add(signpost);
    }

    // Scatter a few trees (loaded from tree.glb), placed on grass verges.
    // Toon-shaded only — no outline.
    const treePositions = [
      { x: -17, z: -8 },
      { x: -24, z: 5.5 },
      { x: -8, z: 15.3 },
      { x: 27.5, z: 18.5 },
      { x: 24, z: -17 }
    ];
    for (const pos of treePositions) {
      const tree = await createTreeMesh();
      applyAestheticMaterials(tree, { outline: false });
      tree.position.set(pos.x, 0, pos.z);
      tree.scale.setScalar(1.4);
      this.scene.add(tree);
    }

    // Sculpted multi-part player character + free-roam controller.
    const player = await createPlayerMesh();
    applyAestheticMaterials(player, { outline: false });
    this.playerController = new PlayerController();
    this.playerController.init(
      this.scene,
      this.camera,
      renderer.domElement,
      this.eventBus,
      this.gameState,
      player
    );
    this.playerController.setMode('map');
    this.playerController.setBounds(PLAYER_BOUNDS);
    this.playerController.setColliders(buildMapColliders());
    this.playerController.setMapInteractables(
      this.libraryBuilding ? [this.libraryBuilding] : []
    );
    this.playerController.setArrivalZones(buildArrivalZones());
    const start = options.playerStart || PLAYER_START;
    this.playerController.setPosition(start.x, 0, start.z, Math.PI);
    this.playerController.resetArrivalZones();
  }

  /**
   * Reset the player to the map start position and re-arm arrival zones.
   * Used by the faint reset when the map is the active scene.
   * @returns {void}
   */
  resetPlayerPosition() {
    if (!this.playerController) return;
    this.playerController.setPosition(
      PLAYER_START.x,
      0,
      PLAYER_START.z,
      Math.PI
    );
    this.playerController.resetArrivalZones();
  }

  /**
   * Update the player controller each frame.
   * @param {number} dt - delta time in seconds
   * @returns {void}
   */
  update(dt) {
    if (this.playerController) {
      this.playerController.update(dt);
    }
  }

  /**
   * Dispose of all geometries, materials, CanvasTextures and remove children
   * from the scene.
   * @returns {void}
   */
  dispose() {
    if (this.playerController) {
      this.playerController.dispose();
      this.playerController = null;
    }
    this.libraryBuilding = null;
    if (this.scene) {
      while (this.scene.children.length > 0) {
        const child = this.scene.children[0];
        this.scene.remove(child);
        disposeObject(child);
      }
    }
  }
}
