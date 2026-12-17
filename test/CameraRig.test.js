import { describe, it, expect } from 'vitest';
import {
  MAP_CAMERA_HALF_HEIGHT,
  MAP_CAMERA_ELEVATION_DEG,
  MAP_CAMERA_YAW_DEG,
  MAP_CAMERA_TARGET,
  MAP_CAMERA_NEAR,
  MAP_CAMERA_FAR,
  computeMapCameraPosition,
  createMapCamera
} from '../src/engine/map/CameraRig.js';

describe('CameraRig (Tranche 6D.4)', () => {
  it('uses fixed 3/4 view constants within the 6D.4 contract', () => {
    expect(MAP_CAMERA_ELEVATION_DEG).toBeGreaterThanOrEqual(30);
    expect(MAP_CAMERA_ELEVATION_DEG).toBeLessThanOrEqual(35);
    // 30-35° elevation above ground is 55-60° from straight-down.
    expect(90 - MAP_CAMERA_ELEVATION_DEG).toBeGreaterThanOrEqual(55);
    expect(90 - MAP_CAMERA_ELEVATION_DEG).toBeLessThanOrEqual(60);
    expect([0, 15, 16, 17, 18, 19, 20]).toContain(
      Math.abs(MAP_CAMERA_YAW_DEG)
    );
    expect(MAP_CAMERA_YAW_DEG).toBe(0);
    expect(MAP_CAMERA_HALF_HEIGHT).toBeGreaterThanOrEqual(22);
    expect(MAP_CAMERA_HALF_HEIGHT).toBeLessThanOrEqual(24);
    expect(MAP_CAMERA_NEAR).toBeGreaterThan(0);
    expect(MAP_CAMERA_FAR).toBeGreaterThan(MAP_CAMERA_NEAR);
    expect(MAP_CAMERA_TARGET).toEqual({ x: 0, y: 1.5, z: 2 });
  });

  it('computes the camera position above and in front (+Z) of the target at yaw 0', () => {
    const position = computeMapCameraPosition();

    expect(position.x).toBeCloseTo(MAP_CAMERA_TARGET.x);
    expect(position.y).toBeGreaterThan(MAP_CAMERA_TARGET.y);
    expect(position.z).toBeGreaterThan(MAP_CAMERA_TARGET.z);

    const dx = position.x - MAP_CAMERA_TARGET.x;
    const dy = position.y - MAP_CAMERA_TARGET.y;
    const dz = position.z - MAP_CAMERA_TARGET.z;
    const elevation = (Math.atan2(dy, Math.hypot(dx, dz)) * 180) / Math.PI;
    expect(elevation).toBeCloseTo(MAP_CAMERA_ELEVATION_DEG, 5);
  });

  it('creates a fixed orthographic camera with matching frustum and target', () => {
    const camera = createMapCamera(16 / 9);

    expect(camera.isOrthographicCamera).toBe(true);
    expect(camera.top).toBe(MAP_CAMERA_HALF_HEIGHT);
    expect(camera.bottom).toBe(-MAP_CAMERA_HALF_HEIGHT);
    expect(camera.right).toBeCloseTo(MAP_CAMERA_HALF_HEIGHT * (16 / 9));
    expect(camera.left).toBeCloseTo(-MAP_CAMERA_HALF_HEIGHT * (16 / 9));
    expect(camera.userData.isFixedMapCamera).toBe(true);
    expect(camera.userData.halfHeight).toBe(MAP_CAMERA_HALF_HEIGHT);

    const position = computeMapCameraPosition();
    expect(camera.position.x).toBeCloseTo(position.x);
    expect(camera.position.y).toBeCloseTo(position.y);
    expect(camera.position.z).toBeCloseTo(position.z);
  });
});
