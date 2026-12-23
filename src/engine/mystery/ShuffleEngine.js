/**
 * Deterministic episode shuffle: seeded cast assignment, zone faculty
 * assignment, zone ordering and tier assignment.
 */
import { PLAYER_CAST_ID } from './Cast.js';
import { ROLES, SHUFFLABLE_ROLES } from './Roles.js';
import { validateEpisode } from './EpisodeValidator.js';

/**
 * Standard 32-bit mulberry32 PRNG.
 * @param {number} seed
 * @returns {() => number}
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleCopy(items, rand) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function zoneCategory(zone) {
  if (zone.isFinale === true) return 'finale';
  if (zone.isBoss === true) return 'boss';
  if (zone.isTutorial === true) return 'tutorial';
  if (zone.shufflePool === true) return 'shuffle';
  return 'tutorial';
}

function defaultTier(zone) {
  if (zone.isBoss === true) return 3;
  if (zone.isFinale === true) return 4;
  if (zone.isTutorial === true) return 0;
  return 0;
}

/**
 * Shuffles an episode definition into a deterministic EpisodeInstance.
 * @param {Object} episodeDef
 * @param {{ seed?: number }} [options]
 * @returns {Object}
 */
export function shuffleEpisode(episodeDef, { seed = 1 } = {}) {
  const validation = validateEpisode(episodeDef);
  if (!validation.valid) {
    throw new Error(`Invalid episode definition: ${validation.errors.join('; ')}`);
  }

  const runSeed = Number.isInteger(seed) ? seed : 1;
  const rand = mulberry32(runSeed);

  // Cast assignment for shufflable roles without duplicates.
  const assignments = {};
  const usedCast = new Set([PLAYER_CAST_ID]);
  for (const role of SHUFFLABLE_ROLES) {
    const available = episodeDef.roles[role].pool.filter(
      (castId) => !usedCast.has(castId)
    );
    if (available.length === 0) {
      throw new Error(`Cannot assign distinct cast for role "${role}"`);
    }
    const picked = available[Math.floor(rand() * available.length)];
    usedCast.add(picked);
    assignments[role] = picked;
  }

  let bossCastId;
  const bossDef = episodeDef.roles.boss;
  if (bossDef && bossDef.fixed) {
    bossCastId = bossDef.fixed;
  } else if (bossDef && Array.isArray(bossDef.pool) && bossDef.pool.length > 0) {
    const available = bossDef.pool.filter((castId) => !usedCast.has(castId));
    const pool = available.length > 0 ? available : bossDef.pool;
    bossCastId = pool[Math.floor(rand() * pool.length)];
  } else {
    bossCastId = ROLES.boss.fixedCast;
  }
  usedCast.add(bossCastId);

  const cast = {
    player: PLAYER_CAST_ID,
    boss: bossCastId,
    rival: assignments.rival,
    witness: assignments.witness,
    culprit: assignments.culprit,
    redHerring: assignments.redHerring,
  };
  const roleToCast = { ...cast };
  const castToRole = {};
  for (const [role, castId] of Object.entries(roleToCast)) {
    castToRole[castId] = role;
  }

  // Zone ordering by category.
  const tutorialZones = [];
  const shuffleZones = [];
  const bossZones = [];
  const finaleZones = [];
  for (const zone of episodeDef.zones) {
    switch (zoneCategory(zone)) {
      case 'finale':
        finaleZones.push(zone);
        break;
      case 'boss':
        bossZones.push(zone);
        break;
      case 'shuffle':
        shuffleZones.push(zone);
        break;
      default:
        tutorialZones.push(zone);
        break;
    }
  }
  const orderedShuffleZones = shuffleCopy(shuffleZones, rand);
  const orderedZones = [
    ...tutorialZones,
    ...orderedShuffleZones,
    ...bossZones,
    ...finaleZones,
  ];
  const shuffleTierById = new Map();
  const shuffleRoleById = new Map();
  orderedShuffleZones.forEach((zone, index) => {
    shuffleTierById.set(zone.id, index + 1);
    shuffleRoleById.set(zone.id, SHUFFLABLE_ROLES[index] || null);
  });

  const encountersByZone = new Map();
  for (const encounter of episodeDef.encounters || []) {
    if (!encounter || typeof encounter.zoneId !== 'string') continue;
    if (!encountersByZone.has(encounter.zoneId)) {
      encountersByZone.set(encounter.zoneId, []);
    }
    encountersByZone.get(encounter.zoneId).push({ ...encounter });
  }

  // Assign distinct faculties across shufflePool zones (each from its own
  // pool) so a shared facultyPool spreads one faculty per room.
  const assignedFaculties = new Set();
  const zones = orderedZones.map((zone) => {
    const isShufflePool = zone.shufflePool === true;
    let faculty;
    if (isShufflePool) {
      let available = zone.facultyPool.filter(
        (facultyId) => !assignedFaculties.has(facultyId)
      );
      if (available.length === 0) available = zone.facultyPool;
      const shuffledPool = shuffleCopy(available, rand);
      faculty = shuffledPool[0];
      assignedFaculties.add(faculty);
    } else {
      faculty = zone.fixedFaculty;
    }

    const tier = shuffleTierById.has(zone.id)
      ? shuffleTierById.get(zone.id)
      : Number.isInteger(zone.tier)
        ? zone.tier
        : defaultTier(zone);

    return {
      id: zone.id,
      name: zone.name,
      area: zone.area,
      roomId: zone.roomId || null,
      faculty,
      tier,
      role: isShufflePool ? shuffleRoleById.get(zone.id) || null : null,
      encounters: encountersByZone.get(zone.id) || [],
      isTutorial: zone.isTutorial === true,
      isBoss: zone.isBoss === true,
      isFinale: zone.isFinale === true,
    };
  });

  const culpritRole = episodeDef.truth.culpritRole;
  const truth = {
    culpritRole,
    culpritCastId: cast[culpritRole],
    method: episodeDef.truth.method,
    motive: episodeDef.truth.motive,
    requiredEvidence: [...episodeDef.truth.requiredEvidence],
  };

  return {
    episodeId: episodeDef.id,
    seed: runSeed,
    def: episodeDef,
    cast,
    zones,
    truth,
    roleToCast,
    castToRole,
  };
}

export default shuffleEpisode;
