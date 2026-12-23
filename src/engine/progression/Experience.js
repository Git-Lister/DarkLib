/**
 * Experience is the pure leveling curve for the mystery layer: XP rewards per
 * action kind and level thresholds. Level 1 starts at 0 XP; each threshold in
 * LEVEL_THRESHOLDS is the XP required to reach that level (index = level - 1).
 */

export const XP_REWARDS = Object.freeze({
  clue: 10,
  recipe: 10,
  encounter: 15,
  puzzle: 10,
  boss: 25,
  finale: 30,
});

// LEVEL_THRESHOLDS[i] is the XP required to reach level i+1 (1-based).
export const LEVEL_THRESHOLDS = Object.freeze([0, 60, 140, 250, 400]);

export const MAX_LEVEL = LEVEL_THRESHOLDS.length;

/**
 * Returns the 1-based level for a total XP amount, clamped to MAX_LEVEL.
 * @param {number} xp
 * @returns {number}
 */
export function levelForXp(xp) {
  const total = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0;
  let level = 1;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i += 1) {
    if (total >= LEVEL_THRESHOLDS[i]) {
      level = i + 1;
    }
  }
  return level;
}

/**
 * Returns the XP still needed to reach the next level, or 0 at max level.
 * @param {number} xp
 * @param {number} [level]
 * @returns {number}
 */
export function xpToNext(xp, level = levelForXp(xp)) {
  const currentLevel = Math.max(1, Math.min(MAX_LEVEL, level));
  if (currentLevel >= MAX_LEVEL) return 0;
  const total = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0;
  return Math.max(0, LEVEL_THRESHOLDS[currentLevel] - total);
}

export default { XP_REWARDS, LEVEL_THRESHOLDS, MAX_LEVEL, levelForXp, xpToNext };
