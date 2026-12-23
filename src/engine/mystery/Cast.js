/**
 * Role stand-ins only — no source-cast names are used.
 * Cast members fill semantic roles per episode shuffle; the Head Librarian is
 * the fixed boss and never shuffles.
 */

export const CAST_IDS = [
  'dutyOfficer',
  'facilitiesManager',
  'writerInResidence',
  'registrarBursar',
  'headLibrarian',
];

export const CAST = {
  dutyOfficer: {
    id: 'dutyOfficer',
    name: 'Duty Officer',
    facultyLean: 'bluntForce',
  },
  facilitiesManager: {
    id: 'facilitiesManager',
    name: 'Facilities Manager',
    facultyLean: 'deadpan',
  },
  writerInResidence: {
    id: 'writerInResidence',
    name: 'Writer-in-Residence',
    facultyLean: 'auteur',
  },
  registrarBursar: {
    id: 'registrarBursar',
    name: 'Registrar / Bursar',
    facultyLean: 'statute',
  },
  headLibrarian: {
    id: 'headLibrarian',
    name: 'Head Librarian',
    facultyLean: 'statute',
    fixedRole: 'boss',
  },
};

export const SHUFFLABLE_CAST_IDS = CAST_IDS.filter((id) => !CAST[id].fixedRole);

export const PLAYER_CAST_ID = 'player';
