import EventBus from './engine/events/EventBus.js';
import SceneManager from './engine/scenes/SceneManager.js';
import GameState from './engine/state/GameState.js';
import PuzzleRuntime from './engine/puzzle-runtime/PuzzleRuntime.js';
import LivesOverlay from './engine/ui/LivesOverlay.js';
import GameOverOverlay from './engine/ui/GameOverOverlay.js';
import Consierge64 from './engine/ui/Consierge64.js';
import DialoguePanel from './engine/ui/DialoguePanel.js';
import TutorialPanel from './engine/ui/TutorialPanel.js';
import CharacterCreationPanel from './engine/ui/CharacterCreationPanel.js';
import EndingOverlay from './engine/ui/EndingOverlay.js';
import IntroSequence from './engine/ui/IntroSequence.js';
import MainMenu from './engine/ui/MainMenu.js';
import EncounterPanel from './engine/ui/EncounterPanel.js';
import PerkSelectionPanel from './engine/ui/PerkSelectionPanel.js';
import { XP_REWARDS } from './engine/progression/Experience.js';
import EpisodeRuntime from './engine/episode/EpisodeRuntime.js';
import { BootFlow, STATES } from './engine/boot/BootFlow.js';
import { resolveDialogueTake } from './engine/episode/DialogueFlow.js';
import {
  handleTutorialInteraction,
  isTutorialComplete,
} from './engine/episode/TutorialFlow.js';
import { handleFinaleCabinetInteraction } from './engine/episode/FinaleFlow.js';
import {
  DEFAULT_ALLOCATION,
  buildCharacter,
} from './engine/creation/CharacterCreation.js';
import {
  serializeGame,
  listSaves,
  getLatestSave,
  loadSlot,
  deleteSlot,
  saveAuto,
} from './engine/save/SaveSystem.js';
import { MethodDrift } from './engine/mystery/MethodDrift.js';
import { generateTakes } from './engine/mystery/Dialectic.js';
import { ROLES } from './engine/mystery/Roles.js';
import RemoteReporter from './reports/RemoteReporter.js';

const eventBus = new EventBus();

// Forward game events to the local reporting endpoint (once per session).
const reporter = new RemoteReporter();
reporter.init();
reporter.start(eventBus);

/**
 * Builds a clue-id -> title lookup for the active episode definition.
 * @param {EpisodeRuntime} runtime
 * @returns {Object<string, string>}
 */
function buildClueTitles(runtime) {
  const def = runtime && runtime.def;
  if (!def || !Array.isArray(def.clues)) return {};
  return Object.fromEntries(def.clues.map((clue) => [clue.id, clue.title]));
}

async function main() {
  const bootText = document.querySelector('p');

  const gameState = new GameState(eventBus);
  const consierge = new Consierge64(eventBus, gameState);

  const episodeRuntime = new EpisodeRuntime(eventBus, gameState);
  const methodDrift = new MethodDrift(eventBus, gameState);
  const dialoguePanel = new DialoguePanel(eventBus);
  const tutorialPanel = new TutorialPanel();
  const characterCreationPanel = new CharacterCreationPanel();
  const sceneManager = new SceneManager(eventBus, gameState);
  const puzzleRuntime = new PuzzleRuntime(eventBus, gameState);
  const livesOverlay = new LivesOverlay(eventBus);
  const introSequence = new IntroSequence();
  const mainMenu = new MainMenu(eventBus);
  const encounterPanel = new EncounterPanel();
  const perkSelectionPanel = new PerkSelectionPanel();
  consierge.onSpendPerk = () => {
    perkSelectionPanel.open({
      gameState,
      onSelect: () => {},
      onClose: () => {},
    });
  };
  const bootFlow = new BootFlow({
    urlSearch:
      typeof window !== 'undefined' && window.location
        ? window.location.search
        : '',
    eventBus,
  });

  let clueTitles = {};
  let pendingLoad = null;
  let pendingScene = null;
  let booted = false;
  let playStarted = false;
  let puzzleRuntimeReady = false;
  let autosaveTimer = null;

  // --- HUD gating ---------------------------------------------------------
  // Consierge64 only exists once the player has entered DarkLib and received
  // their Library Card (reinforcing the daemon duality). mount() is idempotent.
  function refreshHudGating() {
    if (isTutorialComplete(gameState)) {
      consierge.mount();
    } else {
      consierge.unmount();
    }
  }

  // --- Save / auto-save ---------------------------------------------------
  function buildSceneMeta() {
    return sceneManager.getSceneMeta();
  }

  function makeSnapshot() {
    return serializeGame({
      gameState,
      episodeRuntime,
      sceneMeta: buildSceneMeta(),
    });
  }

  function autosave() {
    saveAuto(makeSnapshot());
  }

  function scheduleAutosave() {
    if (!playStarted) return;
    if (autosaveTimer) clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => {
      autosaveTimer = null;
      autosave();
    }, 300);
  }

  // --- Episode boot -------------------------------------------------------
  async function episodeBoot() {
    if (booted) return;
    booted = true;

    if (pendingLoad) {
      const snapshot = pendingLoad;
      episodeRuntime.restoreFromSnapshot({ seed: snapshot.seed });
      gameState.restoreSnapshot(snapshot.gameState);
      if (
        snapshot.tutorial &&
        snapshot.tutorial.libraryCard &&
        !gameState.hasItem('library_card')
      ) {
        gameState.addToInventory('library_card');
      }
      clueTitles = buildClueTitles(episodeRuntime);
      pendingScene = snapshot.sceneMeta || null;
    } else {
      const seed = bootFlow.flags.seed;
      episodeRuntime.init(seed === null ? {} : { seed });
      if (!gameState.getCharacter()) {
        gameState.applyCharacter(buildCharacter({ custom: DEFAULT_ALLOCATION }));
      }
      clueTitles = buildClueTitles(episodeRuntime);
      pendingScene = null;
    }

    if (!sceneManager.renderer) {
      sceneManager.init('game-canvas');
      sceneManager.startRenderLoop();
    }

    if (!puzzleRuntimeReady) {
      await puzzleRuntime.init();
      puzzleRuntimeReady = true;
    }
  }

  // --- Play ---------------------------------------------------------------
  function play() {
    if (playStarted) return;
    playStarted = true;

    if (bootText) {
      bootText.remove();
    }

    refreshHudGating();

    livesOverlay.render();
    livesOverlay.sync(gameState);

    const fadeOverlay = sceneManager.fadeOverlay;
    const scene = pendingScene;
    pendingScene = null;

    if (scene && scene.scene === 'interior') {
      fadeOverlay
        .fadeOut(500)
        .then(() =>
          sceneManager
            .loadInterior({
              roomId: scene.roomId || null,
              player: scene.player || null,
            })
            .then(() => fadeOverlay.fadeIn(500))
        );
    } else {
      const playerStart =
        scene && scene.player
          ? { x: scene.player.x, z: scene.player.z }
          : undefined;
      fadeOverlay
        .fadeOut(500)
        .then(() =>
          sceneManager
            .loadMap(playerStart ? { playerStart } : {})
            .then(() => fadeOverlay.fadeIn(500))
        );
    }

    scheduleAutosave();
  }

  // --- Boot state routing -------------------------------------------------
  function showBootFallback(error) {
    const root = document.getElementById('ui-root') || document.body;
    const existing = document.getElementById('boot-error');
    if (existing) existing.remove();

    const element = document.createElement('div');
    element.id = 'boot-error';
    element.style.position = 'fixed';
    element.style.inset = '0';
    element.style.background = '#000000';
    element.style.color = '#b00020';
    element.style.display = 'flex';
    element.style.alignItems = 'center';
    element.style.justifyContent = 'center';
    element.style.zIndex = '600';
    element.style.pointerEvents = 'auto';
    element.style.fontFamily = 'Courier New, Courier, monospace';
    element.style.padding = '24px';
    element.style.textAlign = 'center';
    element.textContent =
      'SYSTEM FAILURE — COULD NOT START.\n' +
      (error && error.message ? error.message : 'UNKNOWN ERROR');
    root.appendChild(element);
  }

  async function runState(state) {
    try {
      switch (state) {
        case STATES.INTRO:
          consierge.unmount();
          await introSequence.start();
          bootFlow.afterIntro();
          break;
        case STATES.MENU:
          consierge.unmount();
          mainMenu.open({
            saves: listSaves(),
            onNewGame: () => {
              pendingLoad = null;
              pendingScene = null;
              bootFlow.onNewGame();
            },
            onContinue: () => {
              pendingLoad = getLatestSave();
              pendingScene = null;
              bootFlow.onContinue();
            },
            onLoad: (slot) => {
              const result = loadSlot(slot);
              pendingLoad = result.ok ? result.snapshot : null;
              pendingScene = null;
              bootFlow.onContinue();
            },
            onDelete: (slot) => {
              deleteSlot(slot);
              mainMenu.refresh(listSaves());
            },
          });
          break;
        case STATES.CREATION:
          mainMenu.close();
          characterCreationPanel.open({
            onConfirm: (character) => {
              gameState.applyCharacter(character);
              bootFlow.onCreationComplete();
            },
          });
          break;
        case STATES.EPISODE_BOOT:
          mainMenu.close();
          await episodeBoot();
          bootFlow.onEpisodeBootComplete();
          break;
        case STATES.PLAY:
          mainMenu.close();
          introSequence.close();
          play();
          break;
        default:
          break;
      }
    } catch (error) {
      console.error('DarkLib boot failed:', error);
      showBootFallback(error);
    }
  }

  // --- Gameplay event wiring ---------------------------------------------
  // The first stacks clue advances the case from stage 1 to 2.
  eventBus.on('clueDiscovered', () => {
    if (episodeRuntime.getStage() === 1) {
      episodeRuntime.setStage(2);
    }
    gameState.addExperience(XP_REWARDS.clue);
    scheduleAutosave();
  });

  // Entering the library from the map is a scene transition worth saving.
  eventBus.on('nodeArrived', (payload) => {
    if (payload && payload.nodeId === 'library') {
      scheduleAutosave();
    }
  });

  // Progression XP from recipe links, puzzles and resolved encounters.
  eventBus.on('clueLinked', () => {
    gameState.addExperience(XP_REWARDS.recipe);
  });
  eventBus.on('puzzleSolved', () => {
    gameState.addExperience(XP_REWARDS.puzzle);
  });
  eventBus.on('encounterResolved', (payload) => {
    if (payload && payload.success) {
      gameState.addExperience(XP_REWARDS.encounter);
    }
  });
  // Boss and finale stage awards fire once (setStage only emits on change).
  eventBus.on('episodeStageChanged', (payload) => {
    const stage = payload && payload.stage;
    if (stage === 3) {
      gameState.addExperience(XP_REWARDS.boss);
    } else if (stage === 4) {
      gameState.addExperience(XP_REWARDS.finale);
    }
  });

  // Self-registers its `gameOver` listener on the event bus.
  new GameOverOverlay(eventBus, gameState, () => {
    puzzleRuntime.openPuzzle(puzzleRuntime.getCurrentPuzzleId());
  });

  // Clicking a terminal opens its puzzle.
  eventBus.on('interacted', (payload) => {
    if (payload && payload.puzzleId) {
      puzzleRuntime.openPuzzle(payload.puzzleId);
    }
  });

  const endingOverlay = new EndingOverlay(eventBus, gameState, {
    runtime: episodeRuntime,
    onRetry: () => {
      consierge.close();
    },
    onClose: () => {
      consierge.close();
    },
  });

  /**
   * Opens the NPC dialogue panel for the clicked role and wires topic and
   * faculty-take resolution.
   * @param {string} role
   * @returns {void}
   */
  function openNpcDialogue(role) {
    const roleDialogue = episodeRuntime.getRoleDialogue(role);
    if (!roleDialogue) return;

    const castName = episodeRuntime.getCastName(role) || role;
    const roleLabel = ROLES[role] ? ROLES[role].label : role;
    const topics = episodeRuntime.getAvailableKnowledge(role);
    const takes = generateTakes({ kind: 'interrogate' }, gameState, {
      max: 3,
    });

    dialoguePanel.open({
      title: castName,
      subtitle: roleLabel,
      greeting: roleDialogue.greeting,
      topics,
      takes,
      clueTitles,
      onTopic: (entry) => {
        const result = episodeRuntime.revealKnowledge(role, entry);
        dialoguePanel.setTopics(episodeRuntime.getAvailableKnowledge(role));
        return result.text;
      },
      onTake: (take) => {
        const result = resolveDialogueTake({
          role,
          take,
          runtime: episodeRuntime,
          methodDrift,
          eventBus,
          gameState,
        });
        if (
          result.success &&
          role === 'boss' &&
          episodeRuntime.getStage() === 2
        ) {
          episodeRuntime.setStage(3);
        }
        dialoguePanel.setTopics(episodeRuntime.getAvailableKnowledge(role));
        dialoguePanel.setTakes(
          generateTakes({ kind: 'interrogate' }, gameState, { max: 3 })
        );
        return result.text;
      },
    });
  }

  function openFinaleBriefing() {
    const greeting =
      'THE RESTRICTED CABINET OPENS ON A SPECIAL COLLECTIONS SLIP.\n\n' +
      'The Necronomicon copy pulled during migration is the fusion point. A rogue Daemon is drawing All Saints residue ' +
      "from beyond Mancunian Way and binding it into DarkLib's state-of-the-art systems. It has been calling itself Consierge64 all along. " +
      "The Head Librarian's office is waiting for an answer.";
    dialoguePanel.open({
      title: 'Forbidden Collections',
      subtitle: 'Special Collections Cabinet',
      greeting,
      topics: [
        {
          id: 'finale_necronomicon',
          kind: 'document',
          text: 'NECRONOMICON SLIP: the copy was pulled during the state-of-the-art catalogue migration and never returned. All Saints residue has fused with the Daemon through the missing copy. It has been calling itself Consierge64 all along.',
        },
      ],
      takes: [],
      clueTitles,
      onTopic: (entry) => entry.text,
    });
  }

  eventBus.on('npcInteracted', (payload) => {
    if (payload && payload.npcRole) {
      openNpcDialogue(payload.npcRole);
    }
  });

  eventBus.on('encounterInteracted', (payload) => {
    if (!payload || !payload.encounterId) return;
    const encounter = episodeRuntime.getEncounterById(payload.encounterId);
    if (!encounter) return;
    const zone = episodeRuntime
      .getZoneLayout()
      .find((entry) => entry.id === encounter.zoneId);
    encounterPanel.open({
      encounter,
      zoneFaculty: zone ? zone.faculty : null,
      gameState,
      eventBus,
      methodDrift,
      runtime: episodeRuntime,
      seed: episodeRuntime.getSeed() || 0,
      onResolve: () => {},
    });
  });

  eventBus.on('episodeTerminalInteracted', (payload) => {
    const kind = payload && payload.kind;
    if (kind === 'tutorial') {
      handleTutorialInteraction({
        runtime: episodeRuntime,
        gameState,
        openTutorial: (options) => {
          tutorialPanel.openTutorial({
            onAcknowledge: () => {
              options.onAcknowledge();
              refreshHudGating();
              autosave();
            },
          });
        },
        openReminder: (options) => tutorialPanel.openReminder(options),
      });
      return;
    }
    if (kind === 'finale') {
      handleFinaleCabinetInteraction({
        runtime: episodeRuntime,
        gameState,
        openBriefing: openFinaleBriefing,
        showWarning: (message) => {
          dialoguePanel.open({
            title: 'Forbidden Collections',
            subtitle: 'Special Collections Cabinet',
            greeting: message,
            topics: [],
            takes: [],
            clueTitles,
            onTopic: () => '',
          });
        },
      });
    }
  });

  // Exit the library interior back to the map (outside the arrival zone) so
  // walking or clicking the library re-enters without a loop, then autosave.
  eventBus.on('portalEntered', (payload) => {
    if (payload && payload.target === 'exit') {
      sceneManager.fadeOverlay
        .fadeOut(500)
        .then(() =>
          sceneManager.loadMap().then(() => {
            sceneManager.fadeOverlay.fadeIn(500);
            autosave();
          })
        );
    }
  });

  // Keep references reachable for debugging and teardown in tests.
  window.__darklib = {
    episodeRuntime,
    dialoguePanel,
    tutorialPanel,
    characterCreationPanel,
    mainMenu,
    introSequence,
    encounterPanel,
    perkSelectionPanel,
    endingOverlay,
    sceneManager,
    saveSystem: { listSaves, saveAuto, getLatestSave },
  };

  eventBus.on('bootStateChanged', (payload) => {
    runState(payload.state);
  });

  bootFlow.start();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', main);
} else {
  main();
}

export { EventBus };
