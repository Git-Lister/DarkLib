/**
 * Pure movement/collision helpers for free-roam diorama navigation.
 * Colliders are either axis-aligned boxes:
 *   { type: 'box', minX, maxX, minZ, maxZ }
 * or circles:
 *   { type: 'circle', x, z, r }
 * The player is treated as a circle of `radius` in the X/Z ground plane.
 */

const EPSILON = 1e-9;
const KEY_AXIS_CODES = {
  forward: ['KeyW', 'ArrowUp', 'w', 'arrowup'],
  back: ['KeyS', 'ArrowDown', 's', 'arrowdown'],
  left: ['KeyA', 'ArrowLeft', 'a', 'arrowleft'],
  right: ['KeyD', 'ArrowRight', 'd', 'arrowright']
};

/**
 * Clamps an X/Z point to a bounds rectangle inset by `bounds.margin`.
 * @param {number} x
 * @param {number} z
 * @param {{minX:number,maxX:number,minZ:number,maxZ:number,margin?:number}|null} bounds
 * @returns {{x:number,z:number}}
 */
export function clampToBounds(x, z, bounds) {
  if (!bounds) return { x, z };
  const margin = bounds.margin || 0;
  const minX = bounds.minX + margin;
  const maxX = bounds.maxX - margin;
  const minZ = bounds.minZ + margin;
  const maxZ = bounds.maxZ - margin;
  return {
    x: Math.min(Math.max(x, minX), maxX),
    z: Math.min(Math.max(z, minZ), maxZ)
  };
}

/**
 * Returns true when a point lies inside a box zone.
 * @param {number} x
 * @param {number} z
 * @param {{minX:number,maxX:number,minZ:number,maxZ:number}} box
 * @returns {boolean}
 */
export function pointInBox(x, z, box) {
  if (!box) return false;
  return x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ;
}

/**
 * Shortest distance from a point to an axis-aligned box (0 when inside).
 * @param {number} x
 * @param {number} z
 * @param {{minX:number,maxX:number,minZ:number,maxZ:number}} box
 * @returns {number}
 */
export function distanceToBox(x, z, box) {
  if (!box) return Infinity;
  const clampedX = Math.min(Math.max(x, box.minX), box.maxX);
  const clampedZ = Math.min(Math.max(z, box.minZ), box.maxZ);
  return Math.hypot(x - clampedX, z - clampedZ);
}

/**
 * Maps WASD/arrow key codes to a normalised X/Z movement direction.
 * W/Up = -Z (towards the library), S/Down = +Z, A/Left = -X, D/Right = +X.
 * @param {Set<string>|string[]} keys
 * @returns {{dx:number,dz:number}}
 */
export function directionFromKeys(keys) {
  const pressed = keys instanceof Set ? keys : new Set(keys || []);
  const has = (codes) => codes.some((code) => pressed.has(code));

  let dx =
    (has(KEY_AXIS_CODES.right) ? 1 : 0) -
    (has(KEY_AXIS_CODES.left) ? 1 : 0);
  let dz =
    (has(KEY_AXIS_CODES.back) ? 1 : 0) -
    (has(KEY_AXIS_CODES.forward) ? 1 : 0);

  const length = Math.hypot(dx, dz);
  if (length > 1) {
    dx /= length;
    dz /= length;
  }
  return { dx, dz };
}

function resolveBox(x, z, box, radius) {
  const closestX = Math.min(Math.max(x, box.minX), box.maxX);
  const closestZ = Math.min(Math.max(z, box.minZ), box.maxZ);
  let deltaX = x - closestX;
  let deltaZ = z - closestZ;
  const distSq = deltaX * deltaX + deltaZ * deltaZ;

  if (distSq >= radius * radius) {
    return { x, z, hit: false };
  }

  if (distSq > EPSILON) {
    const dist = Math.sqrt(distSq);
    const penetration = radius - dist;
    return {
      x: x + (deltaX / dist) * penetration,
      z: z + (deltaZ / dist) * penetration,
      hit: true
    };
  }

  // Circle centre is inside the box: push out along the nearest side.
  const left = x - box.minX;
  const right = box.maxX - x;
  const top = z - box.minZ;
  const bottom = box.maxZ - z;
  const min = Math.min(left, right, top, bottom);

  if (min === left) return { x: box.minX - radius, z, hit: true };
  if (min === right) return { x: box.maxX + radius, z, hit: true };
  if (min === top) return { x, z: box.minZ - radius, hit: true };
  return { x, z: box.maxZ + radius, hit: true };
}

function resolveCircle(x, z, collider, radius) {
  let deltaX = x - collider.x;
  let deltaZ = z - collider.z;
  const minDist = radius + collider.r;
  const distSq = deltaX * deltaX + deltaZ * deltaZ;

  if (distSq >= minDist * minDist) {
    return { x, z, hit: false };
  }

  if (distSq <= EPSILON) {
    return { x: collider.x + minDist, z: collider.z, hit: true };
  }

  const dist = Math.sqrt(distSq);
  const push = minDist - dist;
  return {
    x: x + (deltaX / dist) * push,
    z: z + (deltaZ / dist) * push,
    hit: true
  };
}

/**
 * Moves a circle `radius` from `pos` by (dx, dz), separating from colliders
 * over two passes (wall sliding via minimal-axis push-out) and clamping to
 * baseboard bounds.
 * @param {{x:number,z:number}} pos
 * @param {number} dx
 * @param {number} dz
 * @param {Array<object>} [colliders]
 * @param {{minX:number,maxX:number,minZ:number,maxZ:number,margin?:number}|null} [bounds]
 * @param {number} [radius=0.35]
 * @returns {{x:number,z:number,hit:boolean}}
 */
export function resolveMovement(
  pos,
  dx,
  dz,
  colliders = [],
  bounds = null,
  radius = 0.35
) {
  let x = pos.x + dx;
  let z = pos.z + dz;
  let hit = false;

  for (let pass = 0; pass < 2; pass++) {
    for (const collider of colliders) {
      if (!collider) continue;
      let resolved;
      if (collider.type === 'box') {
        resolved = resolveBox(x, z, collider, radius);
      } else if (collider.type === 'circle') {
        resolved = resolveCircle(x, z, collider, radius);
      } else {
        continue;
      }
      if (resolved.hit) {
        x = resolved.x;
        z = resolved.z;
        hit = true;
      }
    }

    if (bounds) {
      const clamped = clampToBounds(x, z, bounds);
      if (clamped.x !== x || clamped.z !== z) {
        x = clamped.x;
        z = clamped.z;
        hit = true;
      }
    }
  }

  return { x, z, hit };
}
