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
  }

  /**
   * Initialise the map scene: night scene, fixed orthographic 3/4 camera,
   * cold ambient + directional moonlight, baseboard/roads, viaduct, buildings,
   * exterior props, signage text, trees, and player controller. Loads .glb
   * assets asynchronously and applies the toon aesthetic palette.
   * @param {THREE.WebGLRenderer} renderer
   * @returns {Promise<void>}
   */
  async init(renderer) {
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
      }
      this.scene.add(building);
    }

    // Gnarled dead tree as the hero prop beside the library, on the back-left
    // lawn clear of the expanded library footprint, roads and viaduct.
    const deadTree = await createDeadTreeMesh();
    applyAestheticMaterials(deadTree, { outline: false });
    deadTree.position.set(-13, 0, -4.2);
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
    const lampPositions = [
      { x: -9.5, z: 8.5 },
      { x: 9.8, z: 8.5 },
      { x: -9.5, z: -8.5 },
      { x: 18, z: -9.5 }
    ];
    for (const pos of lampPositions) {
      const lamp = await createLampPostMesh();
      applyAestheticMaterials(lamp, { outline: false });
      lamp.position.set(pos.x, 0, pos.z);
      this.scene.add(lamp);
    }

    // Directional signposts near the library-to-neighbour junctions.
    const signpostPositions = [
      { x: -10.5, z: 9.8 },
      { x: 12.5, z: 15.5 }
    ];
    for (const pos of signpostPositions) {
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

    // Player controller.
    this.playerController = new PlayerController();
    this.playerController.init(
      this.scene,
      this.camera,
      renderer.domElement,
      this.eventBus,
      this.gameState
    );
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
    if (this.scene) {
      while (this.scene.children.length > 0) {
        const child = this.scene.children[0];
        this.scene.remove(child);
        disposeObject(child);
      }
    }
  }
}
