import { describe, it, expect } from 'vitest';
import {
  clampToBounds,
  resolveMovement,
  directionFromKeys,
  pointInBox,
  distanceToBox
} from '../src/engine/player/Movement.js';

describe('Movement', () => {
  describe('clampToBounds', () => {
    it('clamps inside bounds inset by margin and returns pass-through when null', () => {
      const bounds = { minX: -10, maxX: 10, minZ: -5, maxZ: 5, margin: 0.5 };

      expect(clampToBounds(0, 0, bounds)).toEqual({ x: 0, z: 0 });
      expect(clampToBounds(-20, 20, bounds)).toEqual({ x: -9.5, z: 4.5 });
      expect(clampToBounds(20, -20, bounds)).toEqual({ x: 9.5, z: -4.5 });
      expect(clampToBounds(3, 4, null)).toEqual({ x: 3, z: 4 });
    });
  });

  describe('resolveMovement', () => {
    const box = { type: 'box', minX: 1, maxX: 3, minZ: -2, maxZ: 2 };

    it('blocks the player circle from penetrating a box', () => {
      const result = resolveMovement(
        { x: 0.5, z: 0 },
        0.6,
        0,
        [box],
        null,
        0.35
      );

      expect(result.hit).toBe(true);
      expect(result.x).toBeCloseTo(0.65, 6);
      expect(result.z).toBeCloseTo(0, 6);
      expect(result.x).toBeLessThanOrEqual(box.minX - 0.35 + 1e-6);
    });

    it('slides diagonal movement along a box wall', () => {
      const result = resolveMovement(
        { x: 0.5, z: 0 },
        0.6,
        0.5,
        [box],
        null,
        0.35
      );

      expect(result.hit).toBe(true);
      expect(result.x).toBeCloseTo(0.65, 6);
      expect(result.z).toBeCloseTo(0.5, 6);
    });

    it('pushes a circle out of a circular collider', () => {
      const circle = { type: 'circle', x: 2, z: 0, r: 0.5 };
      const result = resolveMovement(
        { x: 1.5, z: 0 },
        0.2,
        0,
        [circle],
        null,
        0.35
      );

      const minDist = 0.35 + 0.5;
      expect(result.hit).toBe(true);
      expect(result.x).toBeCloseTo(2 - minDist, 6);
      expect(result.z).toBeCloseTo(0, 6);
      expect(Math.hypot(result.x - 2, result.z)).toBeCloseTo(minDist, 6);
    });

    it('clamps movement to bounds and reports a hit', () => {
      const bounds = { minX: -10, maxX: 10, minZ: -5, maxZ: 5, margin: 0.4 };
      const result = resolveMovement(
        { x: 9.5, z: 0 },
        1,
        0,
        [],
        bounds,
        0.35
      );

      expect(result.hit).toBe(true);
      expect(result.x).toBeCloseTo(9.6, 6);
      expect(result.z).toBe(0);
    });

    it('passes through open space without a hit', () => {
      const result = resolveMovement(
        { x: 0, z: 0 },
        0.25,
        -0.5,
        [box],
        { minX: -10, maxX: 10, minZ: -10, maxZ: 10, margin: 0.4 },
        0.35
      );

      expect(result).toEqual({ x: 0.25, z: -0.5, hit: false });
    });

    it('separates corners over two passes without leaving the circle inside', () => {
      const other = { type: 'box', minX: 1.2, maxX: 2, minZ: 1.2, maxZ: 2 };
      const result = resolveMovement(
        { x: 0.5, z: 0.5 },
        0.8,
        0.8,
        [box, other],
        null,
        0.35
      );

      // Must not sit inside either expanded box.
      const distanceToExpanded = (x, z, b) => {
        const cx = Math.min(Math.max(x, b.minX), b.maxX);
        const cz = Math.min(Math.max(z, b.minZ), b.maxZ);
        return Math.hypot(x - cx, z - cz);
      };
      expect(distanceToExpanded(result.x, result.z, box)).toBeGreaterThanOrEqual(0.3499);
      expect(distanceToExpanded(result.x, result.z, other)).toBeGreaterThanOrEqual(0.3499);
    });
  });

  describe('directionFromKeys', () => {
    it('maps W to -Z and D to +X', () => {
      expect(directionFromKeys(new Set(['KeyW']))).toEqual({ dx: 0, dz: -1 });
      expect(directionFromKeys(new Set(['ArrowUp']))).toEqual({ dx: 0, dz: -1 });
      expect(directionFromKeys(new Set(['KeyS']))).toEqual({ dx: 0, dz: 1 });
      expect(directionFromKeys(new Set(['KeyA']))).toEqual({ dx: -1, dz: 0 });
      expect(directionFromKeys(new Set(['KeyD']))).toEqual({ dx: 1, dz: 0 });
      expect(directionFromKeys(new Set(['ArrowLeft']))).toEqual({ dx: -1, dz: 0 });
      expect(directionFromKeys(new Set(['ArrowRight']))).toEqual({ dx: 1, dz: 0 });
    });

    it('normalises diagonal input and returns zero with no keys', () => {
      const diagonal = directionFromKeys(new Set(['KeyW', 'KeyD']));
      expect(diagonal.dx).toBeCloseTo(Math.SQRT1_2, 6);
      expect(diagonal.dz).toBeCloseTo(-Math.SQRT1_2, 6);
      expect(directionFromKeys(new Set())).toEqual({ dx: 0, dz: 0 });
    });
  });

  describe('box helpers', () => {
    it('pointInBox and distanceToBox report containment and edge distance', () => {
      const box = { minX: 0, maxX: 2, minZ: 0, maxZ: 2 };
      expect(pointInBox(1, 1, box)).toBe(true);
      expect(pointInBox(3, 1, box)).toBe(false);
      expect(distanceToBox(1, 1, box)).toBe(0);
      expect(distanceToBox(5, 1, box)).toBeCloseTo(3, 6);
      expect(distanceToBox(4, 5, box)).toBeCloseTo(Math.hypot(2, 3), 6);
    });
  });
});
