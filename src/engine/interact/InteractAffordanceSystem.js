/**
 * Runtime interactable affordance system: hover raycasting, subtle emissive
 * highlight, near-proximity bobbing marker and pointer cursor management.
 */
import * as THREE from 'three';
import {
  computeAffordanceState,
  resolveInteractable,
  FAR_DISTANCE,
} from './InteractAffordance.js';

const AMBER_HIGHLIGHT = 0x3a2f10;
const MARKER_COLOR = 0xd8e37a;
const MARKER_SIZE = 0.09;

export default class InteractAffordanceSystem {
  /**
   * @param {{
   *   scene?: THREE.Scene|null,
   *   camera?: THREE.Camera|null,
   *   domElement?: HTMLElement|null
   * }} [options]
   */
  constructor({ scene = null, camera = null, domElement = null } = {}) {
    /** @type {THREE.Scene|null} */
    this.scene = scene;
    /** @type {THREE.Camera|null} */
    this.camera = camera;
    /** @type {HTMLElement|null} */
    this.domElement = domElement;
    /** @type {THREE.Object3D[]} */
    this.interactables = [];
    /** @type {Set<THREE.Object3D>} */
    this._interactableSet = new Set();
    /** @type {THREE.Object3D|null} */
    this.hovered = null;
    /** @type {boolean} */
    this.enabled = true;
    /** @type {boolean} */
    this.pointerActive = false;
    /** @type {THREE.Vector2} */
    this.pointer = new THREE.Vector2();
    /** @type {THREE.Raycaster} */
    this.raycaster = new THREE.Raycaster();
    /** @type {number} */
    this.elapsed = 0;

    /** @type {Map<any, { emissive: THREE.Color, emissiveIntensity: number }>} */
    this._highlightOriginals = new Map();
    /** @type {THREE.Object3D|null} */
    this._highlightRoot = null;
    /** @type {number} */
    this._highlightIntensity = 0;
    /** @type {THREE.Color} */
    this._amber = new THREE.Color(AMBER_HIGHLIGHT);
    /** @type {THREE.Color} */
    this._tempColor = new THREE.Color();
    /** @type {THREE.Vector3} */
    this._tempVec = new THREE.Vector3();
    /** @type {THREE.Vector3} */
    this._tempVec2 = new THREE.Vector3();
    /** @type {THREE.Box3} */
    this._tempBox = new THREE.Box3();
    /** @type {{x:number,y:number,z:number}|null} */
    this._markerAnchor = null;
    /** @type {THREE.Object3D|null} */
    this._markerTarget = null;
    /** @type {number} */
    this._markerPhase = 0;

    this.marker = this._createMarker();

    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerLeave = this._onPointerLeave.bind(this);

    if (this.domElement && typeof this.domElement.addEventListener === 'function') {
      this.domElement.addEventListener('pointermove', this._onPointerMove);
      this.domElement.addEventListener('pointerleave', this._onPointerLeave);
      this.domElement.addEventListener('touchmove', this._onPointerMove, {
        passive: true,
      });
    }
  }

  _createMarker() {
    const geometry = new THREE.OctahedronGeometry(MARKER_SIZE, 0);
    const material = new THREE.MeshBasicMaterial({
      color: MARKER_COLOR,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    const marker = new THREE.Mesh(geometry, material);
    marker.name = 'InteractAffordanceMarker';
    marker.userData.isAffordanceMarker = true;
    marker.raycast = () => {};
    marker.visible = false;
    if (this.scene) {
      this.scene.add(marker);
    }
    return marker;
  }

  _onPointerMove(event) {
    if (!this.enabled || !this.domElement || !this.camera) return;
    const point =
      event.touches && event.touches[0] ? event.touches[0] : event;
    if (!point) return;
    const rect =
      typeof this.domElement.getBoundingClientRect === 'function'
        ? this.domElement.getBoundingClientRect()
        : { left: 0, top: 0, width: 1, height: 1 };
    if (!rect.width || !rect.height) return;
    const clientX = point.clientX ?? 0;
    const clientY = point.clientY ?? 0;
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.pointerActive = true;
  }

  _onPointerLeave() {
    this.pointerActive = false;
    this.hovered = null;
    if (this.domElement && this.domElement.style) {
      this.domElement.style.cursor = '';
    }
  }

  /**
   * Replaces the set of interactable roots.
   * @param {THREE.Object3D[]} interactables
   * @returns {void}
   */
  setInteractables(interactables) {
    this._applyHighlight(null, 0);
    this.interactables = Array.isArray(interactables)
      ? interactables.filter(Boolean)
      : [];
    this._interactableSet = new Set(this.interactables);
    this.hovered = null;
    this._markerTarget = null;
    this._markerAnchor = null;
    if (this.marker) this.marker.visible = false;
  }

  /**
   * Enables or disables hover/affordance updates and clears active visuals
   * when disabled.
   * @param {boolean} enabled
   * @returns {void}
   */
  setEnabled(enabled) {
    const next = Boolean(enabled);
    if (this.enabled === next) return;
    this.enabled = next;
    if (!this.enabled) {
      this.hovered = null;
      this.pointerActive = false;
      this._applyHighlight(null, 0);
      if (this.marker) this.marker.visible = false;
      if (this.domElement && this.domElement.style) {
        this.domElement.style.cursor = '';
      }
    }
  }

  _rootForObject(object) {
    const flagged = resolveInteractable(object);
    if (!flagged) return null;
    let current = object;
    while (current) {
      if (this._interactableSet.has(current)) return current;
      current = current.parent || null;
    }
    return null;
  }

  _updateHover() {
    if (
      !this.pointerActive ||
      !this.camera ||
      this.interactables.length === 0
    ) {
      this.hovered = null;
      return;
    }
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, true);
    for (const hit of hits) {
      const object = hit.object;
      if (
        !object ||
        (object.userData &&
          (object.userData.isOutline || object.userData.isAffordanceMarker))
      ) {
        continue;
      }
      const root = this._rootForObject(object);
      if (root) {
        this.hovered = root;
        return;
      }
    }
    this.hovered = null;
  }

  _distanceTo(root, playerPosition) {
    if (!root || !playerPosition) return Infinity;
    root.getWorldPosition(this._tempVec);
    const dx = this._tempVec.x - playerPosition.x;
    const dz = this._tempVec.z - playerPosition.z;
    return Math.hypot(dx, dz);
  }

  _nearestWithinRange(playerPosition) {
    if (!playerPosition) return { root: null, distance: Infinity };
    let nearest = null;
    let best = Infinity;
    for (const root of this.interactables) {
      const distance = this._distanceTo(root, playerPosition);
      if (distance < best) {
        best = distance;
        nearest = root;
      }
    }
    if (nearest && best < FAR_DISTANCE) {
      return { root: nearest, distance: best };
    }
    return { root: null, distance: Infinity };
  }

  _applyHighlight(root, intensity) {
    if (this._highlightRoot === root && this._highlightIntensity === intensity) {
      return;
    }
    this._clearHighlight();
    if (!root || intensity <= 0) return;

    this._highlightRoot = root;
    this._highlightIntensity = intensity;
    const factor = intensity / 0.18;

    root.traverse((child) => {
      if (!child.isMesh) return;
      if (child.userData && child.userData.isOutline) return;
      if (child.userData && child.userData.isAffordanceMarker) return;
      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];
      for (const material of materials) {
        if (!material || !material.emissive) continue;
        if (this._highlightOriginals.has(material)) continue;
        this._highlightOriginals.set(material, {
          emissive: material.emissive.clone(),
          emissiveIntensity: material.emissiveIntensity ?? 1,
        });
        this._tempColor.copy(this._amber).multiplyScalar(factor);
        material.emissive.add(this._tempColor);
      }
    });
  }

  _clearHighlight() {
    for (const [material, original] of this._highlightOriginals) {
      if (!material.emissive) continue;
      material.emissive.copy(original.emissive);
      material.emissiveIntensity = original.emissiveIntensity;
    }
    this._highlightOriginals.clear();
    this._highlightRoot = null;
    this._highlightIntensity = 0;
  }

  _updateMarkerAnchor(target) {
    if (!target) {
      this._markerAnchor = null;
      this._markerTarget = null;
      return;
    }
    if (this._markerTarget === target && this._markerAnchor) return;
    this._markerTarget = target;
    this._tempBox.setFromObject(target);
    if (this._tempBox.isEmpty()) {
      target.getWorldPosition(this._tempVec);
      this._markerAnchor = {
        x: this._tempVec.x,
        y: this._tempVec.y + 0.8,
        z: this._tempVec.z,
      };
    } else {
      this._tempBox.getCenter(this._tempVec2);
      this._markerAnchor = {
        x: this._tempVec2.x,
        y: this._tempBox.max.y + 0.22,
        z: this._tempVec2.z,
      };
    }
    const seed = typeof target.id === 'number' ? target.id : 0;
    this._markerPhase = (seed % 11) * 0.57;
  }

  /**
   * Updates hover state, highlight, marker and cursor for the current frame.
   * @param {number} dt
   * @param {{x:number,z:number}|THREE.Vector3|null} playerPosition
   * @returns {void}
   */
  update(dt = 0, playerPosition = null) {
    if (!this.enabled) return;
    this.elapsed += Math.max(0, dt || 0);

    this._updateHover();
    const nearest = this._nearestWithinRange(playerPosition);

    let target = null;
    let distance = Infinity;
    let hovered = false;
    if (this.hovered) {
      target = this.hovered;
      distance = this._distanceTo(target, playerPosition);
      hovered = true;
    } else if (nearest.root) {
      target = nearest.root;
      distance = nearest.distance;
    }

    const state = computeAffordanceState({ distance, hovered });
    this._applyHighlight(target, state.highlightIntensity);

    if (this.domElement && this.domElement.style) {
      this.domElement.style.cursor = state.cursor;
    }

    if (this.marker) {
      if (target && state.markerVisible && state.markerOpacity > 0) {
        this._updateMarkerAnchor(target);
        const anchor = this._markerAnchor;
        if (anchor) {
          const bob =
            Math.sin(this.elapsed * 2 + this._markerPhase) * 0.05;
          this.marker.position.set(anchor.x, anchor.y + bob, anchor.z);
          this.marker.rotation.y = this.elapsed * 0.8;
          this.marker.material.opacity = state.markerOpacity;
          this.marker.visible = true;
        } else {
          this.marker.visible = false;
        }
      } else {
        this._markerTarget = null;
        this._markerAnchor = null;
        this.marker.visible = false;
      }
    }
  }

  /**
   * Removes listeners, restores materials, hides marker and disposes marker
   * geometry/material.
   * @returns {void}
   */
  dispose() {
    this.setEnabled(false);
    this._clearHighlight();
    if (this.domElement && typeof this.domElement.removeEventListener === 'function') {
      this.domElement.removeEventListener('pointermove', this._onPointerMove);
      this.domElement.removeEventListener('pointerleave', this._onPointerLeave);
      this.domElement.removeEventListener('touchmove', this._onPointerMove);
    }
    if (this.marker) {
      if (this.marker.parent) this.marker.parent.remove(this.marker);
      if (this.marker.geometry) this.marker.geometry.dispose();
      if (this.marker.material) this.marker.material.dispose();
      this.marker = null;
    }
    this.interactables = [];
    this._interactableSet.clear();
    this.hovered = null;
    this._markerTarget = null;
    this._markerAnchor = null;
    if (this.domElement && this.domElement.style) {
      this.domElement.style.cursor = '';
    }
    this.scene = null;
    this.camera = null;
    this.domElement = null;
  }
}
