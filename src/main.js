import EventBus from './engine/events/EventBus.js';
import SceneManager from './engine/scenes/SceneManager.js';
import GameState from './engine/state/GameState.js';
import TypewriterIntro from './engine/ui/TypewriterIntro.js';
import PuzzleRuntime from './engine/puzzle-runtime/PuzzleRuntime.js';
import LivesOverlay from './engine/ui/LivesOverlay.js';
import GameOverOverlay from './engine/ui/GameOverOverlay.js';
import Consierge64 from './engine/ui/Consierge64.js';
import DialoguePanel from './engine/ui/DialoguePanel.js';
import TutorialPanel from './engine/ui/TutorialPanel.js';
import CharacterCreationPanel from './engine/ui/CharacterCreationPanel.js';
import EndingOverlay from './engine/ui/EndingOverlay.js';
import EpisodeRuntime from './engine/episode/EpisodeRuntime.js';
import { resolveDialogueTake } from './engine/episode/DialogueFlow.js';
import { handleTutorialInteraction } from './engine/episode/TutorialFlow.js';
import { handleFinaleCabinetInteraction } from './engine/episode/FinaleFlow.js';
import {
  DEFAULT_ALLOCATION,
  buildCharacter,
} from './engine/creation/CharacterCreation.js';
import { MethodDrift } from './engine/mystery/MethodDrift.js';
import { generateTakes } from './engine/mystery/Dialectic.js';
import { ROLES } from './engine/mystery/Roles.js';
import RemoteReporter from './reports/RemoteReporter.js';
import { intro } from './campaigns/darkplace/narrative/intro.js';

const eventBus = new EventBus();
const gameState = new GameState(eventBus);

const consierge = new Consierge64(eventBus, gameState);
consierge.mount();

// Forward game events to the local reporting endpoint.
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
  if (bootText) {
    bootText.textContent = 'Scaffold ready.';
  }

  const episodeRuntime = new EpisodeRuntime(eventBus, gameState);
  episodeRuntime.init();
  consierge.setRuntime(episodeRuntime);

  const methodDrift = new MethodDrift(eventBus, gameState);
  const dialoguePanel = new DialoguePanel(eventBus);
  const tutorialPanel = new TutorialPanel();
  const characterCreationPanel = new CharacterCreationPanel();
  const clueTitles = buildClueTitles(episodeRuntime);

  // Stacks progress: the first stacks clue advances the case from stage 1 to 2.
  eventBus.on('clueDiscovered', () => {
    if (episodeRuntime.getStage() === 1) {
      episodeRuntime.setStage(2);
    }
  });

  const sceneManager = new SceneManager(eventBus, gameState);
  sceneManager.init('game-canvas');
  sceneManager.startRenderLoop();

  const puzzleRuntime = new PuzzleRuntime(eventBus, gameState);
  await puzzleRuntime.init();

  const livesOverlay = new LivesOverlay(eventBus);
  livesOverlay.render();

  // Show new-starter character creation once on startup unless skipped by
  // URL (?skipCreation=1). The tutorial desk still gates on stage 0/card.
  function shouldSkipCharacterCreation() {
    const search =
      typeof window !== 'undefined' && window.location
        ? window.location.search
        : '';
    if (!search) return false;
    try {
      return (
        new globalThis.URLSearchParams(search).get('skipCreation') === '1'
      );
    } catch {
      return false;
    }
  }

  if (gameState.getCharacter() === null) {
    if (shouldSkipCharacterCreation()) {
      const defaultCharacter = buildCharacter({ custom: DEFAULT_ALLOCATION });
      if (defaultCharacter) {
        gameState.applyCharacter(defaultCharacter);
      }
    } else {
      characterCreationPanel.open({
        onConfirm: (character) => {
          gameState.applyCharacter(character);
        },
      });
    }
  }

  // Self-registers its `gameOver` listener on the event bus.
  new GameOverOverlay(eventBus, gameState, () => {
    puzzleRuntime.openPuzzle(puzzleRuntime.getCurrentPuzzleId());
  });

  // Clicking the terminal in the entrance room opens its puzzle.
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
        if (result.success && role === 'boss' && episodeRuntime.getStage() === 2) {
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
      'from beyond Mancunian Way and binding it into DarkLib\'s state-of-the-art systems. It has been calling itself Consierge64 all along. ' +
      'The Head Librarian\'s office is waiting for an answer.';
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

  eventBus.on('episodeTerminalInteracted', (payload) => {
    const kind = payload && payload.kind;
    if (kind === 'tutorial') {
      handleTutorialInteraction({
        runtime: episodeRuntime,
        gameState,
        openTutorial: (options) => tutorialPanel.openTutorial(options),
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

  const fadeOverlay = sceneManager.fadeOverlay;
  const typewriter = new TypewriterIntro(eventBus);

  typewriter.start(intro).then(() => {
    const bootText = document.querySelector('p');
    if (bootText) {
      bootText.remove();
    }
    fadeOverlay.fadeOut(500).then(() => {
      eventBus.emit('sceneChanged', 'map');

      return sceneManager.loadMap().then(() => fadeOverlay.fadeIn(500));
    });
  });

  // Exit the library interior back to the map outside the library arrival
  // zone so walking or clicking the library re-enters without a loop.
  eventBus.on('portalEntered', (payload) => {
    if (payload && payload.target === 'exit') {
      fadeOverlay.fadeOut(500).then(() => {
        return sceneManager
          .loadMap()
          .then(() => fadeOverlay.fadeIn(500));
      });
    }
  });

  // Keep references reachable for debugging and teardown in tests.
  window.__darklib = {
    episodeRuntime,
    dialoguePanel,
    tutorialPanel,
    characterCreationPanel,
    endingOverlay,
  };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', main);
} else {
  main();
}

export { EventBus };
