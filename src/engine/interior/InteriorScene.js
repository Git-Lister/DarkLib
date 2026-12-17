import * as THREE from 'three';
import RoomData from './RoomData.js';
import { createFloor, createWall, createBookshelf } from './InteriorAssets.js';
import { createPlayerMesh } from '../map/MapAssets.js';
import { applyAestheticMaterials } from '../map/AestheticMaterials.js';
import PlayerController from '../player/PlayerController.js';

/**
 * InteriorScene renders the Dalton Library interior: rooms, walls, floors,
 * bookshelves and door portals, in a tight orthographic 3/4 view.
 */
export default class InteriorScene {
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
    /** @type {THREE.Group|null} */
    this.roomRoot = null;
    /** @type {string|null} */
    this.currentRoomId = null;
    /** @type {Array<{id: string, x: number, z: number, w: number, d: number}>} */
    this.rooms = [];
    /** @type {THREE.Mesh[]} */
    this.doorMeshes = [];
    /** @type {THREE.Mesh[]} */
    this.interactables = [];
    this._onPortalEntered = this._onPortalEntered.bind(this);
  }

  /**
   * Initialise the interior scene: scene, tighter orthographic camera, dimmer
   * greener lighting, the entrance room, and the player controller.
   * @param {THREE.WebGLRenderer} renderer
   * @returns {Promise<void>}
   */
  async init(renderer) {
    this.renderer = renderer;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1f2a24);

    // Tighter orthographic camera than the map.
    const d = 14;
    const aspect = renderer.domElement.clientWidth / renderer.domElement.clientHeight || 1;
    this.camera = new THREE.OrthographicCamera(-d * aspect, d * aspect, d, -d, 0.1, 100);
    this.camera.position.set(0, 14, 6);
    this.camera.lookAt(0, 0, 0);

    // Lighting: dimmer and greener than the exterior.
    const ambient = new THREE.AmbientLight(0xffffff, 0.3);
    this.scene.add(ambient);
    const directional = new THREE.DirectionalLight(0x8fae8f, 0.5);
    directional.position.set(10, 20, 10);
    this.scene.add(directional);

    const roomData = new RoomData();
    this.rooms = roomData.getRooms();

    // Holds all room geometry so it can be cleared and rebuilt on room change.
    this.roomRoot = new THREE.Group();
    this.scene.add(this.roomRoot);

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
    this.playerController.setMode('interior');

    this.loadRoom('entrance');

    this.eventBus.on('portalEntered', this._onPortalEntered);
    this.currentRoomId = 'entrance';
  }

  /**
   * Build the geometry for a single room into this.roomRoot.
   * @param {{id: string, x: number, z: number, w: number, d: number}} room
   * @returns {void}
   */
  _buildRoom(room) {
    const wallHeight = 4;
    const wallThickness = 0.4;
    const floorColor = 0x8d6e63;
    const wallColor = 0xe0e0e0;

    // Floor.
    const floor = createFloor(room.w, room.d, floorColor);
    floor.position.set(room.x, 0, room.z);
    this.roomRoot.add(floor);

    // Four walls around the room footprint.
    const { x, z, w, d } = room;
    const walls = [
      createWall(w, wallHeight, wallThickness, wallColor), // north
      createWall(w, wallHeight, wallThickness, wallColor), // south
      createWall(wallThickness, wallHeight, d, wallColor), // west
      createWall(wallThickness, wallHeight, d, wallColor), // east
    ];
    walls[0].position.set(x, wallHeight / 2, z - d / 2); // north
    walls[1].position.set(x, wallHeight / 2, z + d / 2); // south
    walls[2].position.set(x - w / 2, wallHeight / 2, z); // west
    walls[3].position.set(x + w / 2, wallHeight / 2, z); // east
    walls.forEach((wall) => this.roomRoot.add(wall));

    // Bookshelves along the north and south walls.
    const shelves = [createBookshelf(4, 3, 1), createBookshelf(4, 3, 1), createBookshelf(4, 3, 1)];
    shelves[0].position.set(x - 3, 0, z - d / 2 - 0.51);
    shelves[1].position.set(x + 3, 0, z - d / 2 - 0.51);
    shelves[2].position.set(x - 3, 0, z + d / 2 + 0.51);
    shelves.forEach((shelf) => this.roomRoot.add(shelf));

    // Door portals.
    this._addDoor(room, 'door-entrance-stacks', 'stacks', x, z - d / 2 - 0.21, 0, Math.PI);
    this._addDoor(room, 'door-stacks-entrance', 'entrance', x, z + d / 2 + 0.21, 0, 0);
    // Exit door back to the map, on the east wall of the entrance.
    if (room.id === 'entrance') {
      this._addDoor(room, 'door-exit', 'exit', x + w / 2 + 0.21, z, Math.PI / 2, 0);
    }

    // Interactive terminal desk in the entrance room: clicking it opens the
    // library card catalogue puzzle.
    if (room.id === 'entrance') {
      this._addTerminal(room);
    }
  }

  /**
   * Add a visually distinct interactive terminal desk to the entrance room.
   * Clicking it opens the library card catalogue puzzle.
   * @param {{id: string, x: number, z: number, w: number, d: number}} room
   * @returns {void}
   */
  _addTerminal(room) {
    const { x, z } = room;
    const terminal = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 1.1, 1.0),
      new THREE.MeshLambertMaterial({ color: 0x546e7a, flatShading: true })
    );
    terminal.position.set(x + 3.5, 0.55, z + 3.5);
    terminal.userData = { isTerminal: true, puzzleId: 'library-card-catalogue' };
    this.roomRoot.add(terminal);
    this.interactables.push(terminal);
  }

  /**
   * Add a door mesh to the room with portal userData.
   * @param {{id: string, x: number, z: number, w: number, d: number}} room
   * @param {string} doorId
   * @param {string} target - room id or 'exit'
   * @param {number} wx
   * @param {number} wz
   * @param {number} rx
   * @param {number} ry
   * @returns {void}
   */
  _addDoor(room, doorId, target, wx, wz, rx, ry) {
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 2.4, 0.4),
      new THREE.MeshLambertMaterial({ color: 0x5d4037, flatShading: true })
    );
    door.position.set(wx, 1.2, wz);
    door.rotation.set(rx, ry, 0);
    door.userData = { isDoor: true, doorId, target };
    this.roomRoot.add(door);
    this.doorMeshes.push(door);
  }

  /**
   * Load a room: clear existing room geometry, rebuild the requested room and
   * re-position the player at the room centre.
   * @param {string} roomId
   * @returns {void}
   */
  loadRoom(roomId) {
    const room = this.rooms.find((r) => r.id === roomId);
    if (!room) return;

    // Clear previous room geometry.
    while (this.roomRoot.children.length > 0) {
      const child = this.roomRoot.children[0];
      this.roomRoot.remove(child);
      this._disposeObject(child);
    }
    this.doorMeshes = [];
    this.interactables = [];

    this._buildRoom(room);
    this.currentRoomId = roomId;

    // Re-position the player at the room centre and configure movement.
    if (this.playerController) {
      this.playerController.setMode('interior');
      this.playerController.setCurrentRoom(room);
      this.playerController.setPosition(room.x, 0, room.z, 0);
      this.playerController.setDoors(this.doorMeshes);
      this.playerController.setInteractables(this.interactables);
      this.playerController.setColliders(this._getRoomColliders(room));
    }

    this.gameState.setCurrentNodeId(roomId);
  }

  /**
   * Simple interior blockers (terminal desk in the entrance room); room walls
   * are enforced via PlayerController bounds derived from the room dimensions.
   * @param {{id:string,x:number,z:number,w:number,d:number}} room
   * @returns {Array<object>}
   */
  _getRoomColliders(room) {
    const colliders = [];
    if (room.id === 'entrance') {
      const terminalX = room.x + 3.5;
      const terminalZ = room.z + 3.5;
      colliders.push({
        type: 'box',
        minX: terminalX - 0.8,
        maxX: terminalX + 0.8,
        minZ: terminalZ - 0.5,
        maxZ: terminalZ + 0.5
      });
    }
    return colliders;
  }

  /**
   * Handle a portalEntered event: switch rooms for room targets; 'exit' is
   * handled by the application layer (main.js).
   * @param {any} payload
   * @returns {void}
   */
  _onPortalEntered(payload) {
    if (!payload) return;
    if (payload.target === 'exit') return;
    const target = payload.target || payload.to;
    if (typeof target === 'string' && target !== this.currentRoomId) {
      this.loadRoom(target);
    }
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
   * Recursively dispose of geometries and materials of a mesh or group.
   * @param {THREE.Object3D} object
   * @returns {void}
   */
  _disposeObject(object) {
    object.traverse((child) => {
      if (child.isMesh) {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose());
          } else {
            child.material.dispose();
          }
        }
      }
    });
  }

  /**
   * Dispose of all geometries, materials, and remove children from the scene.
   * @returns {void}
   */
  dispose() {
    this.eventBus.off('portalEntered', this._onPortalEntered);
    if (this.playerController) {
      this.playerController.dispose();
      this.playerController = null;
    }
    if (this.roomRoot) {
      while (this.roomRoot.children.length > 0) {
        const child = this.roomRoot.children[0];
        this.roomRoot.remove(child);
        this._disposeObject(child);
      }
    }
    this.doorMeshes = [];
    this.interactables = [];
  }
}
