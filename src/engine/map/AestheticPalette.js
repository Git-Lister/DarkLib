/**
 * Centralised exterior palette for the DarkLib map. Institutional, muted,
 * 1970s/80s broadcast-drama tones: cold grey concrete, darker roof, brown
 * trunk, flat green canopy, near-black inverted-hull outline.
 */
export const EXTERIOR_PALETTE = {
  concrete: 0x6b6a63,
  roof: 0x55534d,
  trunk: 0x4b3621,
  canopy: 0x2f4a2f,
  outline: 0x111111
};

/**
 * Maps generated material names (exported from Blender via generate_assets.py)
 * to keys in EXTERIOR_PALETTE.
 */
export const MATERIAL_NAME_TO_PALETTE_KEY = {
  DL_Concrete: 'concrete',
  DL_Roof: 'roof',
  DL_Trunk: 'trunk',
  DL_Canopy: 'canopy'
};
