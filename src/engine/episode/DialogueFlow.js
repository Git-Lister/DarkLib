/**
 * Pure logic for resolving a DialoguePanel faculty take: records Method Drift
 * use, resolves the deterministic Dialectic check, and on success reveals the
 * first undisclosed gated knowledge entry with a clueId. No DOM or network.
 */
import { resolveTake } from '../mystery/Dialectic.js';

function disclosedForRole(gameState, role) {
  const caseState = gameState.getCaseState();
  const npc = caseState.npcs ? caseState.npcs[role] : null;
  return npc && Array.isArray(npc.disclosed) ? npc.disclosed : [];
}

/**
 * Resolves one faculty take against a role's gated knowledge.
 * @param {{
 *   role: string,
 *   take: Object,
 *   runtime: import('./EpisodeRuntime.js').default,
 *   methodDrift: import('../mystery/MethodDrift.js').MethodDrift,
 *   eventBus?: import('../events/EventBus.js').default,
 *   gameState: import('../state/GameState.js').default,
 *   difficulty?: number
 * }} params
 * @returns {{
 *   success: boolean,
 *   text: string,
 *   revealed: Object|null,
 *   clueId: string|null,
 *   resolution: Object
 * }}
 */
export function resolveDialogueTake({
  role,
  take,
  runtime,
  methodDrift,
  eventBus,
  gameState,
  difficulty,
}) {
  if (!take) {
    return {
      success: false,
      text: 'NO TAKE SELECTED',
      revealed: null,
      clueId: null,
      resolution: { success: false },
    };
  }

  if (methodDrift && typeof methodDrift.recordFacultyUse === 'function') {
    methodDrift.recordFacultyUse(take.facultyId);
  }

  const resolvedDifficulty =
    Number.isInteger(difficulty) ? difficulty : role === 'boss' ? 2 : 1;
  const resolution = resolveTake(
    take,
    { difficulty: resolvedDifficulty, penalty: false },
    eventBus,
    gameState
  );

  const takeLabel = take.name || take.facultyId || 'TAKE';

  if (!resolution.success) {
    if (
      role === 'boss' &&
      gameState &&
      typeof gameState.adjustFortitude === 'function'
    ) {
      gameState.adjustFortitude(-1);
    }
    return {
      success: false,
      text: `BAD TAKE — ${takeLabel} does not land. They stonewall you.`,
      revealed: null,
      clueId: null,
      resolution,
    };
  }

  const available =
    runtime && typeof runtime.getAvailableKnowledge === 'function'
      ? runtime.getAvailableKnowledge(role)
      : [];
  const disclosed = disclosedForRole(gameState, role);
  const candidate = available.find(
    (entry) =>
      entry &&
      entry.clueId &&
      !(entry.id && disclosed.includes(entry.id))
  );

  if (!candidate) {
    return {
      success: true,
      text: `${takeLabel} lands, but they have nothing further to disclose.`,
      revealed: null,
      clueId: null,
      resolution,
    };
  }

  const revealed = runtime.revealKnowledge(role, candidate);
  return {
    success: true,
    text: `${takeLabel} lands. ${revealed.text}`,
    revealed: candidate,
    clueId: revealed.clueId,
    resolution,
  };
}

export default resolveDialogueTake;
