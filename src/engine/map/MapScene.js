import * as THREE from 'three';
import { MAP_NODES } from './MapData.js';
import {
  createBuildingMesh,
  createTreeMesh,
  createDeadTreeMesh,
  createLampPostMesh,
  createSignpostMesh,
  createSignBoardMesh,
  createGroundMesh,
  disposeObject,
  OUTLINE_ASSET_PATHS
} from './MapAssets.js';
import { EXTERIOR_PALETTE } from './AestheticPalette.js';
import { applyAestheticMaterials } from './AestheticMaterials.js';
import PlayerController from '../player/PlayerController.js';

const LIBRARY_ASSET_PATH = '/assets/blender/library.glb';
const GENERIC_BUILDING_ASSET_PATH = '/assets/blender/building_generic.glb';

// Cold blue-grey night backdrop and a tighter orthographic frustum so the
// campus set fills the viewport instead of reading as a tiny cluster.
const NIGHT_BACKGROUND_COLOR = 0x1c2328;
const CAMERA_HALF_HEIGHT = 18;

/**
 * MapScene renders the flat orthographic campus map: ground, building models
 * at node coordinates, exterior props (dead tree, lamps, signposts, sign
 * board), scattered trees, and the player character.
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
   * Initialise the map scene: scene, orthographic camera (tilted 15-20 deg
   * from top-down), lights, ground, buildings, exterior props, trees, and
   * player controller. Loads .glb assets asynchronously and applies the toon
   * aesthetic palette.
   * @param {THREE.WebGLRenderer} renderer
   * @returns {Promise<void>}
   */
  async init(renderer) {
    this.renderer = renderer;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(NIGHT_BACKGROUND_COLOR);

    // Orthographic camera, tilted 15-20 degrees from top-down.
    const d = CAMERA_HALF_HEIGHT;
    const aspect = renderer.domElement.clientWidth / renderer.domElement.clientHeight || 1;
    this.camera = new THREE.OrthographicCamera(
      -d * aspect,
      d * aspect,
      d,
      -d,
      0.1,
      100
    );
    this.camera.position.set(0, 16, 6);
    this.camera.lookAt(0, 0, 0);

    // Lights: one directional + low ambient.
    const ambient = new THREE.AmbientLight(0xffffff, 0.35);
    this.scene.add(ambient);

    const directional = new THREE.DirectionalLight(0xffffff, 0.75);
    directional.position.set(10, 20, 10);
    directional.castShadow = false;
    this.scene.add(directional);

    // Ground plane.
    const ground = createGroundMesh();
    this.scene.add(ground);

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
      this.scene.add(building);
    }

    // Gnarled dead tree as the hero prop beside the library.
    const deadTree = await createDeadTreeMesh();
    applyAestheticMaterials(deadTree, { outline: false });
    deadTree.position.set(8.5, 0, 0.5);
    deadTree.rotation.y = 0.7;
    deadTree.scale.setScalar(1.8);
    this.scene.add(deadTree);

    // Large blank sign board in front of the library entrance (+Z facade).
    const signBoard = await createSignBoardMesh();
    applyAestheticMaterials(signBoard, { outline: false });
    signBoard.position.set(0, 0, 9);
    this.scene.add(signBoard);

    // Lamp posts around the library / visible path lines.
    const lampPositions = [
      { x: -7, z: 7 },
      { x: 7, z: 7 },
      { x: -7, z: -7 },
      { x: 7, z: -7 }
    ];
    for (const pos of lampPositions) {
      const lamp = await createLampPostMesh();
      applyAestheticMaterials(lamp, { outline: false });
      lamp.position.set(pos.x, 0, pos.z);
      this.scene.add(lamp);
    }

    // Signposts near the junctions between the library and its neighbours.
    const signpostPositions = [
      { x: -6.5, z: 5.5 },
      { x: 6.5, z: -5.5 }
    ];
    for (const pos of signpostPositions) {
      const signpost = await createSignpostMesh();
      applyAestheticMaterials(signpost, { outline: false });
      signpost.position.set(pos.x, 0, pos.z);
      this.scene.add(signpost);
    }

    // Scatter a few trees (loaded from tree.glb). Toon-shaded only — no outline.
    const treePositions = [
      { x: -14, z: -8 },
      { x: 14, z: -12 },
      { x: -8, z: 14 },
      { x: 20, z: 6 },
      { x: 0, z: -18 }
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
   * Dispose of all geometries, materials, and remove children from the scene.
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
