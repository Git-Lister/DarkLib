import * as THREE from 'three';
import { EXTERIOR_PALETTE } from './AestheticPalette.js';
import { createToonMaterial } from './AestheticMaterials.js';

/**
 * Tranche 6D.4 model-village baseboard: concrete plinth edge, tarmac top,
 * grass verges, Oxford Road (diagonal front-left to upper-right), Chester
 * Street along the library's +Z entrance side, concrete kerbs and simple
 * dashed lane markings. Authored in world XZ with y=0 as the tarmac top so
 * generated assets (base at y=0) sit flush.
 */
export const BASEBOARD = Object.freeze({
  width: 64,
  depth: 52,
  centreX: 0,
  centreZ: 2,
  rimWidth: 0.6
});

const TARMAC_TOP_Y = 0;
const GRASS_TOP_Y = 0.02;
const KERB_TOP_Y = 0.08;

function createSurface(width, height, depth, colourKey, name) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const material = createToonMaterial(EXTERIOR_PALETTE[colourKey]);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  return mesh;
}

function createStrip(name, width, thickness, start, end, colourKey, topY) {
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const length = Math.hypot(dx, dz);
  const mesh = createSurface(width, thickness, length, colourKey, name);
  mesh.position.set(
    (start.x + end.x) / 2,
    topY - thickness / 2,
    (start.z + end.z) / 2
  );
  mesh.rotation.y = Math.atan2(dx, dz);
  return mesh;
}

function stripFrame(start, end) {
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const length = Math.hypot(dx, dz);
  const dir = { x: dx / length, z: dz / length };
  const theta = Math.atan2(dx, dz);
  // Local +X after the strip rotation (perpendicular across the strip).
  const normal = { x: Math.cos(theta), z: -Math.sin(theta) };
  return { dir, normal, theta, length };
}

function offsetPoint(point, normal, distance) {
  return {
    x: point.x + normal.x * distance,
    z: point.z + normal.z * distance
  };
}

function pointAlong(start, end, t) {
  return {
    x: start.x + (end.x - start.x) * t,
    z: start.z + (end.z - start.z) * t
  };
}

/**
 * Creates a road strip with kerbs. `kerbRanges` maps each side (-1/+1, the
 * sign of the strip normal offset) to a list of [t0, t1] length fractions so
 * junction mouths can be left open per side.
 */
function createRoadWithKerbs({
  name,
  start,
  end,
  width,
  kerbWidth,
  kerbRanges,
  topY
}) {
  const group = new THREE.Group();
  group.name = name;

  group.add(createStrip(
    `${name}_Tarmac`,
    width,
    0.04,
    start,
    end,
    'tarmac',
    topY
  ));

  const { normal } = stripFrame(start, end);
  const kerbOffset = width / 2 + kerbWidth / 2;

  for (const side of [-1, 1]) {
    const ranges = kerbRanges[side] || [[0, 1]];
    for (const [t0, t1] of ranges) {
      const segStart = offsetPoint(
        pointAlong(start, end, t0),
        normal,
        side * kerbOffset
      );
      const segEnd = offsetPoint(
        pointAlong(start, end, t1),
        normal,
        side * kerbOffset
      );
      group.add(createStrip(
        `${name}_Kerb_${side}_${t0}`,
        kerbWidth,
        0.08,
        segStart,
        segEnd,
        'kerb',
        KERB_TOP_Y
      ));
    }
  }

  return group;
}

function addDashes(
  group,
  name,
  start,
  end,
  count,
  dashLength,
  width,
  topY
) {
  if (count <= 0) return;
  const length = Math.hypot(end.x - start.x, end.z - start.z);
  if (length <= 0) return;

  const { dir } = stripFrame(start, end);

  for (let index = 0; index < count; index++) {
    const centre = pointAlong(start, end, (index + 0.5) / count);
    const half = dashLength / 2;
    const dashStart = {
      x: centre.x - dir.x * half,
      z: centre.z - dir.z * half
    };
    const dashEnd = {
      x: centre.x + dir.x * half,
      z: centre.z + dir.z * half
    };
    group.add(createStrip(
      `${name}_Dash${index}`,
      width,
      0.012,
      dashStart,
      dashEnd,
      'kerb',
      topY + 0.012
    ));
  }
}

/**
 * Creates the whole campus baseboard (plinth, tarmac, grass, roads, kerbs
 * and lane markings) in world coordinates.
 * @returns {THREE.Group}
 */
export function createCampusBaseboard() {
  const group = new THREE.Group();
  group.name = 'CampusBaseboard';

  const { width, depth, centreX, centreZ, rimWidth } = BASEBOARD;

  // Concrete plinth (top at y=-0.02) with inset tarmac slab (top at y=0).
  const plinth = createSurface(
    width,
    1.8,
    depth,
    'concrete',
    'Baseboard_Plinth'
  );
  plinth.position.set(centreX, -0.02 - 1.8 / 2, centreZ);
  group.add(plinth);

  const tarmac = createSurface(
    width - rimWidth * 2,
    0.02,
    depth - rimWidth * 2,
    'tarmac',
    'Baseboard_TarmacTop'
  );
  tarmac.position.set(centreX, TARMAC_TOP_Y - 0.01, centreZ);
  group.add(tarmac);

  // Grass verges / lawns, kept clear of buildings, roads and the viaduct.
  const grassPatches = [
    { name: 'Grass_BackLeftLawn', x: -17, z: -6, w: 16, d: 11 },
    { name: 'Grass_BehindLibrary', x: -0.25, z: -7.6, w: 5.5, d: 1.6 },
    { name: 'Grass_AllSaintsPark', x: 23.35, z: 14.1, w: 12.3, d: 11.8 },
    { name: 'Grass_RoadIsland', x: -10.5, z: 15.3, w: 15, d: 2 },
    { name: 'Grass_FrontLeft', x: -24.5, z: 5.5, w: 9, d: 7 },
    { name: 'Grass_BackRight', x: 24, z: -17, w: 10, d: 8 }
  ];
  for (const patch of grassPatches) {
    const mesh = createSurface(patch.w, 0.02, patch.d, 'grass', patch.name);
    mesh.position.set(patch.x, GRASS_TOP_Y - 0.01, patch.z);
    group.add(mesh);
  }

  const kerbWidth = 0.26;

  // Oxford Road: diagonal line z = 18 - 0.85x in front of the library,
  // clipped inside the tarmac top. The low-z kerb (+1 normal side) opens for
  // the Chester Street junction; the high-z kerb runs continuously.
  const oxfordStart = { x: -8.47, z: 25.2 };
  const oxfordEnd = { x: 29.2, z: -6.82 };
  group.add(createRoadWithKerbs({
    name: 'OxfordRoad',
    start: oxfordStart,
    end: oxfordEnd,
    width: 4.2,
    kerbWidth,
    kerbRanges: {
      '-1': [[0, 1]],
      1: [[0, 0.262], [0.366, 1]]
    },
    topY: 0.03
  }));

  // Chester Street: along the library's +Z entrance side, ending inside the
  // Oxford Road junction. Kerbs stop where each side meets Oxford Road.
  const chesterStart = { x: -27, z: 12.2 };
  const chesterEnd = { x: 8.0, z: 12.2 };
  group.add(createRoadWithKerbs({
    name: 'ChesterStreet',
    start: chesterStart,
    end: chesterEnd,
    width: 3.2,
    kerbWidth,
    kerbRanges: {
      '-1': [[0, 0.814]],
      1: [[0, 0.93]]
    },
    topY: 0.034
  }));

  // Simple dashed centre-line markings (skipping the junction mouths).
  addDashes(
    group,
    'OxfordRoad',
    pointAlong(oxfordStart, oxfordEnd, 0.05),
    pointAlong(oxfordStart, oxfordEnd, 0.34),
    6,
    1.3,
    0.14,
    0.03
  );
  addDashes(
    group,
    'OxfordRoad',
    pointAlong(oxfordStart, oxfordEnd, 0.48),
    pointAlong(oxfordStart, oxfordEnd, 0.94),
    10,
    1.3,
    0.14,
    0.03
  );
  addDashes(
    group,
    'ChesterStreet',
    { x: -26, z: 12.2 },
    { x: 3.1, z: 12.2 },
    12,
    1.1,
    0.12,
    0.034
  );

  return group;
}
