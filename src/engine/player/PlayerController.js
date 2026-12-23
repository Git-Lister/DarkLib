import * as THREE from 'three';
import {
  clampToBounds,
  resolveMovement,
  directionFromKeys,
  pointInBox
} from './Movement.js';
import { resolveInteractable } from '../interact/InteractAffordance.js';

const DEFAULT_SPEED = 4.0;
const STOP_DISTANCE = 0.15;
const PLAYER_RADIUS = 0.35;
const WALK_FREQUENCY = 10;
const ARM_SWING = 0.55;

const MOVEMENT_KEY_IDS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'w',
  'a',
  's',
  'd',
  'arrowup',
  'arrowdown',
  'arrowleft',
  'arrowright'
]);

/**
 * PlayerController drives the multi-part player.glb protagonist in free-roam
 * map and interior modes: click/tap-to-move, WASD/arrows, touch-drag movement,
 * circle collision with wall sliding, facing, procedural walk animation and
 * walk-to-entrance node arrival. Interior doors/terminal raycasts still emit
 * `portalEntered` / `interacted`.
 */
export default class PlayerController {
  constructor() {
    /** @type {THREE.Group|THREE.Object3D|null} */
    this.player = null;
    /** @type {THREE.Group|THREE.Object3D|null} - alias for player */
    this.mesh = null;
    /** @type {THREE.Object3D|null} */
    this.body = null;
    /** @type {THREE.Object3D|null} */
    this.head = null;
    /** @type {THREE.Object3D|null} */
    this.armL = null;
    /** @type {THREE.Object3D|null} */
    this.armR = null;
    /** @type {THREE.Object3D|null} */
    this.legL = null;
    /** @type {THREE.Object3D|null} */
    this.legR = null;
    /** @type {THREE.Scene|null} */
    this.scene = null;
    /** @type {THREE.Camera|null} */
    this.camera = null;
    /** @type {HTMLElement|null} */
    this.domElement = null;
    /** @type {THREE.Raycaster} */
    this.raycaster = new THREE.Raycaster();
    /** @type {THREE.Vector2} */
    this.mouse = new THREE.Vector2();
    /** @type {import('../events/EventBus.js').default|null} */
    this.eventBus = null;
    /** @type {import('../state/GameState.js').default|null} */
    this.gameState = null;
    /** @type {string|null} */
    this.currentNodeId = null;
    /** @type {'map'|'interior'} */
    this.mode = 'map';
    /** @type {boolean} */
    this.active = true;
    /** @type {number} */
    this.speed = DEFAULT_SPEED;
    /** @type {number} */
    this.radius = PLAYER_RADIUS;
    /** @type {number} */
    this.stopDistance = STOP_DISTANCE;
    /** @type {{x:number,z:number}|null} */
    this.moveTarget = null;
    /** @type {boolean} */
    this.isMoving = false;
    /** @type {Array<object>} */
    this.colliders = [];
    /** @type {{minX:number,maxX:number,minZ:number,maxZ:number,margin?:number}|null} */
    this.bounds = null;
    /** @type {Array<object>} */
    this.arrivalZones = [];
    /** @type {Set<string>} */
    this.keys = new Set();
    /** @type {{dx:number,dz:number}} */
    this.touchVector = { dx: 0, dz: 0 };
    /** @type {number|null} */
    this.touchId = null;
    /** @type {{x:number,y:number,time:number}|null} */
    this.touchStart = null;
    /** @type {boolean} */
    this.touchMoved = false;
    /** @type {number} */
    this._suppressClickUntil = 0;
    /** @type {{id:string,x:number,z:number,w:number,d:number}|null} */
    this.currentRoom = null;
    /** @type {THREE.Mesh[]} */
    this.doors = [];
    /** @type {THREE.Mesh[]} */
    this.interactables = [];
    /** @type {THREE.Object3D[]} */
    this.mapInteractables = [];
    /** @type {number} */
    this.baseY = 0;
    /** @type {number} */
    this.walkPhase = 0;

    this._onClick = this._onClick.bind(this);
    this._onTouchStart = this._onTouchStart.bind(this);
    this._onTouchMove = this._onTouchMove.bind(this);
    this._onTouchEnd = this._onTouchEnd.bind(this);
    this._onTouchCancel = this._onTouchCancel.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onBlur = this._onBlur.bind(this);
  }

  /**
   * Attach pointers/keyboard listeners and bind the player object.
   * @param {THREE.Scene} scene
   * @param {THREE.Camera} camera
   * @param {HTMLElement} domElement
   * @param {import('../events/EventBus.js').default} eventBus
   * @param {import('../state/GameState.js').default} gameState
   * @param {THREE.Object3D|null} [playerObject]
   * @returns {void}
   */
  init(scene, camera, domElement, eventBus, gameState, playerObject = null) {
    this.scene = scene;
    this.camera = camera;
    this.domElement = domElement;
    this.eventBus = eventBus;
    this.gameState = gameState;

    if (domElement && domElement.style) {
      domElement.style.touchAction = 'none';
    }

    this.setPlayerObject(playerObject || new THREE.Group());

    this.currentNodeId = 'library';
    this.player.position.set(0, 0, 10.5);
    this.player.rotation.y = Math.PI;
    this.baseY = 0;
    this.walkPhase = 0;

    if (domElement) {
      domElement.addEventListener('click', this._onClick);
      domElement.addEventListener('touchstart', this._onTouchStart, {
        passive: false
      });
      domElement.addEventListener('touchmove', this._onTouchMove, {
        passive: false
      });
      domElement.addEventListener('touchend', this._onTouchEnd, {
        passive: false
      });
      domElement.addEventListener('touchcancel', this._onTouchCancel, {
        passive: false
      });
    }
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  /**
   * Swaps in the loaded player.glb group and caches named rig part refs.
   * @param {THREE.Object3D} object
   * @returns {void}
   */
  setPlayerObject(object) {
    if (!object) return;
    if (this.player && this.player !== object && this.scene) {
      this.scene.remove(this.player);
    }
    this.player = object;
    this.mesh = object;
    if (this.scene && this.player.parent !== this.scene) {
      this.scene.add(this.player);
    }
    this.body = this.player.getObjectByName('Player_Body') || null;
    this.head = this.player.getObjectByName('Player_Head') || null;
    this.armL = this.player.getObjectByName('Player_ArmL') || null;
    this.armR = this.player.getObjectByName('Player_ArmR') || null;
    this.legL = this.player.getObjectByName('Player_LegL') || null;
    this.legR = this.player.getObjectByName('Player_LegR') || null;
  }

  /**
   * Enables/disables input and updating for the active scene.
   * @param {boolean} active
   * @returns {void}
   */
  setActive(active) {
    this.active = Boolean(active);
    if (!this.active) {
      this.keys.clear();
      this.touchVector = { dx: 0, dz: 0 };
      this.touchId = null;
      this.touchStart = null;
      this.touchMoved = false;
      this.moveTarget = null;
      this.isMoving = false;
    }
  }

  /**
   * Set current mode: 'map' (free-roam campus) or 'interior' (room bounds).
   * @param {'map'|'interior'} mode
   * @returns {void}
   */
  setMode(mode) {
    this.mode = mode;
    this.moveTarget = null;
    this.isMoving = false;
    this.walkPhase = 0;
  }

  /**
   * Set the baseboard bounds (or null to clear).
   * @param {{minX:number,maxX:number,minZ:number,maxZ:number,margin?:number}|null} bounds
   * @returns {void}
   */
  setBounds(bounds) {
    this.bounds = bounds;
  }

  /**
   * Set circle/box colliders used during movement resolution.
   * @param {Array<object>} colliders
   * @returns {void}
   */
  setColliders(colliders) {
    this.colliders = Array.isArray(colliders) ? colliders : [];
  }

  /**
   * Set map node arrival trigger/reset boxes. Does not emit for the current
   * position (start/teleport inside a zone is treated as already triggered).
   * @param {Array<object>} zones
   * @returns {void}
   */
  setArrivalZones(zones) {
    this.arrivalZones = (zones || []).map((zone) => ({
      ...zone,
      inside: false,
      armed: false
    }));
    this._syncArrivalZones();
  }

  /**
   * Re-arm map arrival triggers from the controller's current position.
   * Safe to call after loadMap/interior exit: zones outside the reset box are
   * armed, and a spawn inside a trigger zone is treated as already inside so
   * it cannot immediately re-fire until the player leaves and re-enters.
   * @returns {void}
   */
  resetArrivalZones() {
    for (const zone of this.arrivalZones) {
      zone.inside = false;
      zone.armed = true;
    }
    this._syncArrivalZones();
  }

  /**
   * Set the current room and derive interior movement bounds from it.
   * @param {{id:string,x:number,z:number,w:number,d:number}|null} room
   * @returns {void}
   */
  setCurrentRoom(room) {
    this.currentRoom = room;
    if (room) {
      this.setBounds({
        minX: room.x - room.w / 2,
        maxX: room.x + room.w / 2,
        minZ: room.z - room.d / 2,
        maxZ: room.z + room.d / 2,
        margin: this.radius
      });
    } else {
      this.setBounds(null);
    }
  }

  /**
   * Register door meshes so clicks on them trigger portal transitions.
   * @param {THREE.Mesh[]} doors
   * @returns {void}
   */
  setDoors(doors) {
    this.doors = doors || [];
  }

  /**
   * Register interactive meshes so clicks on them trigger interactions.
   * @param {THREE.Mesh[]} interactables
   * @returns {void}
   */
  setInteractables(interactables) {
    this.interactables = interactables || [];
  }

  /**
   * Register map-mode entrance objects (e.g. the library building) so
   * clicking them emits node arrival and can re-enter interiors.
   * @param {THREE.Object3D[]} mapInteractables
   * @returns {void}
   */
  setMapInteractables(mapInteractables) {
    this.mapInteractables = mapInteractables || [];
  }

  /**
   * Teleport the player (clears movement target and syncs arrival zones).
   * @param {number} x
   * @param {number} y
   * @param {number} z
   * @param {number|null} [facing=null]
   * @returns {void}
   */
  setPosition(x, y, z, facing = null) {
    if (!this.player) return;
    this.player.position.set(x, y, z);
    this.baseY = y;
    if (facing !== null && facing !== undefined) {
      this.player.rotation.y = facing;
    }
    this.moveTarget = null;
    this.isMoving = false;
    this.walkPhase = 0;
    this._applyWalkPose(false);
    this._syncArrivalZones();
  }

  /**
   * Logical player position (ground base Y, excluding visual walk bob).
   * @returns {THREE.Vector3}
   */
  getPosition() {
    if (!this.player) return new THREE.Vector3();
    return new THREE.Vector3(
      this.player.position.x,
      this.baseY,
      this.player.position.z
    );
  }

  _keyId(event) {
    if (event.code) return event.code;
    return typeof event.key === 'string' ? event.key.toLowerCase() : '';
  }

  _onKeyDown(event) {
    if (!this.active) return;
    const id = this._keyId(event);
    if (!MOVEMENT_KEY_IDS.has(id)) return;
    if (event.preventDefault) event.preventDefault();
    this.keys.add(id);
    this.moveTarget = null;
    this.isMoving = false;
  }

  _onKeyUp(event) {
    const id = this._keyId(event);
    if (!MOVEMENT_KEY_IDS.has(id)) return;
    this.keys.delete(id);
  }

  _onBlur() {
    this.keys.clear();
    this.touchVector = { dx: 0, dz: 0 };
    this.touchId = null;
    this.touchStart = null;
    this.touchMoved = false;
  }

  /**
   * Mouse click: raycast doors/terminal in interior, otherwise move to the
   * ground-plane intersection point.
   * @param {MouseEvent} event
   * @returns {void}
   */
  _onClick(event) {
    if (!this.active) return;
    if (performance.now() < this._suppressClickUntil) return;
    this._pointerFromEvent(event.clientX, event.clientY);
    this._handlePointer();
  }

  _findTouch(list, id) {
    if (!list) return null;
    for (let i = 0; i < list.length; i++) {
      if (list[i].identifier === id) return list[i];
    }
    return null;
  }

  _onTouchStart(event) {
    if (!this.active) return;
    if (event.preventDefault) event.preventDefault();
    this._suppressClickUntil = performance.now() + 500;
    if (this.touchId !== null) return;
    const touch = (event.changedTouches && event.changedTouches[0]) ||
      (event.touches && event.touches[0]);
    if (!touch) return;
    this.touchId = touch.identifier ?? 0;
    this.touchStart = {
      x: touch.clientX,
      y: touch.clientY,
      time: performance.now()
    };
    this.touchMoved = false;
    this.touchVector = { dx: 0, dz: 0 };
  }

  _onTouchMove(event) {
    if (!this.active) return;
    if (event.preventDefault) event.preventDefault();
    if (this.touchId === null || !this.touchStart) return;
    const touch =
      this._findTouch(event.changedTouches, this.touchId) ||
      this._findTouch(event.touches, this.touchId);
    if (!touch) return;

    const deltaX = touch.clientX - this.touchStart.x;
    const deltaY = touch.clientY - this.touchStart.y;
    const screenDist = Math.hypot(deltaX, deltaY);
    if (screenDist > 8) this.touchMoved = true;

    const radius = 45;
    const nx = deltaX / radius;
    const nz = deltaY / radius;
    const length = Math.hypot(nx, nz);
    if (length > 0.15) {
      const strength = Math.min(1, length);
      this.touchVector = {
        dx: (nx / length) * strength,
        dz: (nz / length) * strength
      };
      this.moveTarget = null;
      this.isMoving = false;
    } else {
      this.touchVector = { dx: 0, dz: 0 };
    }
  }

  _onTouchEnd(event) {
    if (event.preventDefault) event.preventDefault();
    if (this.touchId === null) return;
    const touch = this._findTouch(event.changedTouches, this.touchId);
    if (!touch) return;

    const wasMoved = this.touchMoved;
    const start = this.touchStart;
    this.touchId = null;
    this.touchStart = null;
    this.touchMoved = false;
    this.touchVector = { dx: 0, dz: 0 };

    if (!wasMoved && start && this.active) {
      this._suppressClickUntil = performance.now() + 500;
      this._pointerFromEvent(start.x, start.y);
      this._handlePointer();
    }
  }

  _onTouchCancel(event) {
    if (event.preventDefault) event.preventDefault();
    this.touchId = null;
    this.touchStart = null;
    this.touchMoved = false;
    this.touchVector = { dx: 0, dz: 0 };
  }

  /**
   * Convert screen coordinates to normalized device coordinates.
   * @param {number} clientX
   * @param {number} clientY
   * @returns {void}
   */
  _pointerFromEvent(clientX, clientY) {
    const rect = this.domElement.getBoundingClientRect();
    this.mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  /**
   * Raycast from the camera through the pointer position. If a door/terminal
   * is hit in interior mode, emit `portalEntered`/`interacted`. Otherwise
   * move to the ground intersection point (clamped to active bounds).
   * @returns {void}
   */
  _handlePointer() {
    this.raycaster.setFromCamera(this.mouse, this.camera);

    if (this.mode === 'map' && this.mapInteractables.length > 0) {
      const hits = this.raycaster.intersectObjects(this.mapInteractables, true);
      for (const hit of hits) {
        const resolved = resolveInteractable(hit.object);
        if (!resolved) continue;
        const userData = resolved.userData || {};
        if (userData.isMapEntrance) {
          this._emitArrival(userData.mapNodeId || 'library');
          return;
        }
        break;
      }
    }

    if (this.mode === 'interior') {
      const targets = [...this.doors, ...this.interactables];
      if (targets.length > 0) {
        const hits = this.raycaster.intersectObjects(targets, true);
        for (const hit of hits) {
          const resolved = resolveInteractable(hit.object);
          if (!resolved) continue;
          const userData = resolved.userData || {};
          if (userData.isNpc && this.eventBus) {
            this.eventBus.emit('npcInteracted', {
              npcRole: userData.npcRole
            });
            return;
          }
          if (userData.isEncounter && this.eventBus) {
            this.eventBus.emit('encounterInteracted', {
              encounterId: userData.encounterId
            });
            return;
          }
          if (userData.isEpisodeTerminal && this.eventBus) {
            this.eventBus.emit('episodeTerminalInteracted', {
              kind: userData.episodeTerminalKind || 'tutorial'
            });
            return;
          }
          if (userData.isDoor && this.eventBus) {
            this.eventBus.emit('portalEntered', {
              doorId: userData.doorId,
              target: userData.target
            });
            return;
          }
          if (userData.isTerminal && this.eventBus) {
            this.eventBus.emit('interacted', { puzzleId: userData.puzzleId });
            return;
          }
          if (userData.isInteractable && this.eventBus) {
            this.eventBus.emit('interacted', { puzzleId: userData.puzzleId });
            return;
          }
          break;
        }
      }
    }

    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const target = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(groundPlane, target)) return;

    const clamped = clampToBounds(target.x, target.z, this.bounds);
    this.moveTarget = { x: clamped.x, z: clamped.z };
    this.isMoving = true;
  }

  _syncArrivalZones() {
    if (!this.player) return;
    const x = this.player.position.x;
    const z = this.player.position.z;
    for (const zone of this.arrivalZones) {
      const resetBox = zone.resetBox || zone;
      const inside = pointInBox(x, z, zone);
      const inReset = pointInBox(x, z, resetBox);
      zone.inside = inside;
      zone.armed = inside ? false : !inReset;
    }
  }

  _updateArrivalZones() {
    if (!this.player || this.arrivalZones.length === 0) return;
    const x = this.player.position.x;
    const z = this.player.position.z;

    for (const zone of this.arrivalZones) {
      const resetBox = zone.resetBox || zone;
      const inside = pointInBox(x, z, zone);
      const inReset = pointInBox(x, z, resetBox);

      if (inside) {
        if (!zone.inside && zone.armed) {
          this._emitArrival(zone.nodeId);
        }
        zone.inside = true;
        zone.armed = false;
      } else {
        zone.inside = false;
        if (!inReset) zone.armed = true;
      }
    }
  }

  _emitArrival(nodeId) {
    if (!nodeId) return;
    this.currentNodeId = nodeId;
    if (this.gameState) {
      this.gameState.setCurrentNodeId(nodeId);
    } else if (this.eventBus) {
      this.eventBus.emit('nodeArrived', { nodeId });
    }
  }

  _turnToward(targetRotation, dt) {
    const current = this.player.rotation.y;
    let delta = targetRotation - current;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    const alpha = Math.min(1, dt * 12);
    this.player.rotation.y = current + delta * alpha;
  }

  _applyWalkPose(moving) {
    if (!this.player) return;
    const bob = moving ? Math.abs(Math.sin(this.walkPhase)) * 0.03 : 0;
    this.player.position.y = this.baseY + bob;

    if (!moving) {
      for (const part of [this.armL, this.armR, this.legL, this.legR]) {
        if (part) part.rotation.x = 0;
      }
      return;
    }

    const swing = Math.sin(this.walkPhase) * ARM_SWING;
    if (this.armL) this.armL.rotation.x = swing;
    if (this.armR) this.armR.rotation.x = -swing;
    if (this.legL) this.legL.rotation.x = -swing * 0.85;
    if (this.legR) this.legR.rotation.x = swing * 0.85;
  }

  _updateMovement(dt) {
    const position = this.player.position;
    let input = directionFromKeys(this.keys);

    if (input.dx === 0 && input.dz === 0) {
      const touchLen = Math.hypot(this.touchVector.dx, this.touchVector.dz);
      if (touchLen > 0.001) {
        input = { dx: this.touchVector.dx, dz: this.touchVector.dz };
      }
    }

    let desiredDx = 0;
    let desiredDz = 0;

    if (input.dx !== 0 || input.dz !== 0) {
      this.moveTarget = null;
      desiredDx = input.dx * this.speed * dt;
      desiredDz = input.dz * this.speed * dt;
    } else if (this.moveTarget) {
      const toX = this.moveTarget.x - position.x;
      const toZ = this.moveTarget.z - position.z;
      const dist = Math.hypot(toX, toZ);
      if (dist <= this.stopDistance) {
        this.moveTarget = null;
        this.isMoving = false;
      } else {
        const step = Math.min(this.speed * dt, dist);
        desiredDx = (toX / dist) * step;
        desiredDz = (toZ / dist) * step;
      }
    }

    let moved = false;
    if (desiredDx !== 0 || desiredDz !== 0) {
      const result = resolveMovement(
        { x: position.x, z: position.z },
        desiredDx,
        desiredDz,
        this.colliders,
        this.bounds,
        this.radius
      );
      const actualDx = result.x - position.x;
      const actualDz = result.z - position.z;
      const actualDist = Math.hypot(actualDx, actualDz);
      const desiredDist = Math.hypot(desiredDx, desiredDz);

      position.x = result.x;
      position.z = result.z;

      if (actualDist > 1e-4) {
        moved = true;
        const targetRotation = Math.atan2(actualDx, actualDz);
        this._turnToward(targetRotation, dt);
        const speedRatio = Math.min(1.25, Math.max(0.35, (actualDist / dt) / this.speed));
        this.walkPhase += dt * WALK_FREQUENCY * speedRatio;
        this.isMoving = true;
      } else if (result.hit && this.moveTarget && actualDist < desiredDist * 0.1) {
        this.moveTarget = null;
        this.isMoving = false;
      }
    }

    if (!moved) this.isMoving = Boolean(this.moveTarget);
    this._applyWalkPose(moved);
  }

  /**
   * Advance movement, walk animation and map arrival checks.
   * @param {number} dt - delta time in seconds
   * @returns {void}
   */
  update(dt) {
    if (!this.player || !this.active || dt <= 0) return;
    this._updateMovement(dt);
    if (this.mode === 'map') {
      this._updateArrivalZones();
    }
  }

  /**
   * Remove listeners, detach/dispose the player object, and clear refs.
   * @returns {void}
   */
  dispose() {
    if (this.domElement) {
      this.domElement.removeEventListener('click', this._onClick);
      this.domElement.removeEventListener('touchstart', this._onTouchStart);
      this.domElement.removeEventListener('touchmove', this._onTouchMove);
      this.domElement.removeEventListener('touchend', this._onTouchEnd);
      this.domElement.removeEventListener('touchcancel', this._onTouchCancel);
    }
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);

    if (this.player && this.scene) {
      this.scene.remove(this.player);
    }
    if (this.player) {
      this.player.traverse((child) => {
        if (child.isMesh) {
          if (child.geometry) child.geometry.dispose();
          if (child.material) {
            if (Array.isArray(child.material)) {
              child.material.forEach((material) => material.dispose());
            } else {
              child.material.dispose();
            }
          }
        }
      });
    }
    this.player = null;
    this.mesh = null;
    this.body = null;
    this.head = null;
    this.armL = null;
    this.armR = null;
    this.legL = null;
    this.legR = null;
    this.doors = [];
    this.interactables = [];
    this.mapInteractables = [];
    this.arrivalZones = [];
    this.colliders = [];
    this.bounds = null;
    this.moveTarget = null;
    this.keys.clear();
  }
}
