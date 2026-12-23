/**
 * Computes deterministic Consierge64 daemon bias from the current Faculty
 * values.
 */
import { FACULTY_IDS, FACULTIES } from './Faculties.js';

/**
 * @param {import('../state/GameState.js').default} gameState
 * @returns {{ dominant: string[], weak: string[], toneFaculty: string|null, allEqual: boolean }}
 */
export function getDaemonBias(gameState) {
  const values = FACULTY_IDS.map((id) => [id, gameState.getFaculty(id)]);
  const max = Math.max(...values.map(([, value]) => value));
  const min = Math.min(...values.map(([, value]) => value));
  const dominant = FACULTY_IDS.filter((id) => gameState.getFaculty(id) === max);
  const weak = FACULTY_IDS.filter((id) => gameState.getFaculty(id) === min);
  const toneFaculty = dominant[0] || null;

  return {
    dominant,
    weak,
    toneFaculty,
    allEqual: max === min,
  };
}

/**
 * @param {{ dominant: string[], weak: string[], toneFaculty: string|null, allEqual: boolean }} bias
 * @returns {string}
 */
export function biasLine(bias) {
  if (!bias || bias.allEqual) {
    return 'BALANCED';
  }
  const dominantNames = bias.dominant
    .map((id) => (FACULTIES[id] ? FACULTIES[id].name : id))
    .join('/');
  const weakNames = bias.weak
    .map((id) => (FACULTIES[id] ? FACULTIES[id].name : id))
    .join('/');
  return `DAEMON BIAS: ${dominantNames} / ${weakNames}`.toUpperCase();
}
