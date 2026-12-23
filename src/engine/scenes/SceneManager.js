import * as THREE from 'three';
import MapScene from '../map/MapScene.js';
import InteriorScene from '../interior/InteriorScene.js';
import FadeOverlay from '../ui/FadeOverlay.js';

/**
 * SceneManager owns the Three.js renderer and the render loop. It can switch
 * between the MapScene (campus exterior) and the InteriorScene (library
 * interior), with fade transitions between them.
 */
export default class SceneManager {
  constructor(eventBus, gameState) {
    /** @type {THREE.WebGLRenderer|null} */
    this.renderer = null;
    /** @type {THREE.OrthographicCamera|null} */
    this.camera = null;
    /** @type {THREE.Scene|null} */
    this.scene = null;
    /** @type {HTMLCanvasElement|null} */
    this.canvas = null;
    /** @type {number|null} */
    this.animationFrameId = null;
    /** @type {THREE.Scene|null} */
    this.activeScene = null;
    /** @type {THREE.Camera|null} */
    this.activeCamera = null;
    /** @type {MapScene|null} */
    this.mapScene = null;
    /** @type {InteriorScene|null} */
    this.interiorScene = null;
    /** @type {FadeOverlay|null} */
    this.fadeOverlay = null;
    /** @type {THREE.Clock|null} */
    this.clock = null;
    /** @type {import('../events/EventBus.js').default} */
    this.eventBus = eventBus;
    /** @type {import('../state/GameState.js').default} */
    this.gameState = gameState;
    /** @type {boolean} */
    this.isTransitioning = false;
    /** @type {boolean} */
    this.isFainting = false;
    /** @type {'map'|'interior'|null} */
    this.currentView = null;
    /** @type {Promise<void>|null} */
    this._faintPromise = null;

    this._onNodeArrived = this._onNodeArrived.bind(this);
    this._onFainted = this._onFainted.bind(this);
    this.eventBus.on('fainted', this._onFainted);
  }

  /**
   * Instantiate a Three.js WebGLRenderer attached to the given canvas and set
   * up an OrthographicCamera for a blank scene. Creates the shared FadeOverlay
   * used for scene transitions.
   * @param {string} canvasId
   * @returns {void}
   */
  init(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) {
      throw new Error(`SceneManager.init: canvas '${canvasId}' not found`);
    }

    this.canvas.style.width = '100vw';
    this.canvas.style.height = '100vh';

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera();
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: false });
    this.renderer.setClearColor(0x1a1a1a, 1);

    this.fadeOverlay = new FadeOverlay();

    this.clock = new THREE.Clock();

    this.resize();
    window.addEventListener('resize', this.onResize.bind(this));

    // Arriving at the library node on the map transitions into the interior.
    this.eventBus.on('nodeArrived', this._onNodeArrived);
  }

  /**
   * Recompute the orthographic camera frustum based on canvas size.
   * @returns {void}
   */
  updateCamera() {
    if (!this.camera || !this.canvas) return;
    const d = 30;
    const aspect = this.canvas.clientWidth / this.canvas.clientHeight;
    this.camera.left = -d * aspect;
    this.camera.right = d * aspect;
    this.camera.top = d;
    this.camera.bottom = -d;
    this.camera.near = 0.1;
    this.camera.far = 1000;
    this.camera.updateProjectionMatrix();
  }

  /**
   * Handle window resize by updating renderer size and camera frustum.
   * @returns {void}
   */
  onResize() {
    if (!this.renderer || !this.canvas) return;
    this.resize();
    this.updateCamera();
    if (this.activeCamera && this.activeCamera.isOrthographicCamera) {
      const d = this.activeCamera.userData.halfHeight ?? 30;
      const aspect = this.canvas.clientWidth / this.canvas.clientHeight;
      this.activeCamera.left = -d * aspect;
      this.activeCamera.right = d * aspect;
      this.activeCamera.top = d;
      this.activeCamera.bottom = -d;
      this.activeCamera.updateProjectionMatrix();
    }
  }

  /**
   * Set the renderer size to match the window dimensions.
   * @returns {void}
   */
  resize() {
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  /**
   * Switch the active scene and camera used by the render loop.
   * @param {THREE.Scene} scene
   * @param {THREE.Camera} camera
   * @returns {void}
   */
  setScene(scene, camera) {
    if (this.mapScene && this.mapScene.playerController) {
      this.mapScene.playerController.setActive(false);
    }
    if (this.interiorScene && this.interiorScene.playerController) {
      this.interiorScene.playerController.setActive(false);
    }

    this.activeScene = scene;
    this.activeCamera = camera;

    if (
      this.mapScene &&
      scene === this.mapScene.scene &&
      this.mapScene.playerController
    ) {
      this.mapScene.playerController.setActive(true);
    }
    if (
      this.interiorScene &&
      scene === this.interiorScene.scene &&
      this.interiorScene.playerController
    ) {
      this.interiorScene.playerController.setActive(true);
    }
  }

  /**
   * Handle the nodeArrived event. Arriving at the library triggers the fade
   * transition into the library interior.
   * @param {any} payload
   * @returns {void}
   */
  _onNodeArrived(payload) {
    if (this.isTransitioning) return;
    if (payload && payload.nodeId === 'library') {
      this._enterLibrary();
    }
  }

  /**
   * Fade out, swap to the interior scene, then fade in.
   * @returns {void}
   */
  _enterLibrary() {
    this.isTransitioning = true;
    this.fadeOverlay
      .fadeOut(500)
      .then(() => this.loadInterior())
      .then(() => this.fadeOverlay.fadeIn(500))
      .then(() => {
        this.isTransitioning = false;
      });
  }

  /**
   * Load the campus map: create a MapScene, initialise it with the renderer,
   * and switch the render loop over to it. Waits for MapScene.init() to
   * resolve so all .glb assets are loaded before rendering.
   * @returns {Promise<void>}
   */
  async loadMap(options = {}) {
    if (!this.renderer) {
      throw new Error('SceneManager.loadMap: renderer not initialised');
    }
    this.mapScene = new MapScene(this.eventBus, this.gameState);
    await this.mapScene.init(this.renderer, options);
    if (this.mapScene.playerController) {
      this.mapScene.playerController.resetArrivalZones();
    }
    this.isTransitioning = false;
    this.currentView = 'map';
    this.setScene(this.mapScene.scene, this.mapScene.camera);
  }

  /**
   * Switch the active scene to the library interior.
   * @param {{ roomId?: string|null, player?: {x:number,z:number}|null }} [options]
   * @returns {Promise<void>}
   */
  async loadInterior(options = {}) {
    if (!this.renderer) {
      throw new Error('SceneManager.loadInterior: renderer not initialised');
    }
    this.interiorScene = new InteriorScene(this.eventBus, this.gameState);
    await this.interiorScene.init(this.renderer);

    const roomId = options.roomId || 'entrance';
    if (roomId !== 'entrance' && typeof this.interiorScene.loadRoom === 'function') {
      this.interiorScene.loadRoom(roomId);
    }

    if (
      options.player &&
      this.interiorScene.playerController &&
      typeof this.interiorScene.playerController.setPosition === 'function'
    ) {
      this.interiorScene.playerController.setPosition(
        options.player.x,
        0,
        options.player.z,
        0
      );
    }

    this.currentView = 'interior';
    this.setScene(this.interiorScene.scene, this.interiorScene.camera);
  }

  /**
   * Returns a plain scene-meta object describing the current scene and player
   * position, for use by the save system.
   * @returns {{ scene: 'map'|'interior', roomId: string|null, currentNodeId: string|null, player: {x:number, z:number} }}
   */
  getSceneMeta() {
    const isInterior = this._isInteriorActive();
    let player = { x: 0, z: 10.5 };
    let roomId = null;

    const controller =
      (isInterior
        ? this.interiorScene && this.interiorScene.playerController
        : this.mapScene && this.mapScene.playerController) || null;
    if (controller && typeof controller.getPosition === 'function') {
      const position = controller.getPosition();
      if (position) {
        player = { x: position.x, z: position.z };
      }
    }

    if (isInterior && this.interiorScene) {
      roomId = this.interiorScene.currentRoomId || null;
    }

    return {
      scene: isInterior ? 'interior' : 'map',
      roomId,
      currentNodeId:
        this.gameState && typeof this.gameState.getCurrentNodeId === 'function'
          ? this.gameState.getCurrentNodeId()
          : null,
      player,
    };
  }

  _isInteriorActive() {
    if (this.currentView === 'interior') return true;
    if (this.currentView === 'map') return false;
    if (this.interiorScene && this.activeScene === this.interiorScene.scene) {
      return true;
    }
    if (this.mapScene && this.activeScene === this.mapScene.scene) {
      return false;
    }
    return Boolean(this.interiorScene && !this.mapScene);
  }

  _restoreComposure() {
    if (!this.gameState) return;
    const max =
      typeof this.gameState.getComposureMax === 'function'
        ? this.gameState.getComposureMax()
        : 3;
    if (typeof this.gameState.setLives === 'function') {
      this.gameState.setLives(max);
    }
  }

  /**
   * Handle the fainted event: fade out, reload the current room (or reset
   * the map player), restore Composure to composureMax, then fade in.
   * Clues, hypotheses, stage, inventory and case state are preserved.
   * @returns {Promise<void>}
   */
  _onFainted() {
    if (this.isFainting) {
      return this._faintPromise || Promise.resolve();
    }
    this.isFainting = true;
    const fade = this.fadeOverlay;
    const fadeOut =
      fade && typeof fade.fadeOut === 'function'
        ? Promise.resolve(fade.fadeOut(300))
        : Promise.resolve();
    const fadeIn =
      fade && typeof fade.fadeIn === 'function'
        ? () => Promise.resolve(fade.fadeIn(300))
        : () => Promise.resolve();

    const promise = fadeOut
      .then(() => {
        if (this._isInteriorActive()) {
          const interior = this.interiorScene;
          const roomId =
            (interior && interior.currentRoomId) ||
            (this.gameState && typeof this.gameState.getCurrentNodeId === 'function'
              ? this.gameState.getCurrentNodeId()
              : null) ||
            'entrance';
          if (interior && typeof interior.loadRoom === 'function') {
            interior.loadRoom(roomId);
          }
          this._restoreComposure();
        } else {
          if (
            this.mapScene &&
            typeof this.mapScene.resetPlayerPosition === 'function'
          ) {
            this.mapScene.resetPlayerPosition();
          } else if (
            this.mapScene &&
            this.mapScene.playerController &&
            typeof this.mapScene.playerController.setPosition === 'function'
          ) {
            this.mapScene.playerController.setPosition(0, 0, 10.5, Math.PI);
            if (
              typeof this.mapScene.playerController.resetArrivalZones ===
              'function'
            ) {
              this.mapScene.playerController.resetArrivalZones();
            }
          }
          this._restoreComposure();
        }
      })
      .then(() => fadeIn())
      .then(() => {
        this.isFainting = false;
      })
      .catch((error) => {
        this.isFainting = false;
        console.error('SceneManager faint reset failed', error);
      });

    this._faintPromise = promise;
    return promise;
  }

  /**
   * Start the requestAnimationFrame render loop. Uses THREE.Clock for dt and
   * passes it to the active scene.
   * @returns {void}
   */
  startRenderLoop() {
    const animate = () => {
      const dt = this.clock ? this.clock.getDelta() : 0;

      if (this.mapScene) {
        this.mapScene.update(dt);
      }
      if (this.interiorScene) {
        this.interiorScene.update(dt);
      }

      const scene = this.activeScene || this.scene;
      const camera = this.activeCamera || this.camera;
      if (this.renderer && scene && camera) {
        this.renderer.render(scene, camera);
      }
      this.animationFrameId = requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }

  /**
   * Stop the render loop.
   * @returns {void}
   */
  stopRenderLoop() {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }
}
