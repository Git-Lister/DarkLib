import * as THREE from 'three';
import { describe, it, expect, vi } from 'vitest';
import EventBus from '../src/engine/events/EventBus.js';
import GameState from '../src/engine/state/GameState.js';
import PlayerController from '../src/engine/player/PlayerController.js';
import { resolveInteractable } from '../src/engine/interact/InteractAffordance.js';

const LIBRARY_ZONE = {
  nodeId: 'library',
  minX: -3,
  maxX: 3,
  minZ: 5.8,
  maxZ: 7.6,
  resetBox: { minX: -4.5, maxX: 4.5, minZ: 4.3, maxZ: 9.1 },
};

function makeController() {
  const eventBus = new EventBus();
  const arrived = vi.fn();
  eventBus.on('nodeArrived', arrived);
  const gameState = new GameState(eventBus);
  const controller = new PlayerController();
  controller.eventBus = eventBus;
  controller.gameState = gameState;
  controller.player = new THREE.Object3D();
  controller.arrivalZones = [{ ...LIBRARY_ZONE, inside: false, armed: false }];
  return { controller, eventBus, gameState, arrived };
}

describe('Map re-entry state', () => {
  it('resetArrivalZones re-arms the library zone outside the reset box', () => {
    const { controller, arrived } = makeController();
    controller.player.position.set(0, 0, 10.5);
    controller.arrivalZones[0].inside = true;
    controller.arrivalZones[0].armed = false;

    controller.resetArrivalZones();

    expect(controller.arrivalZones[0].inside).toBe(false);
    expect(controller.arrivalZones[0].armed).toBe(true);

    controller.player.position.set(0, 0, 6.6);
    controller._updateArrivalZones();
    expect(arrived).toHaveBeenCalledTimes(1);
    expect(arrived).toHaveBeenCalledWith({ nodeId: 'library' });

    controller._updateArrivalZones();
    expect(arrived).toHaveBeenCalledTimes(1);
  });

  it('resetArrivalZones does not instantly re-fire when spawned inside the trigger', () => {
    const { controller, arrived } = makeController();
    controller.player.position.set(0, 0, 7.4);
    controller.arrivalZones[0].inside = false;
    controller.arrivalZones[0].armed = true;

    controller.resetArrivalZones();

    expect(controller.arrivalZones[0].inside).toBe(true);
    expect(controller.arrivalZones[0].armed).toBe(false);
    controller._updateArrivalZones();
    expect(arrived).not.toHaveBeenCalled();
  });

  it('map entrance interactable resolves through building descendants', () => {
    const root = {
      userData: { isMapEntrance: true, mapNodeId: 'library' },
    };
    const mesh = { userData: {}, parent: root };
    expect(resolveInteractable(mesh)).toBe(root);
  });
});
