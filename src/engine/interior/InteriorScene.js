import * as THREE from 'three';
import RoomData from './RoomData.js';
import {
  createCarpetFloor,
  createCarpetTexture,
  createCeilingBorder,
  createCeilingPlane,
  createCeilingTexture,
  createInteriorPropInstance,
  createNoticePlane,
  createWallBox,
  createWallTexture,
  loadInteriorPropTemplates
} from './InteriorAssets.js';
import { createPlayerMesh } from '../map/MapAssets.js';
import { EXTERIOR_PALETTE } from '../map/AestheticPalette.js';
import {
  applyAestheticMaterials,
  createToonMaterial
} from '../map/AestheticMaterials.js';
import {
  computeMapCameraPosition
} from '../map/CameraRig.js';
import PlayerController from '../player/PlayerController.js';
import InteractAffordanceSystem from '../interact/InteractAffordanceSystem.js';
import { createNpcStandin } from '../episode/NpcStandin.js';

// Fixed interior orthographic 3/4 camera: same elevation band as the exterior
// 32° set camera, with a small -18° yaw so the east-wall exit door reads.
export const INTERIOR_CAMERA_ELEVATION_DEG = 32;
export const INTERIOR_CAMERA_YAW_DEG = -18;
export const INTERIOR_CAMERA_DISTANCE = 48;
export const INTERIOR_CAMERA_NEAR = 0.1;
export const INTERIOR_CAMERA_FAR = 200;
export const INTERIOR_CAMERA_HALF_HEIGHT_FACTOR = 0.72;

const ROOM_WALL_HEIGHT = 4;
const WALL_THICKNESS = 0.4;
const CUTAWAY_WALL_HEIGHT = 1.05;
const CEILING_BORDER_WIDTH = 0.65;
const DOOR_DEPTH = 0.22;

const INTERIOR_BACKGROUND = 0x121812;
const AMBIENT_COLOR = 0x7c8c7c;
const AMBIENT_INTENSITY = 0.26;
const DIRECTIONAL_COLOR = 0x9fb69a;
const DIRECTIONAL_INTENSITY = 0.34;
const FLUORESCENT_COLOR = 0xb9c97a;
const FLUORESCENT_INTENSITY = 14;

// Placement offsets are relative to each room centre (RoomData origin).
const ENTRANCE_TERMINAL = {
  dx: 3.2,
  dz: 2.8,
  halfW: 1.2,
  halfD: 0.5,
  rotation: -Math.PI / 4
};
const ENTRANCE_CATALOGUE = {
  dx: 4.5,
  dz: -2.6,
  halfW: 0.8,
  halfD: 0.3,
  rotation: -Math.PI / 2
};
const STACKS_SHELF_HALF_W = 1.1;
const STACKS_SHELF_HALF_D = 0.225;
const STACKS_SHELVES = [
  // Back-wall wall row (facing +Z into the room, central aisle kept clear).
  { dx: -7.5, dz: -9.575, rotation: 0 },
  { dx: -5.1, dz: -9.575, rotation: 0 },
  { dx: -2.7, dz: -9.575, rotation: 0 },
  { dx: 2.7, dz: -9.575, rotation: 0 },
  { dx: 5.1, dz: -9.575, rotation: 0 },
  { dx: 7.5, dz: -9.575, rotation: 0 },
  // Left free-standing row (fronts +X toward the central aisle).
  { dx: -5.2, dz: 4.8, rotation: Math.PI / 2 },
  { dx: -5.2, dz: 1.6, rotation: Math.PI / 2 },
  { dx: -5.2, dz: -1.6, rotation: Math.PI / 2 },
  { dx: -5.2, dz: -4.8, rotation: Math.PI / 2 },
  // Right free-standing row (fronts -X toward the central aisle).
  { dx: 5.2, dz: 4.8, rotation: -Math.PI / 2 },
  { dx: 5.2, dz: 1.6, rotation: -Math.PI / 2 },
  { dx: 5.2, dz: -1.6, rotation: -Math.PI / 2 },
  { dx: 5.2, dz: -4.8, rotation: -Math.PI / 2 },
  // East-wall wall row (fronts -X into the side corridor).
  { dx: 9.575, dz: 4.8, rotation: -Math.PI / 2 },
  { dx: 9.575, dz: 1.6, rotation: -Math.PI / 2 },
  { dx: 9.575, dz: -1.6, rotation: -Math.PI / 2 },
  { dx: 9.575, dz: -4.8, rotation: -Math.PI / 2 }
];

const ENTRANCE_LIGHT_POSITIONS = [
  { dx: -2.3, dz: -0.5 },
  { dx: 2.4, dz: -0.5 }
];
const STACKS_LIGHT_POSITIONS = [
  { dx: 0, dz: -5 },
  { dx: 0, dz: 0 },
  { dx: 0, dz: 5 }
];

// Episode actor placements relative to the stacks room centre (0, -15).
const STACKS_NPC_POSITIONS = {
  culprit: { dx: -3.2, dz: 3 },
  witness: { dx: 3.2, dz: 1 },
  rival: { dx: -3.2, dz: -3 },
  redHerring: { dx: 3.2, dz: -4 },
  boss: { dx: 0, dz: -8 }
};
const STACKS_NPC_RADIUS = 0.4;
const FINALE_CABINET = {
  dx: -6,
  dz: -7,
  halfW: 0.8,
  halfD: 0.35,
  rotation: 0
};

// Gang-room (registry / periodicals / av_room / quiet_floor) placements are
// relative to each room centre. Each room hosts exactly one shuffle role and
// one encounter marker, both pushed toward the back so doors stay clear.
const GANG_ROOMS = ['registry', 'periodicals', 'av_room', 'quiet_floor'];
const GANG_NPC_OFFSET = { dx: 0, dz: 2 };
const GANG_LIGHT_POSITIONS = [
  { dx: -3.4, dz: 0 },
  { dx: 3.4, dz: 0 },
  { dx: 0, dz: 3 }
];
const ENCOUNTER_MARKER_POSITIONS = {
  stacks: { dx: 4, dz: 5 },
  registry: { dx: 0, dz: -3 },
  periodicals: { dx: 0, dz: -3 },
  av_room: { dx: 0, dz: -3 },
  quiet_floor: { dx: 0, dz: -3 }
};
const ENCOUNTER_MARKER_HALF_W = 0.7;
const ENCOUNTER_MARKER_HALF_D = 0.4;
const ENCOUNTER_KINDS_MARKED = ['bureaucracy', 'buddy', 'strangeHappening', 'sillyGore', 'action'];

// The entrance desk is the 7.4.1 onboarding terminal only; the legacy
// library-card-catalogue terminal puzzle is detached (YAML retained).
export const ENTRANCE_TERMINAL_USER_DATA = Object.freeze({
  isEpisodeTerminal: true,
  episodeTerminalKind: 'tutorial'
});

/**
 * InteriorScene renders the DarkLib library interior as a cutaway
 * institutional set: procedural carpet/wall/ceiling-texture shell, toon
 * sculpted Blender props (terminal desk, card catalogue, bookshelves, doors,
 * ceiling lights), notices and flickering green-yellow point lights in a
 * tight fixed orthographic 3/4 view. RoomData/DOORS layout, PlayerController
 * interactions and player.glb bounds/colliders are preserved.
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
    /** @type {InteractAffordanceSystem|null} */
    this.affordances = null;
    /** @type {THREE.Group|null} */
    this.roomRoot = null;
    /** @type {string|null} */
    this.currentRoomId = null;
    /** @type {Array<{id: string, x: number, z: number, w: number, d: number}>} */
    this.rooms = [];
    /** @type {Array<{from: string, to: string, doorId: string}>} */
    this.doorDefs = [];
    /** @type {Record<string, THREE.Object3D>|null} */
    this.propTemplates = null;
    /** @type {THREE.Object3D[]} */
    this.doorMeshes = [];
    /** @type {THREE.Object3D[]} */
    this.interactables = [];
    /** @type {Array<{light: THREE.PointLight, baseIntensity: number, phase: number, speed: number}>} */
    this.flickerLights = [];
    /** @type {number} */
    this._flickerTime = 0;
    /** @type {number} */
    this._actorToken = 0;

    this._onPortalEntered = this._onPortalEntered.bind(this);
  }

  /**
   * Initialise the interior scene: scene, fixed 3/4 orthographic camera, low
   * ambient + directional light, prop templates, player controller and the
   * entrance room.
   * @param {THREE.WebGLRenderer} renderer
   * @returns {Promise<void>}
   */
  async init(renderer) {
    this.renderer = renderer;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(INTERIOR_BACKGROUND);

    const aspect =
      renderer.domElement.clientWidth / renderer.domElement.clientHeight || 1;
    this.camera = new THREE.OrthographicCamera(
      -1 * aspect,
      1 * aspect,
      1,
      -1,
      INTERIOR_CAMERA_NEAR,
      INTERIOR_CAMERA_FAR
    );
    this.camera.userData.isFixedInteriorCamera = true;

    // Low institutional ambient + soft directional fill; no shadows.
    const ambient = new THREE.AmbientLight(
      AMBIENT_COLOR,
      AMBIENT_INTENSITY
    );
    ambient.castShadow = false;
    this.scene.add(ambient);

    const directional = new THREE.DirectionalLight(
      DIRECTIONAL_COLOR,
      DIRECTIONAL_INTENSITY
    );
    directional.position.set(8, 18, 10);
    directional.castShadow = false;
    this.scene.add(directional);

    const roomData = new RoomData();
    this.rooms = roomData.getRooms();
    this.doorDefs = roomData.getDoors();

    // Holds all room geometry/lights so it can be cleared on room change.
    this.roomRoot = new THREE.Group();
    this.scene.add(this.roomRoot);

    this.propTemplates = await loadInteriorPropTemplates();

    const player = await createPlayerMesh();
    applyAestheticMaterials(player, { outline: false });
    player.traverse((child) => {
      if (child.isMesh) child.castShadow = false;
    });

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

    this.affordances = new InteractAffordanceSystem({
      scene: this.scene,
      camera: this.camera,
      domElement: renderer.domElement
    });

    this.loadRoom('entrance');

    this.eventBus.on('portalEntered', this._onPortalEntered);
    this.currentRoomId = 'entrance';
  }

  /**
   * Position the fixed 3/4 orthographic interior camera for a room: 32°
   * elevation, -18° yaw, tight room half-height.
   * @param {{x: number, z: number, w: number, d: number}} room
   * @returns {void}
   */
  _positionInteriorCamera(room) {
    if (!this.camera) return;

    const halfHeight = Math.max(room.w, room.d) * INTERIOR_CAMERA_HALF_HEIGHT_FACTOR;
    const aspect = this.renderer && this.renderer.domElement
      ? this.renderer.domElement.clientWidth /
          this.renderer.domElement.clientHeight || 1
      : 1;

    this.camera.left = -halfHeight * aspect;
    this.camera.right = halfHeight * aspect;
    this.camera.top = halfHeight;
    this.camera.bottom = -halfHeight;
    this.camera.near = INTERIOR_CAMERA_NEAR;
    this.camera.far = INTERIOR_CAMERA_FAR;
    this.camera.userData.halfHeight = halfHeight;
    this.camera.userData.isFixedInteriorCamera = true;
    this.camera.updateProjectionMatrix();

    const target = { x: room.x, y: 1.1, z: room.z };
    const position = computeMapCameraPosition({
      target,
      elevationDeg: INTERIOR_CAMERA_ELEVATION_DEG,
      yawDeg: INTERIOR_CAMERA_YAW_DEG,
      distance: INTERIOR_CAMERA_DISTANCE
    });
    this.camera.position.set(position.x, position.y, position.z);
    this.camera.lookAt(target.x, target.y, target.z);
    this.camera.updateMatrixWorld(true);
  }

  /**
   * Build the geometry, props, notices, lighting and door portals for a room.
   * @param {{id: string, x: number, z: number, w: number, d: number}} room
   * @returns {void}
   */
  _buildRoom(room) {
    const { x, z, w, d } = room;
    const halfW = w / 2;
    const halfD = d / 2;

    // Procedural CanvasTexture shell materials (toon only, disposed on reload).
    const carpetTexture = createCarpetTexture();
    carpetTexture.repeat.set(Math.max(1, w / 3), Math.max(1, d / 3));
    const ceilingTexture = createCeilingTexture();
    ceilingTexture.repeat.set(Math.max(1, w / 3), Math.max(1, d / 3));

    const floorMaterial = createToonMaterial(EXTERIOR_PALETTE.carpet_brown, {
      paletteKey: 'carpet_brown',
      map: carpetTexture
    });
    const wallMaterial = createToonMaterial(0xffffff, {
      paletteKey: 'wall_offwhite',
      map: createWallTexture()
    });
    const ceilingMaterial = createToonMaterial(0xffffff, {
      paletteKey: 'ceiling_tile',
      map: ceilingTexture
    });
    const accentMaterial = createToonMaterial(
      EXTERIOR_PALETTE.accent_green,
      { paletteKey: 'accent_green' }
    );

    // Brown institutional carpet.
    const floor = createCarpetFloor(w, d, floorMaterial);
    floor.position.set(x, 0.005, z);
    this.roomRoot.add(floor);

    // Cutaway walls: north/east full height (far/right walls), west/south
    // cut low so the fixed 3/4 camera sees into the room.
    const northInnerZ = z - halfD + WALL_THICKNESS / 2;
    const eastInnerX = x + halfW - WALL_THICKNESS / 2;
    this._addWall(
      'Wall_North', w, ROOM_WALL_HEIGHT, WALL_THICKNESS,
      x, z - halfD, wallMaterial, accentMaterial, true
    );
    this._addWall(
      'Wall_South', w, CUTAWAY_WALL_HEIGHT, WALL_THICKNESS,
      x, z + halfD, wallMaterial, accentMaterial, true
    );
    this._addWall(
      'Wall_West', WALL_THICKNESS, CUTAWAY_WALL_HEIGHT, d,
      x - halfW, z, wallMaterial, accentMaterial, true
    );
    this._addWall(
      'Wall_East', WALL_THICKNESS, ROOM_WALL_HEIGHT, d,
      x + halfW, z, wallMaterial, accentMaterial, true
    );

    // Downward-facing ceiling tile plane (culled from above) plus a visible
    // ceiling-tile perimeter border framing the cutaway room.
    const ceiling = createCeilingPlane(w, d, ceilingMaterial);
    ceiling.position.set(x, ROOM_WALL_HEIGHT + 0.005, z);
    this.roomRoot.add(ceiling);

    const ceilingBorder = createCeilingBorder(
      w, d, CEILING_BORDER_WIDTH, ceilingMaterial
    );
    ceilingBorder.position.set(x, ROOM_WALL_HEIGHT - 0.02, z);
    this.roomRoot.add(ceilingBorder);

    // Wall notices/posters (CanvasTexture planes, toon materials).
    this._addNotices(room, northInnerZ, eastInnerX);

    // Room-to-room doors from the RoomData/DOORS layout.
    for (const doorDef of this.doorDefs) {
      if (doorDef.from !== room.id) continue;
      const targetRoom = this.rooms.find((entry) => entry.id === doorDef.to);
      if (!targetRoom) continue;
      this._addDoorToTarget(room, targetRoom, doorDef);
    }

    if (room.id === 'entrance') {
      // Exit door back to the exterior map on the east wall.
      this._addDoorPortal(
        room,
        'door-exit',
        'exit',
        eastInnerX - DOOR_DEPTH / 2,
        z,
        -Math.PI / 2
      );
      this._addTerminal(room);
      this._addCardCatalogue(room);
      this._addLighting(room, ENTRANCE_LIGHT_POSITIONS);
    } else if (room.id === 'stacks') {
      this._addBookshelves(room);
      this._addFinaleCabinet(room);
      this._addLighting(room, STACKS_LIGHT_POSITIONS);
    } else if (GANG_ROOMS.includes(room.id)) {
      this._addLighting(room, GANG_LIGHT_POSITIONS);
    }
  }

  /**
   * Adds a textured wall box plus a dull-green top cap.
   * @param {string} name
   * @param {number} width
   * @param {number} height
   * @param {number} depth
   * @param {number} x
   * @param {number} z
   * @param {THREE.Material} wallMaterial
   * @param {THREE.Material} accentMaterial
   * @param {boolean} cap
   * @returns {void}
   */
  _addWall(name, width, height, depth, x, z, wallMaterial, accentMaterial, cap) {
    const wall = createWallBox(width, height, depth, wallMaterial);
    wall.name = name;
    wall.position.x = x;
    wall.position.z = z;
    this.roomRoot.add(wall);

    if (cap) {
      const capMesh = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.04, 0.06, depth + 0.04),
        accentMaterial
      );
      capMesh.name = `${name}_Cap`;
      capMesh.position.set(x, height + 0.03, z);
      capMesh.castShadow = false;
      capMesh.receiveShadow = false;
      this.roomRoot.add(capMesh);
    }
  }

  /**
   * Adds procedural notices/posters on room walls facing the play area.
   * @param {{id:string,x:number,z:number,w:number,d:number}} room
   * @param {number} northInnerZ
   * @param {number} eastInnerX
   * @returns {void}
   */
  _addNotices(room, northInnerZ, eastInnerX) {
    const northZ = northInnerZ + 0.012;
    const eastX = eastInnerX - 0.012;

    if (room.id === 'entrance') {
      const hours = createNoticePlane({
        name: 'Notice_LibraryHours',
        title: 'DARKLIB',
        lines: [
          'LIBRARY HOURS',
          'MON-FRI 09:00-17:30',
          'SAT 09:00-13:00',
          'RETURN BOOKS IN DROP'
        ],
        width: 1.25,
        height: 1.25
      });
      hours.position.set(room.x - 3.0, 2.25, northZ);
      this.roomRoot.add(hours);

      const catalogue = createNoticePlane({
        name: 'Notice_CardCatalogue',
        title: 'NOTICE',
        lines: [
          'CARD CATALOGUE',
          'PLEASE HANDLE',
          'DRAWERS WITH CARE'
        ],
        width: 1.15,
        height: 1.15
      });
      catalogue.position.set(room.x + 3.0, 2.25, northZ);
      this.roomRoot.add(catalogue);

      const silence = createNoticePlane({
        name: 'Notice_Silence',
        title: 'SILENCE',
        lines: [
          'SILENCE IS',
          'OBSERVED IN ALL',
          'READING ROOMS'
        ],
        width: 1.0,
        height: 1.0
      });
      silence.position.set(eastX, 2.6, room.z + 2.8);
      silence.rotation.y = -Math.PI / 2;
      this.roomRoot.add(silence);

      const catalogueSlip = createNoticePlane({
        name: 'Notice_CatalogueSlip',
        title: 'CATALOGUE SLIP',
        lines: [
          'INSTITUTIONAL BROADCAST, VOL. 3',
          'SPINE CALL NUMBER: 4012',
          'FILE UNDER: PERIODICALS'
        ],
        width: 1.15,
        height: 0.95
      });
      catalogueSlip.position.set(room.x - 1.2, 2.25, northZ);
      this.roomRoot.add(catalogueSlip);
    } else if (room.id === 'stacks') {
      const reference = createNoticePlane({
        name: 'Notice_StacksReference',
        title: 'STACKS',
        lines: ['REFERENCE ONLY', 'DO NOT REFILE'],
        width: 1.2,
        height: 0.8
      });
      reference.position.set(room.x, 3.25, northZ);
      this.roomRoot.add(reference);

      const rules = createNoticePlane({
        name: 'Notice_StacksRules',
        title: 'NOTICE',
        lines: ['KEEP SILENCE', 'NO FOOD OR DRINK'],
        width: 1.0,
        height: 1.0
      });
      rules.position.set(eastX, 3.25, room.z);
      rules.rotation.y = -Math.PI / 2;
      this.roomRoot.add(rules);
    }
  }

  /**
   * Instantiates a fresh toon prop from a preloaded GLB template.
   * @param {string} key
   * @param {string} name
   * @returns {THREE.Group}
   */
  _createProp(key, name) {
    const template = this.propTemplates && this.propTemplates[key];
    if (!template) {
      throw new Error(`InteriorScene: missing prop template "${key}"`);
    }
    const prop = createInteriorPropInstance(template);
    prop.name = name;
    prop.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = false;
        child.receiveShadow = false;
      }
    });
    return prop;
  }

  /**
   * Copies interaction userData onto a prop and all mesh descendants so
   * PlayerController raycasts hit markers regardless of the exact part.
   * @param {THREE.Object3D} object
   * @param {Record<string, any>} userData
   * @returns {void}
   */
  _markDescendants(object, userData) {
    object.traverse((child) => {
      child.userData = { ...(child.userData || {}), ...userData };
    });
  }

  /**
   * Places a bidirectional room-to-room door on the wall facing the target
   * room, offset along the wall by the perpendicular delta so adjacent doors
   * never overlap. Handles north/south and east/west walls.
   * @param {{id:string,x:number,z:number,w:number,d:number}} room
   * @param {{id:string,x:number,z:number,w:number,d:number}} targetRoom
   * @param {{doorId:string, to:string}} doorDef
   * @returns {void}
   */
  _addDoorToTarget(room, targetRoom, doorDef) {
    const dx = targetRoom.x - room.x;
    const dz = targetRoom.z - room.z;
    const halfW = room.w / 2;
    const halfD = room.d / 2;
    const inset = WALL_THICKNESS / 2 + DOOR_DEPTH / 2;

    if (Math.abs(dz) >= Math.abs(dx)) {
      const wx = room.x + Math.max(-halfW + 1.5, Math.min(halfW - 1.5, dx));
      if (dz < 0) {
        this._addDoorPortal(
          room,
          doorDef.doorId,
          doorDef.to,
          wx,
          room.z - halfD + inset,
          0
        );
      } else {
        this._addDoorPortal(
          room,
          doorDef.doorId,
          doorDef.to,
          wx,
          room.z + halfD - inset,
          0
        );
      }
    } else if (dx < 0) {
      const wz = room.z + Math.max(-halfD + 1.5, Math.min(halfD - 1.5, dz));
      this._addDoorPortal(
        room,
        doorDef.doorId,
        doorDef.to,
        room.x - halfW + inset,
        wz,
        -Math.PI / 2
      );
    } else {
      const wz = room.z + Math.max(-halfD + 1.5, Math.min(halfD - 1.5, dz));
      this._addDoorPortal(
        room,
        doorDef.doorId,
        doorDef.to,
        room.x + halfW - inset,
        wz,
        Math.PI / 2
      );
    }
  }

  /**
   * Adds a DoorPortal prop with portal userData.
   * @param {{id:string,x:number,z:number,w:number,d:number}} room
   * @param {string} doorId
   * @param {string} target - room id or 'exit'
   * @param {number} wx
   * @param {number} wz
   * @param {number} rotationY
   * @returns {void}
   */
  _addDoorPortal(room, doorId, target, wx, wz, rotationY) {
    const door = this._createProp('doorPortal', `DoorPortal_${doorId}`);
    door.position.set(wx, 0, wz);
    door.rotation.y = rotationY;
    this._markDescendants(door, { isDoor: true, doorId, target });
    this.roomRoot.add(door);
    this.doorMeshes.push(door);
  }

  /**
   * Adds the interactive TerminalDesk prop to the entrance room. Clicking any
   * part of it emits `episodeTerminalInteracted` for the tutorial onboarding.
   * @param {{id:string,x:number,z:number,w:number,d:number}} room
   * @returns {void}
   */
  _addTerminal(room) {
    const terminal = this._createProp('terminalDesk', 'TerminalDesk');
    const tx = room.x + ENTRANCE_TERMINAL.dx;
    const tz = room.z + ENTRANCE_TERMINAL.dz;
    terminal.position.set(tx, 0, tz);
    terminal.rotation.y = ENTRANCE_TERMINAL.rotation;
    this._markDescendants(terminal, ENTRANCE_TERMINAL_USER_DATA);
    this.roomRoot.add(terminal);
    this.interactables.push(terminal);
  }

  /**
   * Adds the restricted finale cabinet in the stacks far end.
   * @param {{id:string,x:number,z:number,w:number,d:number}} room
   * @returns {void}
   */
  _addFinaleCabinet(room) {
    const cabinet = this._createProp('cardCatalogue', 'FinaleCabinet');
    cabinet.position.set(
      room.x + FINALE_CABINET.dx,
      0,
      room.z + FINALE_CABINET.dz
    );
    cabinet.rotation.y = FINALE_CABINET.rotation;
    this._markDescendants(cabinet, {
      isFinale: true,
      isEpisodeTerminal: true,
      episodeTerminalKind: 'finale'
    });
    this.roomRoot.add(cabinet);
    this.interactables.push(cabinet);
  }

  /**
   * Asynchronously creates and adds the NPC stand-in(s) that belong to the
   * current room (the shuffled gang role for gang rooms, or the boss for the
   * stacks), from the hydrated GameState case NPCs and the runtime zone
   * layout.
   * @param {{id:string,x:number,z:number,w:number,d:number}} room
   * @param {number} token
   * @returns {Promise<void>}
   */
  async _populateNpcs(room, token) {
    if (!this.gameState) return;
    const npcs = this.gameState.getCaseState().npcs || {};
    const zone = this._zoneForRoom(room.id);

    let rolesInRoom = [];
    if (zone && zone.role) {
      rolesInRoom = [zone.role];
    } else if (room.id === 'stacks') {
      rolesInRoom = ['boss'];
    }

    const created = [];
    try {
      for (const role of rolesInRoom) {
        const npc = npcs[role];
        if (!npc || !npc.castId) continue;
        const group = await createNpcStandin({
          castId: npc.castId,
          role,
          eventBus: this.eventBus,
          gameState: this.gameState
        });
        const pos = this._npcPositionFor(room, role);
        const worldX = room.x + pos.dx;
        const worldZ = room.z + pos.dz;
        group.position.set(worldX, 0, worldZ);
        group.rotation.y = Math.atan2(room.x - worldX, room.z - worldZ);
        created.push(group);
      }
    } catch (error) {
      console.warn('InteriorScene: failed to create NPC stand-ins', error);
      for (const group of created) {
        this._disposeObject(group);
      }
      return;
    }

    if (token !== this._actorToken || this.currentRoomId !== room.id) {
      for (const group of created) {
        this._disposeObject(group);
      }
      return;
    }

    for (const group of created) {
      if (!this.roomRoot) continue;
      this.roomRoot.add(group);
      this.interactables.push(group);
    }
    this._syncInteractables();
  }

  /**
   * Returns the zone layout entry whose roomId matches the given room id.
   * @param {string} roomId
   * @returns {Object|null}
   */
  _zoneForRoom(roomId) {
    const layout =
      this.gameState && typeof this.gameState.getZoneLayout === 'function'
        ? this.gameState.getZoneLayout()
        : [];
    return layout.find((zone) => zone.roomId === roomId) || null;
  }

  /**
   * Returns the room-relative offset for an NPC role.
   * @param {{id:string}} room
   * @param {string} role
   * @returns {{dx:number,dz:number}}
   */
  _npcPositionFor(room, role) {
    if (room.id === 'stacks' && STACKS_NPC_POSITIONS[role]) {
      return STACKS_NPC_POSITIONS[role];
    }
    if (GANG_ROOMS.includes(room.id)) {
      return GANG_NPC_OFFSET;
    }
    return { dx: 0, dz: 0 };
  }

  /**
   * Adds a subtle encounter marker prop per room from the zone layout for the
   * non-delegated encounter kinds. The entrance desk and the finale cabinet
   * are handled by their own flows and are skipped.
   * @param {{id:string,x:number,z:number,w:number,d:number}} room
   * @returns {void}
   */
  _addEncounterMarkers(room) {
    if (room.id === 'entrance') return;
    const zone = this._zoneForRoom(room.id);
    if (!zone || !Array.isArray(zone.encounters)) return;
    for (const encounter of zone.encounters) {
      if (!encounter || !ENCOUNTER_KINDS_MARKED.includes(encounter.kind)) {
        continue;
      }
      const pos = ENCOUNTER_MARKER_POSITIONS[room.id] || { dx: 0, dz: -3 };
      const marker = this._createProp(
        'cardCatalogue',
        `EncounterMarker_${encounter.id}`
      );
      marker.position.set(room.x + pos.dx, 0, room.z + pos.dz);
      marker.rotation.y = 0;
      this._markDescendants(marker, {
        isEncounter: true,
        encounterId: encounter.id
      });
      this.roomRoot.add(marker);
      this.interactables.push(marker);
    }
  }

  /**
   * Pushes the current door/interactable sets into the player controller and
   * the affordance system.
   * @returns {void}
   */
  _syncInteractables() {
    if (this.playerController) {
      this.playerController.setInteractables(this.interactables);
    }
    if (this.affordances) {
      this.affordances.setInteractables([
        ...this.doorMeshes,
        ...this.interactables
      ]);
    }
  }

  /**
   * Adds the CardCatalogue prop in the entrance room.
   * @param {{id:string,x:number,z:number,w:number,d:number}} room
   * @returns {void}
   */
  _addCardCatalogue(room) {
    const catalogue = this._createProp('cardCatalogue', 'CardCatalogue');
    catalogue.position.set(
      room.x + ENTRANCE_CATALOGUE.dx,
      0,
      room.z + ENTRANCE_CATALOGUE.dz
    );
    catalogue.rotation.y = ENTRANCE_CATALOGUE.rotation;
    this.roomRoot.add(catalogue);
  }

  /**
   * Adds Bookshelf prop rows/walls in the stacks room with a clear central
   * aisle and door clearance.
   * @param {{id:string,x:number,z:number,w:number,d:number}} room
   * @returns {void}
   */
  _addBookshelves(room) {
    STACKS_SHELVES.forEach((shelf, index) => {
      const bookshelf = this._createProp('bookshelf', `Bookshelf_${index}`);
      bookshelf.position.set(
        room.x + shelf.dx,
        0,
        room.z + shelf.dz
      );
      bookshelf.rotation.y = shelf.rotation;
      this.roomRoot.add(bookshelf);
    });
  }

  /**
   * Adds ceiling light fixtures and paired flickering green-yellow point
   * lights (2 in the entrance, 3 in the stacks). No shadows.
   * @param {{id:string,x:number,z:number,w:number,d:number}} room
   * @param {Array<{dx:number,dz:number}>} positions
   * @returns {void}
   */
  _addLighting(room, positions) {
    const roomPhase = room.id === 'stacks' ? 0.9 : 0;
    positions.forEach((offset, index) => {
      const fixture = this._createProp('ceilingLight', `CeilingLight_${index}`);
      fixture.position.set(
        room.x + offset.dx,
        ROOM_WALL_HEIGHT - 0.14,
        room.z + offset.dz
      );
      this.roomRoot.add(fixture);

      const light = new THREE.PointLight(
        FLUORESCENT_COLOR,
        FLUORESCENT_INTENSITY,
        18,
        2
      );
      light.name = `InteriorPointLight_${index}`;
      light.position.set(
        room.x + offset.dx,
        ROOM_WALL_HEIGHT - 0.65,
        room.z + offset.dz
      );
      light.castShadow = false;
      this.roomRoot.add(light);

      this.flickerLights.push({
        light,
        baseIntensity: FLUORESCENT_INTENSITY,
        phase: roomPhase + index * 2.17,
        speed: 1 + index * 0.13
      });
    });
  }

  /**
   * Load a room: clear and dispose existing room geometry/lights/textures,
   * rebuild the requested room, reframe the fixed camera and reposition the
   * player at the room centre.
   * @param {string} roomId
   * @returns {void}
   */
  loadRoom(roomId) {
    const room = this.rooms.find((r) => r.id === roomId);
    if (!room) return;

    this._actorToken += 1;
    const actorToken = this._actorToken;
    if (this.affordances) {
      this.affordances.setInteractables([]);
    }

    // Clear previous room geometry, lights and procedural textures.
    while (this.roomRoot.children.length > 0) {
      const child = this.roomRoot.children[0];
      this.roomRoot.remove(child);
      this._disposeObject(child);
    }
    this.doorMeshes = [];
    this.interactables = [];
    this.flickerLights = [];

    this._buildRoom(room);
    this._addEncounterMarkers(room);
    this.currentRoomId = roomId;
    this._positionInteriorCamera(room);

    // Re-position the player at the room centre and configure movement.
    if (this.playerController) {
      this.playerController.setMode('interior');
      this.playerController.setCurrentRoom(room);
      this.playerController.setPosition(room.x, 0, room.z, 0);
      this.playerController.setDoors(this.doorMeshes);
      this.playerController.setInteractables(this.interactables);
      this.playerController.setColliders(this._getRoomColliders(room));
    }
    if (this.affordances) {
      this.affordances.setInteractables([
        ...this.doorMeshes,
        ...this.interactables
      ]);
    }

    if (room.id === 'stacks' || GANG_ROOMS.includes(room.id)) {
      this._populateNpcs(room, actorToken);
    }

    this.gameState.setCurrentNodeId(roomId);
  }

  /**
   * Creates an axis-aligned box collider from a rotated rect footprint.
   * @param {number} cx
   * @param {number} cz
   * @param {number} halfW
   * @param {number} halfD
   * @param {number} [rotation=0]
   * @returns {{type:'box',minX:number,maxX:number,minZ:number,maxZ:number}}
   */
  _boxCollider(cx, cz, halfW, halfD, rotation = 0) {
    const cos = Math.abs(Math.cos(rotation));
    const sin = Math.abs(Math.sin(rotation));
    const halfX = cos * halfW + sin * halfD;
    const halfZ = sin * halfW + cos * halfD;
    return {
      type: 'box',
      minX: cx - halfX,
      maxX: cx + halfX,
      minZ: cz - halfZ,
      maxZ: cz + halfZ
    };
  }

  /**
   * Interior blockers: terminal desk + card catalogue in the entrance, and
   * bookshelf rows/walls in the stacks. Room walls remain enforced by
   * PlayerController room bounds; door approaches and central aisle stay
   * clear.
   * @param {{id:string,x:number,z:number,w:number,d:number}} room
   * @returns {Array<object>}
   */
  _getRoomColliders(room) {
    const colliders = [];
    if (room.id === 'entrance') {
      const terminalX = room.x + ENTRANCE_TERMINAL.dx;
      const terminalZ = room.z + ENTRANCE_TERMINAL.dz;
      colliders.push(this._boxCollider(
        terminalX,
        terminalZ,
        ENTRANCE_TERMINAL.halfW,
        ENTRANCE_TERMINAL.halfD,
        ENTRANCE_TERMINAL.rotation
      ));
      colliders.push(this._boxCollider(
        room.x + ENTRANCE_CATALOGUE.dx,
        room.z + ENTRANCE_CATALOGUE.dz,
        ENTRANCE_CATALOGUE.halfW,
        ENTRANCE_CATALOGUE.halfD,
        ENTRANCE_CATALOGUE.rotation
      ));
    } else if (room.id === 'stacks') {
      for (const shelf of STACKS_SHELVES) {
        colliders.push(this._boxCollider(
          room.x + shelf.dx,
          room.z + shelf.dz,
          STACKS_SHELF_HALF_W,
          STACKS_SHELF_HALF_D,
          shelf.rotation
        ));
      }
      colliders.push(this._boxCollider(
        room.x + FINALE_CABINET.dx,
        room.z + FINALE_CABINET.dz,
        FINALE_CABINET.halfW,
        FINALE_CABINET.halfD,
        FINALE_CABINET.rotation
      ));
      const boss = STACKS_NPC_POSITIONS.boss;
      colliders.push({
        type: 'circle',
        x: room.x + boss.dx,
        z: room.z + boss.dz,
        r: STACKS_NPC_RADIUS
      });
      const stacksMarker = ENCOUNTER_MARKER_POSITIONS.stacks;
      colliders.push(this._boxCollider(
        room.x + stacksMarker.dx,
        room.z + stacksMarker.dz,
        ENCOUNTER_MARKER_HALF_W,
        ENCOUNTER_MARKER_HALF_D,
        0
      ));
    } else if (GANG_ROOMS.includes(room.id)) {
      const zone = this._zoneForRoom(room.id);
      if (zone && zone.role) {
        colliders.push({
          type: 'circle',
          x: room.x + GANG_NPC_OFFSET.dx,
          z: room.z + GANG_NPC_OFFSET.dz,
          r: STACKS_NPC_RADIUS
        });
      }
      const marker = ENCOUNTER_MARKER_POSITIONS[room.id] || { dx: 0, dz: -3 };
      colliders.push(this._boxCollider(
        room.x + marker.dx,
        room.z + marker.dz,
        ENCOUNTER_MARKER_HALF_W,
        ENCOUNTER_MARKER_HALF_D,
        0
      ));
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
   * Update the player controller and subtle fluorescent flicker each frame.
   * @param {number} dt - delta time in seconds
   * @returns {void}
   */
  update(dt) {
    if (this.playerController) {
      this.playerController.update(dt);
    }
    if (this.affordances) {
      const active = Boolean(
        this.playerController && this.playerController.active
      );
      this.affordances.setEnabled(active);
      if (active && this.playerController) {
        this.affordances.update(dt, this.playerController.getPosition());
      }
    }

    this._flickerTime += dt;
    for (const entry of this.flickerLights) {
      const t = this._flickerTime * entry.speed + entry.phase;
      const hum =
        Math.sin(t * 2.7) * 0.05 +
        Math.sin(t * 11.3) * 0.035 +
        Math.sin(t * 23.1) * 0.015;
      const stutter = Math.sin(t * 1.9 + entry.phase) > 0.965 ? -0.22 : 0;
      entry.light.intensity = Math.max(
        0,
        entry.baseIntensity * (0.88 + hum + stutter)
      );
    }
  }

  /**
   * Recursively dispose geometries, materials and CanvasTextures of an object.
   * @param {THREE.Object3D} object
   * @returns {void}
   */
  _disposeObject(object) {
    const geometries = new Set();
    const materials = new Set();
    const textures = new Set();

    object.traverse((child) => {
      if (!child.isMesh && !child.isSprite) return;
      if (child.geometry) geometries.add(child.geometry);
      const childMaterials = Array.isArray(child.material)
        ? child.material
        : [child.material];
      for (const material of childMaterials) {
        if (!material) continue;
        materials.add(material);
        for (const key of ['map', 'emissiveMap', 'alphaMap', 'normalMap']) {
          const texture = material[key];
          if (texture && texture.isTexture) textures.add(texture);
        }
      }
    });

    textures.forEach((texture) => texture.dispose());
    materials.forEach((material) => material.dispose());
    geometries.forEach((geometry) => geometry.dispose());
  }

  /**
   * Dispose of all geometries, materials, CanvasTextures and lights, and clear
   * the scene.
   * @returns {void}
   */
  dispose() {
    this._actorToken += 1;
    this.eventBus.off('portalEntered', this._onPortalEntered);
    if (this.affordances) {
      this.affordances.dispose();
      this.affordances = null;
    }
    if (this.playerController) {
      this.playerController.dispose();
      this.playerController = null;
    }
    if (this.scene) {
      while (this.scene.children.length > 0) {
        const child = this.scene.children[0];
        this.scene.remove(child);
        this._disposeObject(child);
      }
    }
    this.roomRoot = null;
    this.doorMeshes = [];
    this.interactables = [];
    this.flickerLights = [];
  }
}
