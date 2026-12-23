/**
 * Episode runtime for the base vertical-slice episode: loads and validates the
 * authored YAML definition, performs the deterministic seeded shuffle, hydrates
 * GameState case/NPC state, and exposes discovery, knowledge, recipe and
 * accusation operations.
 */
import episodeYaml from '../../../content/cases/darklib-state-of-the-art.yaml?raw';
import { loadEpisodeFromYaml } from '../mystery/EpisodeLoader.js';
import { shuffleEpisode } from '../mystery/ShuffleEngine.js';
import { CAST } from '../mystery/Cast.js';
import { SHUFFLABLE_ROLES } from '../mystery/Roles.js';

const MAX_RANDOM_SEED = 2 ** 31;

function cloneZones(zones) {
  return zones.map((zone) => ({
    ...zone,
    encounters: (zone.encounters || []).map((encounter) => ({ ...encounter })),
  }));
}

export class EpisodeRuntime {
  /**
   * @param {import('../events/EventBus.js').default} eventBus
   * @param {import('../state/GameState.js').default} gameState
   * @param {{ yamlText?: string }} [options]
   */
  constructor(eventBus, gameState, { yamlText = episodeYaml } = {}) {
    this.eventBus = eventBus;
    this.gameState = gameState;
    this.yamlText = yamlText;
    /** @type {any} */
    this.def = null;
    /** @type {any} */
    this.instance = null;
    /** @type {number|null} */
    this.seed = null;
    /** @type {any} */
    this.lastAccusation = null;
  }

  /**
   * Parses and validates the episode, resolves a seed, shuffles the episode
   * and hydrates GameState case state and NPC state.
   * @param {{ seed?: number }} [options]
   * @returns {any} the resolved EpisodeInstance
   */
  init({ seed } = {}) {
    const loaded = loadEpisodeFromYaml(this.yamlText);
    if (!loaded.valid) {
      console.error('EpisodeRuntime: invalid episode definition', loaded.errors);
      throw new Error(
        `Invalid episode definition: ${loaded.errors.join('; ')}`
      );
    }
    this.def = loaded.def;
    this.seed = this._resolveSeed(seed);
    this.instance = shuffleEpisode(this.def, { seed: this.seed });

    const npcs = {};
    const roles = ['boss', ...SHUFFLABLE_ROLES];
    for (const role of roles) {
      const castId = this.instance.cast[role];
      npcs[role] = {
        castId,
        name: CAST[castId] ? CAST[castId].name : castId,
        trust: 1,
        patience: 3,
        disclosed: [],
        mood: 'guarded',
      };
    }
    this.gameState.setCaseState({
      caseId: this.def.id,
      stage: 0,
      npcs,
    });

    this.gameState.setZoneLayout(
      this.instance.zones.map((zone) => ({
        id: zone.id,
        name: zone.name,
        area: zone.area,
        roomId: zone.roomId || zone.area || null,
        faculty: zone.faculty,
        tier: zone.tier,
        role: zone.role || null,
        encounters: (zone.encounters || []).map((encounter) => ({ ...encounter })),
        isTutorial: zone.isTutorial === true,
        isBoss: zone.isBoss === true,
        isFinale: zone.isFinale === true,
      }))
    );

    this.eventBus.emit('episodeStarted', {
      episodeId: this.instance.episodeId,
      seed: this.seed,
      cast: { ...this.instance.cast },
      zones: cloneZones(this.instance.zones),
    });

    return this.instance;
  }

  _resolveSeed(optionSeed) {
    if (Number.isInteger(optionSeed)) {
      return optionSeed;
    }
    if (
      typeof window !== 'undefined' &&
      window.location &&
      typeof window.location.search === 'string'
    ) {
      const params = new globalThis.URLSearchParams(window.location.search);
      const raw = params.get('seed');
      if (raw !== null && raw.trim() !== '' && /^-?\d+$/.test(raw.trim())) {
        const parsed = Number(raw.trim());
        if (Number.isInteger(parsed)) {
          return parsed;
        }
      }
    }
    return Math.floor(Math.random() * MAX_RANDOM_SEED) + 1;
  }

  getInstance() {
    return this.instance;
  }

  getTruth() {
    return this.instance ? this.instance.truth : null;
  }

  getSeed() {
    return this.seed;
  }

  getStage() {
    return this.gameState.getCaseState().stage;
  }

  setStage(stage) {
    const previousStage = this.getStage();
    const nextStage = Number.isInteger(stage) ? stage : previousStage;
    this.gameState.setCaseState({ stage: nextStage });
    if (previousStage !== nextStage) {
      this.eventBus.emit('episodeStageChanged', {
        stage: nextStage,
        previousStage,
      });
    }
    return nextStage;
  }

  getRoleCast(role) {
    if (!this.instance || !this.instance.cast) return null;
    return this.instance.cast[role] ?? null;
  }

  getCastName(role) {
    const castId = this.getRoleCast(role);
    if (!castId) return null;
    return CAST[castId] ? CAST[castId].name : castId;
  }

  getAllRoles() {
    if (!this.instance || !this.instance.cast) return [];
    return Object.keys(this.instance.cast).filter((role) => role !== 'player');
  }

  getRoleDialogue(role) {
    if (!this.def || !this.def.roleDialogue) return null;
    return this.def.roleDialogue[role] ?? null;
  }

  getAvailableKnowledge(role) {
    const dialogue = this.getRoleDialogue(role);
    if (!dialogue || !Array.isArray(dialogue.knowledge)) return [];
    const caseState = this.gameState.getCaseState();
    const npc = caseState.npcs ? caseState.npcs[role] : null;
    const trust = npc && typeof npc.trust === 'number' ? npc.trust : 0;
    const stage = this.getStage();
    return dialogue.knowledge.filter((entry) => {
      const disclosure = entry.disclosure || {};
      const minTrust =
        typeof disclosure.minTrust === 'number' ? disclosure.minTrust : 0;
      const requiresClue =
        disclosure.requiresClue === undefined ? null : disclosure.requiresClue;
      const notBeforeStage =
        typeof disclosure.notBeforeStage === 'number'
          ? disclosure.notBeforeStage
          : 0;
      if (minTrust > trust) return false;
      if (requiresClue !== null && !this.gameState.hasClue(requiresClue)) {
        return false;
      }
      if (notBeforeStage > stage) return false;
      return true;
    });
  }

  revealKnowledge(role, knowledgeEntry) {
    if (!knowledgeEntry) {
      return { clueId: null, text: '' };
    }
    const caseState = this.gameState.getCaseState();
    const npcs = { ...caseState.npcs };
    const existingNpc = npcs[role] || {};
    const disclosed = Array.isArray(existingNpc.disclosed)
      ? [...existingNpc.disclosed]
      : [];
    if (knowledgeEntry.id && !disclosed.includes(knowledgeEntry.id)) {
      disclosed.push(knowledgeEntry.id);
    }
    npcs[role] = {
      ...existingNpc,
      disclosed,
    };
    this.gameState.setCaseState({ npcs });

    const clueId = knowledgeEntry.clueId ?? null;
    if (clueId) {
      this.discoverClue(clueId);
    }
    return { clueId, text: knowledgeEntry.text };
  }

  discoverClue(clueId) {
    if (!this.def || !Array.isArray(this.def.clues)) return false;
    const definition = this.def.clues.find((clue) => clue.id === clueId);
    if (!definition) return false;
    if (this.gameState.hasClue(clueId)) return false;
    const clue = {
      id: definition.id,
      title: definition.title,
      summary: definition.summary,
      detail: definition.detail,
      tags: Array.isArray(definition.tags) ? [...definition.tags] : [],
      links: Array.isArray(definition.links) ? [...definition.links] : [],
      isHyperclue: Boolean(definition.isHyperclue),
    };
    return this.gameState.addClue(clue);
  }

  tryCombine(clueIdA, clueIdB) {
    if (!clueIdA || !clueIdB) {
      return {
        success: false,
        outputClueId: null,
        message: 'SELECT TWO DISTINCT CLUES',
      };
    }
    if (clueIdA === clueIdB) {
      return {
        success: false,
        outputClueId: null,
        message: 'SELECT TWO DISTINCT CLUES',
      };
    }
    if (
      !this.gameState.hasClue(clueIdA) ||
      !this.gameState.hasClue(clueIdB)
    ) {
      return {
        success: false,
        outputClueId: null,
        message: 'CLUE NOT FOUND',
      };
    }
    const recipes = this.def && Array.isArray(this.def.recipes)
      ? this.def.recipes
      : [];
    const recipe = recipes.find(
      (entry) =>
        Array.isArray(entry.inputs) &&
        entry.inputs.length === 2 &&
        ((entry.inputs[0] === clueIdA && entry.inputs[1] === clueIdB) ||
          (entry.inputs[0] === clueIdB && entry.inputs[1] === clueIdA))
    );
    if (!recipe) {
      return {
        success: false,
        outputClueId: null,
        message: 'NO MATCHING RECIPE',
      };
    }

    const outputId = recipe.output;
    const outputDefinition =
      this.def.clues.find((clue) => clue.id === outputId) || null;
    const title = outputDefinition ? outputDefinition.title : outputId;
    const alreadyDiscovered = this.gameState.hasClue(outputId);

    if (!alreadyDiscovered) {
      this.discoverClue(outputId);
      this.gameState.addHypothesis({
        id: recipe.id,
        title: `DEDUCTION: ${title}`,
        summary: outputDefinition ? outputDefinition.summary : '',
        source: 'recipe',
        inputs: [clueIdA, clueIdB],
      });
      this.eventBus.emit('clueLinked', {
        inputs: [clueIdA, clueIdB],
        output: outputId,
      });
      return {
        success: true,
        outputClueId: outputId,
        message: `DEDUCED: ${title}`,
      };
    }

    return {
      success: true,
      outputClueId: outputId,
      message: `ALREADY DEDUCED: ${title}`,
    };
  }

  submitAccusation({ suspectCastId, suspectRole, evidenceIds } = {}) {
    const evidence = Array.isArray(evidenceIds) ? [...evidenceIds] : [];
    const culpritCast =
      suspectCastId || (suspectRole ? this.getRoleCast(suspectRole) : null);
    const truth = this.getTruth();
    const correct = Boolean(
      truth &&
        culpritCast === truth.culpritCastId &&
        truth.requiredEvidence.every((id) => evidence.includes(id))
    );

    let reason;
    if (correct) {
      reason = 'ACCUSATION_UPHELD';
    } else if (!truth || culpritCast !== truth.culpritCastId) {
      reason = 'WRONG_SUSPECT';
    } else {
      reason = 'INSUFFICIENT_EVIDENCE';
    }

    this.lastAccusation = {
      correct,
      reason,
      culpritCast,
      evidenceIds: evidence,
    };

    this.eventBus.emit('accusationSubmitted', {
      correct,
      culpritCast,
      evidenceIds: evidence,
    });
    this.eventBus.emit('endingReached', {
      kind: correct ? 'good' : 'bad',
    });

    return { correct, reason };
  }

  getZoneByRole(role) {
    if (!this.instance || !Array.isArray(this.instance.zones)) return null;
    const zones = this.instance.zones;
    if (role === 'boss') {
      return zones.find((zone) => zone.isBoss) || null;
    }
    if (role === 'forbidden' || role === 'finale') {
      return zones.find((zone) => zone.isFinale) || null;
    }
    if (role === 'player' || role === 'entrance' || role === 'tutorial') {
      return zones.find((zone) => zone.isTutorial) || null;
    }
    if (SHUFFLABLE_ROLES.includes(role)) {
      return (
        zones.find(
          (zone) => !zone.isTutorial && !zone.isBoss && !zone.isFinale
        ) || zones.find((zone) => zone.id === 'stacks') || null
      );
    }
    return zones.find((zone) => zone.id === role) || null;
  }

  /**
   * Returns the runtime's zone layout (rooms, faculties, roles, encounters).
   * @returns {Array<Object>}
   */
  getZoneLayout() {
    return this.gameState.getZoneLayout();
  }

  /**
   * Returns the zone whose roomId matches the given interior room id.
   * @param {string} roomId
   * @returns {Object|null}
   */
  getZoneByRoomId(roomId) {
    return this.getZoneLayout().find((zone) => zone.roomId === roomId) || null;
  }

  /**
   * Returns the encounters authored for a zone id.
   * @param {string} zoneId
   * @returns {Array<Object>}
   */
  getEncountersForZone(zoneId) {
    const zone = this.getZoneLayout().find((entry) => entry.id === zoneId);
    return zone && Array.isArray(zone.encounters) ? zone.encounters : [];
  }

  /**
   * Returns the encounters authored for an interior room id.
   * @param {string} roomId
   * @returns {Array<Object>}
   */
  getEncountersForRoom(roomId) {
    const zone = this.getZoneByRoomId(roomId);
    return zone && Array.isArray(zone.encounters) ? zone.encounters : [];
  }

  /**
   * Returns a single encounter by id, or null.
   * @param {string} encounterId
   * @returns {Object|null}
   */
  getEncounterById(encounterId) {
    for (const zone of this.getZoneLayout()) {
      const found = (zone.encounters || []).find(
        (encounter) => encounter.id === encounterId
      );
      if (found) return found;
    }
    return null;
  }

  /**
   * Returns true once an encounter has been successfully resolved.
   * @param {string} encounterId
   * @returns {boolean}
   */
  isEncounterResolved(encounterId) {
    const resolved = this.gameState.getCaseState().encountersResolved || {};
    return Boolean(resolved[encounterId]);
  }

  /**
   * Marks an encounter resolved exactly once; returns false if it was already
   * resolved (prevents duplicate grants).
   * @param {string} encounterId
   * @returns {boolean}
   */
  markEncounterResolved(encounterId) {
    const caseState = this.gameState.getCaseState();
    const resolved = { ...(caseState.encountersResolved || {}) };
    if (resolved[encounterId]) return false;
    resolved[encounterId] = true;
    this.gameState.setCaseState({ encountersResolved: resolved });
    return true;
  }

  /**
   * Returns the runtime state that must persist alongside the GameState for a
   * deterministic restore: the shuffle seed and the current stage.
   * @returns {{ seed: number|null, caseId: string|null, episodeStage: number }}
   */
  getStateSnapshot() {
    return {
      seed: this.seed,
      caseId: this.gameState.getCaseState().caseId,
      episodeStage: this.gameState.getCaseState().stage,
    };
  }

  /**
   * Re-initialises the runtime from a saved seed so the shuffle (def,
   * instance, cast and zones) is reproduced deterministically. Stage, clues
   * and NPC disclosures are restored separately through the GameState
   * snapshot; this method only rebuilds the episode structure.
   * @param {{ seed?: number|null }} [snapshot]
   * @returns {any} the resolved EpisodeInstance
   */
  restoreFromSnapshot(snapshot = {}) {
    const seed = snapshot && Number.isInteger(snapshot.seed) ? snapshot.seed : null;
    return this.init(seed === null ? {} : { seed });
  }

  dispose() {
    this.lastAccusation = null;
  }
}

export default EpisodeRuntime;
