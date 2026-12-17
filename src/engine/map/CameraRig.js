import * as THREE from 'three';

/**
 * Tranche 6D.4 camera contract. The map camera is a fixed orthographic 3/4
 * composition view — no orbit/free-camera controls and no runtime rotation.
 *
 * Elevation is the angle of the camera above the ground plane as seen from
 * the target (32°, within the 30–35° 3/4 range), which corresponds to looking
 * down 32° from horizontal / 58° from straight-down. Yaw is held at 0° so the
 * library front (+Z), sign board, Oxford Road and viaduct read straight-on.
 */
export const MAP_CAMERA_HALF_HEIGHT = 22;
export const MAP_CAMERA_ELEVATION_DEG = 32;
export const MAP_CAMERA_YAW_DEG = 0;
export const MAP_CAMERA_DISTANCE = 60;
export const MAP_CAMERA_NEAR = 0.1;
export const MAP_CAMERA_FAR = 400;
export const MAP_CAMERA_TARGET = Object.freeze({ x: 0, y: 1.5, z: 2 });

/**
 * Computes a fixed map camera position around a target. Pure helper so the
 * camera rig constants can be unit-tested without WebGL.
 * @param {{
 *   target?: {x: number, y: number, z: number},
 *   elevationDeg?: number,
 *   yawDeg?: number,
 *   distance?: number
 * }} [options]
 * @returns {{x: number, y: number, z: number}}
 */
export function computeMapCameraPosition({
  target = MAP_CAMERA_TARGET,
  elevationDeg = MAP_CAMERA_ELEVATION_DEG,
  yawDeg = MAP_CAMERA_YAW_DEG,
  distance = MAP_CAMERA_DISTANCE
} = {}) {
  const elevation = (elevationDeg * Math.PI) / 180;
  const yaw = (yawDeg * Math.PI) / 180;
  const horizontal = distance * Math.cos(elevation);

  return {
    x: target.x + horizontal * Math.sin(yaw),
    y: target.y + distance * Math.sin(elevation),
    z: target.z + horizontal * Math.cos(yaw)
  };
}

/**
 * Creates the fixed map orthographic camera.
 * @param {number} [aspect=1] - viewport aspect ratio
 * @returns {THREE.OrthographicCamera}
 */
export function createMapCamera(aspect = 1) {
  const d = MAP_CAMERA_HALF_HEIGHT;
  const camera = new THREE.OrthographicCamera(
    -d * aspect,
    d * aspect,
    d,
    -d,
    MAP_CAMERA_NEAR,
    MAP_CAMERA_FAR
  );

  const position = computeMapCameraPosition();
  camera.position.set(position.x, position.y, position.z);
  camera.lookAt(
    MAP_CAMERA_TARGET.x,
    MAP_CAMERA_TARGET.y,
    MAP_CAMERA_TARGET.z
  );
  camera.userData.halfHeight = MAP_CAMERA_HALF_HEIGHT;
  camera.userData.isFixedMapCamera = true;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return camera;
}

/**
 * Recomputes an orthographic camera frustum for a new viewport aspect while
 * keeping its half-height.
 * @param {THREE.OrthographicCamera} camera
 * @param {number} aspect
 * @param {number} [halfHeight=camera.userData.halfHeight||MAP_CAMERA_HALF_HEIGHT]
 * @returns {void}
 */
export function resizeMapCameraFrustum(
  camera,
  aspect,
  halfHeight = camera.userData.halfHeight || MAP_CAMERA_HALF_HEIGHT
) {
  const d = halfHeight;
  camera.left = -d * aspect;
  camera.right = d * aspect;
  camera.top = d;
  camera.bottom = -d;
  camera.updateProjectionMatrix();
}
