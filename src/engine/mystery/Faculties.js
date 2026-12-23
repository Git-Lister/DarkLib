/**
 * Faculty, department, gang and daemon constants for the DarkLib mystery
 * layer. These values mirror the Mystery Bible and contain no game logic.
 */

export const FACULTY_IDS = [
  'statute',
  'forensics',
  'auteur',
  'deadpan',
  'bluntForce',
  'reception',
  'paranoidSignal',
];

export const FACULTIES = {
  statute: {
    id: 'statute',
    name: 'Statute',
    department: 'Ledger',
    gang: 'The Bylaws',
    turf: 'Registry / Reading Room',
    role: 'Procedure, records, exact wording, official access',
    risk: 'Stonewalled by chaos; misses subtext',
  },
  forensics: {
    id: 'forensics',
    name: 'Forensics',
    department: 'Ledger',
    gang: 'The Microfilmers',
    turf: 'Periodicals & Microfilm Basement',
    role: 'Cross-reference, document audit, anomalies',
    risk: 'Slow; misses motive',
  },
  auteur: {
    id: 'auteur',
    name: 'Auteur',
    department: 'Soundstage',
    gang: 'The First Draft',
    turf: 'Drama / AV Room',
    role: 'Theatrical bluff, framing, grand accusations',
    risk: 'Overplays; false certainty, red herrings',
  },
  deadpan: {
    id: 'deadpan',
    name: 'Deadpan',
    department: 'Soundstage',
    gang: 'The Overdues',
    turf: 'Loans Desk / Quiet Floor',
    role: 'Deflation, logistics, negotiation',
    risk: 'Kills rapport; ignores uncanny signals',
  },
  bluntForce: {
    id: 'bluntForce',
    name: 'Blunt Force',
    department: 'Soundstage',
    gang: 'The Shelvers',
    turf: 'Main Stacks',
    role: 'Confrontation, physical search, forcing',
    risk: 'Ignites hostility; breaks procedure',
  },
  reception: {
    id: 'reception',
    name: 'Reception',
    department: 'Receiver',
    gang: 'The Helpdesk',
    turf: 'Reception / Entrance',
    role: 'Trust, emotional subtext, soft disclosures',
    risk: 'Trust can be exploited; misses hard evidence',
  },
  paranoidSignal: {
    id: 'paranoidSignal',
    name: 'Paranoid Signal',
    department: 'Receiver',
    gang: 'The Silence',
    turf: 'All Saints Restricted Archive',
    role: 'Pattern spotting, hyperclues, anomalies',
    risk: 'Conspiracy spirals; false leads',
  },
};

export const DEPARTMENTS = {
  ledger: ['statute', 'forensics'],
  soundstage: ['auteur', 'deadpan', 'bluntForce'],
  receiver: ['reception', 'paranoidSignal'],
};

export const DAEMON = {
  id: 'consierge64',
  name: 'Consierge64',
  department: 'The Daemon',
};

export const FACULTY_NAMES = Object.fromEntries(
  FACULTY_IDS.map((id) => [id, FACULTIES[id].name])
);
