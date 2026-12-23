import { describe, it, expect } from 'vitest';
import {
  NEAR_DISTANCE,
  FAR_DISTANCE,
  computeAffordanceState,
  isNearInteractable,
  isWithinAffordanceRange,
  resolveInteractable,
} from '../src/engine/interact/InteractAffordance.js';

describe('InteractAffordance', () => {
  it('exposes the near and far distance thresholds', () => {
    expect(NEAR_DISTANCE).toBe(2.4);
    expect(FAR_DISTANCE).toBe(3.2);
    expect(isNearInteractable(2.4)).toBe(true);
    expect(isNearInteractable(2.41)).toBe(false);
    expect(isNearInteractable(Infinity)).toBe(false);
    expect(isWithinAffordanceRange(3.19)).toBe(true);
    expect(isWithinAffordanceRange(3.2)).toBe(false);
  });

  it('returns pointer cursor, hover highlight and strong marker when hovered', () => {
    const state = computeAffordanceState({
      distance: 9,
      hovered: true,
      bobPhase: 1.3,
    });
    expect(state.cursor).toBe('pointer');
    expect(state.highlightIntensity).toBeCloseTo(0.18, 5);
    expect(state.markerVisible).toBe(true);
    expect(state.markerOpacity).toBeCloseTo(0.55, 5);
    expect(state.bobPhase).toBe(1.3);
  });

  it('shows a subtle marker without pointer cursor when near', () => {
    const state = computeAffordanceState({ distance: 1.5, hovered: false });
    expect(state.cursor).toBe('');
    expect(state.markerVisible).toBe(true);
    expect(state.markerOpacity).toBeCloseTo(0.35, 5);
    expect(state.highlightIntensity).toBeGreaterThan(0);
    expect(state.highlightIntensity).toBeLessThan(0.18);
    expect(state.bobPhase).toBe(0);
  });

  it('hides the marker and cursor when far', () => {
    const state = computeAffordanceState({ distance: 5, hovered: false });
    expect(state.cursor).toBe('');
    expect(state.highlightIntensity).toBe(0);
    expect(state.markerVisible).toBe(false);
    expect(state.markerOpacity).toBe(0);
  });

  it('fades marker opacity smoothly between near and far thresholds', () => {
    const atNear = computeAffordanceState({
      distance: NEAR_DISTANCE,
      hovered: false,
    });
    expect(atNear.markerVisible).toBe(true);
    expect(atNear.markerOpacity).toBeCloseTo(0.35, 5);

    const midpoint = computeAffordanceState({
      distance: (NEAR_DISTANCE + FAR_DISTANCE) / 2,
      hovered: false,
    });
    expect(midpoint.markerOpacity).toBeGreaterThan(0);
    expect(midpoint.markerOpacity).toBeLessThan(0.35);

    const atFar = computeAffordanceState({
      distance: FAR_DISTANCE,
      hovered: false,
    });
    expect(atFar.markerVisible).toBe(false);
    expect(atFar.markerOpacity).toBe(0);
  });

  it('handles missing or invalid distance as far away', () => {
    const state = computeAffordanceState({});
    expect(state.markerVisible).toBe(false);
    expect(state.markerOpacity).toBe(0);
    expect(state.cursor).toBe('');
    expect(state.highlightIntensity).toBe(0);
  });

  it('resolves an interactable marker by climbing ancestors', () => {
    const root = { name: 'root', userData: { isInteractable: true } };
    const child = { name: 'child', userData: {}, parent: root };
    const grandchild = { name: 'grandchild', userData: {}, parent: child };

    expect(resolveInteractable(grandchild)).toBe(root);
    expect(resolveInteractable(child)).toBe(root);
  });

  it('resolves each supported interactable flag on the object itself', () => {
    const flags = [
      'isDoor',
      'isTerminal',
      'isInteractable',
      'isNpc',
      'isEpisodeTerminal',
      'isFinale',
    ];
    for (const flag of flags) {
      const object = { userData: { [flag]: true } };
      expect(resolveInteractable(object)).toBe(object);
    }
  });

  it('returns null for non-interactables, outlines and affordance markers', () => {
    const plainParent = { userData: {} };
    const plain = { userData: {}, parent: plainParent };
    expect(resolveInteractable(plain)).toBeNull();

    const interactableRoot = { userData: { isDoor: true } };
    const outline = { userData: { isOutline: true }, parent: interactableRoot };
    expect(resolveInteractable(outline)).toBeNull();

    const marker = {
      userData: { isAffordanceMarker: true },
      parent: interactableRoot,
    };
    expect(resolveInteractable(marker)).toBeNull();
    expect(resolveInteractable(null)).toBeNull();
  });
});
