/**
 * Pure interactable affordance helpers and constants. No rendering side effects.
 */

export const NEAR_DISTANCE = 2.4;
export const FAR_DISTANCE = 3.2;

export const INTERACTABLE_FLAGS = [
  'isDoor',
  'isTerminal',
  'isInteractable',
  'isNpc',
  'isEpisodeTerminal',
  'isFinale',
  'isMapEntrance',
  'isEncounter',
];

/**
 * Returns true when a distance is within the near affordance threshold.
 * @param {number} distance
 * @returns {boolean}
 */
export function isNearInteractable(distance) {
  return (
    typeof distance === 'number' &&
    Number.isFinite(distance) &&
    distance <= NEAR_DISTANCE
  );
}

/**
 * Returns true when a distance is within the fade-out range of the marker.
 * @param {number} distance
 * @returns {boolean}
 */
export function isWithinAffordanceRange(distance) {
  return (
    typeof distance === 'number' &&
    Number.isFinite(distance) &&
    distance < FAR_DISTANCE
  );
}

/**
 * Computes the visual affordance state for an interactable at a distance,
 * optionally hovered by the pointer.
 * @param {{ distance?: number, hovered?: boolean, bobPhase?: number }} [input]
 * @returns {{
 *   cursor: string,
 *   highlightIntensity: number,
 *   markerVisible: boolean,
 *   markerOpacity: number,
 *   bobPhase: number
 * }}
 */
export function computeAffordanceState({
  distance = Infinity,
  hovered = false,
  bobPhase = 0,
} = {}) {
  const d =
    typeof distance === 'number' && Number.isFinite(distance)
      ? Math.max(0, distance)
      : Infinity;
  const isHovered = Boolean(hovered);

  let markerOpacity;
  if (isHovered) {
    markerOpacity = 0.55;
  } else if (d <= NEAR_DISTANCE) {
    markerOpacity = 0.35;
  } else if (d < FAR_DISTANCE) {
    const t = (d - NEAR_DISTANCE) / (FAR_DISTANCE - NEAR_DISTANCE);
    markerOpacity = 0.35 * (1 - t);
  } else {
    markerOpacity = 0;
  }

  const markerVisible = isHovered || d < FAR_DISTANCE;
  const highlightIntensity = isHovered
    ? 0.18
    : d <= NEAR_DISTANCE
      ? 0.08
      : 0;

  return {
    cursor: isHovered ? 'pointer' : '',
    highlightIntensity,
    markerVisible,
    markerOpacity,
    bobPhase: typeof bobPhase === 'number' ? bobPhase : 0,
  };
}

/**
 * Walks up the parent chain from an object until it finds a node flagged as an
 * interactable. Outline meshes and affordance markers never resolve.
 * @param {any} object
 * @returns {any|null}
 */
export function resolveInteractable(object) {
  let current = object;
  while (current) {
    const userData = current.userData || {};
    if (userData.isOutline || userData.isAffordanceMarker) return null;
    for (const flag of INTERACTABLE_FLAGS) {
      if (userData[flag] === true) return current;
    }
    current = current.parent || null;
  }
  return null;
}
