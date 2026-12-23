/**
 * Perks is the pure catalog of double-edged progression perks, each tied to a
 * Faculty: a boon (+1 effective Faculty) and a detractor (-1 effective
 * Faculty). It also carries the Tarot-style arcana metadata used by the
 * Consierge64 TAROT presentation. No DOM, no network.
 */
import { FACULTY_IDS } from '../mystery/Faculties.js';

export const TAROT_META = Object.freeze({
  statute: Object.freeze({
    numeral: 'I',
    arcana: 'THE LEDGER',
    gang: 'The Bylaws',
    turf: 'Registry / Reading Room',
  }),
  forensics: Object.freeze({
    numeral: 'II',
    arcana: 'THE MICROFILMER',
    gang: 'The Microfilmers',
    turf: 'Periodicals & Microfilm',
  }),
  auteur: Object.freeze({
    numeral: 'III',
    arcana: 'THE FIRST DRAFT',
    gang: 'The First Draft',
    turf: 'Drama & AV',
  }),
  deadpan: Object.freeze({
    numeral: 'IV',
    arcana: 'THE OVERDUE',
    gang: 'The Overdues',
    turf: 'Quiet Floor & Loans',
  }),
  bluntForce: Object.freeze({
    numeral: 'V',
    arcana: 'THE SHELVER',
    gang: 'The Shelvers',
    turf: 'Main Stacks',
  }),
  reception: Object.freeze({
    numeral: 'VI',
    arcana: 'THE HELPDESK',
    gang: 'The Helpdesk',
    turf: 'Reception / Entrance',
  }),
  paranoidSignal: Object.freeze({
    numeral: 'VII',
    arcana: 'THE SILENCE',
    gang: 'The Silence',
    turf: 'Forbidden Collections',
  }),
});

export const PERKS = Object.freeze([
  Object.freeze({
    id: 'statute_procedural',
    name: "The Ledger's Edge",
    facultyId: 'statute',
    boon: { facultyId: 'statute', delta: 1 },
    detractor: { facultyId: 'reception', delta: -1 },
    boonText: '+1 Statute',
    detractorText: '-1 Reception',
    description: 'Exact wording cuts through, but paperwork leaves no room for warmth.',
  }),
  Object.freeze({
    id: 'forensics_microfilm',
    name: 'Dust Sifter',
    facultyId: 'forensics',
    boon: { facultyId: 'forensics', delta: 1 },
    detractor: { facultyId: 'auteur', delta: -1 },
    boonText: '+1 Forensics',
    detractorText: '-1 Auteur',
    description: 'You read every frame, but the big picture blurs into microfilm dust.',
  }),
  Object.freeze({
    id: 'auteur_method',
    name: 'Method Actor',
    facultyId: 'auteur',
    boon: { facultyId: 'auteur', delta: 1 },
    detractor: { facultyId: 'deadpan', delta: -1 },
    boonText: '+1 Auteur',
    detractorText: '-1 Deadpan',
    description: 'You commit to the scene; logistics stop mattering.',
  }),
  Object.freeze({
    id: 'deadpan_overdue',
    name: 'Flat Pragmatist',
    facultyId: 'deadpan',
    boon: { facultyId: 'deadpan', delta: 1 },
    detractor: { facultyId: 'paranoidSignal', delta: -1 },
    boonText: '+1 Deadpan',
    detractorText: '-1 Paranoid Signal',
    description: 'You deflate everything, even the signals that are actually repeating.',
  }),
  Object.freeze({
    id: 'blunt_shelver',
    name: 'Trolley Charge',
    facultyId: 'bluntForce',
    boon: { facultyId: 'bluntForce', delta: 1 },
    detractor: { facultyId: 'statute', delta: -1 },
    boonText: '+1 Blunt Force',
    detractorText: '-1 Statute',
    description: 'You bowl through, leaving procedure in the wreckage.',
  }),
  Object.freeze({
    id: 'reception_bedside',
    name: 'Bedside Register',
    facultyId: 'reception',
    boon: { facultyId: 'reception', delta: 1 },
    detractor: { facultyId: 'forensics', delta: -1 },
    boonText: '+1 Reception',
    detractorText: '-1 Forensics',
    description: 'People confide in you; the receipts stop adding up.',
  }),
  Object.freeze({
    id: 'paranoid_static',
    name: 'Static Reader',
    facultyId: 'paranoidSignal',
    boon: { facultyId: 'paranoidSignal', delta: 1 },
    detractor: { facultyId: 'bluntForce', delta: -1 },
    boonText: '+1 Paranoid Signal',
    detractorText: '-1 Blunt Force',
    description: 'Every coincidence matters, and direct action feels like a lie.',
  }),
]);

const PERKS_BY_ID = new Map(PERKS.map((perk) => [perk.id, perk]));

/**
 * Returns a perk definition by id, or null.
 * @param {string} perkId
 * @returns {Object|null}
 */
export function getPerk(perkId) {
  return PERKS_BY_ID.get(perkId) || null;
}

/**
 * Returns the perk(s) whose boon targets the given faculty.
 * @param {string} facultyId
 * @returns {Array<Object>}
 */
export function getPerksForFaculty(facultyId) {
  return PERKS.filter((perk) => perk.facultyId === facultyId);
}

/**
 * Sums the boon/detractor deltas of a set of perk ids into a per-faculty map.
 * @param {string[]} perkIds
 * @returns {Object<string, number>}
 */
export function computeFacultyModifiers(perkIds = []) {
  const modifiers = Object.fromEntries(FACULTY_IDS.map((id) => [id, 0]));
  for (const perkId of perkIds || []) {
    const perk = getPerk(perkId);
    if (!perk) continue;
    if (perk.boon && FACULTY_IDS.includes(perk.boon.facultyId)) {
      modifiers[perk.boon.facultyId] += perk.boon.delta || 0;
    }
    if (perk.detractor && FACULTY_IDS.includes(perk.detractor.facultyId)) {
      modifiers[perk.detractor.facultyId] += perk.detractor.delta || 0;
    }
  }
  return modifiers;
}

/**
 * Validates a set of perk ids: every id must be a known perk id.
 * @param {string[]} perkIds
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validatePerkIds(perkIds = []) {
  const errors = [];
  for (const perkId of perkIds || []) {
    if (!PERKS_BY_ID.has(perkId)) {
      errors.push(`Unknown perk id: ${perkId}`);
    }
  }
  return { valid: errors.length === 0, errors };
}

export default {
  TAROT_META,
  PERKS,
  getPerk,
  getPerksForFaculty,
  computeFacultyModifiers,
  validatePerkIds,
};
