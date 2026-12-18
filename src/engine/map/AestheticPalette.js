/**
 * Centralised exterior palette for the DarkLib map. Institutional, muted,
 * 1970s/80s broadcast-drama tones: cold grey concrete, darker roof, brown
 * trunk, flat green canopy, nicotine-yellow lit windows, teal entrance
 * glazing, near-black inverted-hull outline. kerb/tarmac/grass are reserved
 * for the 6D.4 campus baseboard.
 */
export const EXTERIOR_PALETTE = {
  concrete: 0x6b6a63,
  roof: 0x55534d,
  trunk: 0x4b3621,
  canopy: 0x2f4a2f,
  window_dark: 0x2b3c47,
  window_lit: 0xc8b04a,
  entrance: 0x2c2620,
  entrance_glass: 0x3f9696,
  sign: 0xd8d2bd,
  mast: 0x3c3c3c,
  kerb: 0x777672,
  tarmac: 0x2c2c2f,
  grass: 0x2b3b22,
  outline: 0x111111,
  coat: 0x4b4336,
  trousers: 0x2b2e33,
  skin: 0xb88e6e,
  hair: 0x261f1a,
  shirt: 0xb9b3a0,
  carpet_brown: 0x5a3e2b,
  wall_offwhite: 0xc9c5b8,
  accent_green: 0x4f6b52,
  ceiling_tile: 0xb8b4a6,
  desk_wood: 0x4a3828,
  metal_dark: 0x3a3d3f,
  screen_green: 0x7a9a5a,
  door_green: 0x455e48
};

/**
 * Maps generated material names (exported from Blender via generate_assets.py)
 * to keys in EXTERIOR_PALETTE.
 */
export const MATERIAL_NAME_TO_PALETTE_KEY = {
  DL_Concrete: 'concrete',
  DL_Roof: 'roof',
  DL_Trunk: 'trunk',
  DL_Canopy: 'canopy',
  DL_Window_Dark: 'window_dark',
  DL_Window_Lit: 'window_lit',
  DL_Entrance: 'entrance',
  DL_Entrance_Glass: 'entrance_glass',
  DL_Sign: 'sign',
  DL_Mast: 'mast',
  DL_Grass: 'grass',
  DL_Coat: 'coat',
  DL_Trousers: 'trousers',
  DL_Skin: 'skin',
  DL_Hair: 'hair',
  DL_Shirt: 'shirt',
  DL_Carpet: 'carpet_brown',
  DL_Wall: 'wall_offwhite',
  DL_Accent_Green: 'accent_green',
  DL_Ceiling: 'ceiling_tile',
  DL_Desk: 'desk_wood',
  DL_Metal: 'metal_dark',
  DL_Screen: 'screen_green',
  DL_Door: 'door_green'
};
