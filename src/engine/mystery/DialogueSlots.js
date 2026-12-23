/**
 * Mad-lib dialogue slot utilities. Pure string helpers with no side effects.
 */
import { CAST } from './Cast.js';

const SLOT_PATTERN = /\{([^{}]+)\}/g;

/**
 * Returns slot names found in a template, in order of appearance.
 * @param {string} template
 * @returns {string[]}
 */
export function listSlots(template) {
  if (typeof template !== 'string') return [];
  const names = [];
  for (const match of template.matchAll(SLOT_PATTERN)) {
    names.push(match[1]);
  }
  return names;
}

/**
 * Replaces `{name}` slots with provided values. Missing slots remain literal
 * and non-string values are coerced to strings.
 * @param {string} template
 * @param {Object<string, any>} slots
 * @returns {string}
 */
export function fillTemplate(template, slots = {}) {
  if (typeof template !== 'string') return template;
  const bag = slots || {};
  return template.replace(SLOT_PATTERN, (match, name) => {
    if (!Object.prototype.hasOwnProperty.call(bag, name)) return match;
    const value = bag[name];
    if (value === undefined) return match;
    return String(value);
  });
}

/**
 * Builds a reusable slot bag from an EpisodeInstance, mapping role cast ids to
 * cast display names.
 * @param {Object} episodeInstance
 * @returns {Object<string, string>}
 */
export function buildSlotBag(episodeInstance = {}) {
  const instance = episodeInstance || {};
  const def = instance.def || {};
  const cast = instance.cast || {};
  const bag = {
    player: 'New Starter',
    daemonName: 'Consierge64',
    episodeId: instance.episodeId ?? def.id ?? '',
    episodeTitle: def.title ?? instance.episodeTitle ?? instance.title ?? '',
  };

  for (const role of ['boss', 'rival', 'witness', 'culprit', 'redHerring']) {
    const castId = cast[role];
    if (castId && CAST[castId]) {
      bag[role] = CAST[castId].name;
    } else {
      bag[role] = castId ?? '';
    }
  }

  return bag;
}
