import { describe, it, expect } from 'vitest';
import {
  FACULTY_IDS,
  FACULTIES,
  DEPARTMENTS,
  DAEMON,
  FACULTY_NAMES,
} from '../src/engine/mystery/Faculties.js';

describe('Faculties constants', () => {
  it('exports the seven canonical faculty ids', () => {
    expect(FACULTY_IDS).toEqual([
      'statute',
      'forensics',
      'auteur',
      'deadpan',
      'bluntForce',
      'reception',
      'paranoidSignal',
    ]);
    expect(Object.keys(FACULTIES)).toHaveLength(7);
  });

  it('provides names, departments and gangs for every faculty', () => {
    for (const id of FACULTY_IDS) {
      const faculty = FACULTIES[id];
      expect(faculty).toBeDefined();
      expect(faculty.id).toBe(id);
      expect(typeof faculty.name).toBe('string');
      expect(faculty.name.length).toBeGreaterThan(0);
      expect(typeof faculty.department).toBe('string');
      expect(faculty.department.length).toBeGreaterThan(0);
      expect(typeof faculty.gang).toBe('string');
      expect(faculty.gang.length).toBeGreaterThan(0);
      expect(typeof faculty.turf).toBe('string');
      expect(typeof faculty.role).toBe('string');
      expect(typeof faculty.risk).toBe('string');
      expect(FACULTY_NAMES[id]).toBe(faculty.name);
    }
  });

  it('maps departments to their faculties', () => {
    expect(DEPARTMENTS.ledger).toEqual(['statute', 'forensics']);
    expect(DEPARTMENTS.soundstage).toEqual(['auteur', 'deadpan', 'bluntForce']);
    expect(DEPARTMENTS.receiver).toEqual(['reception', 'paranoidSignal']);
  });

  it('defines the Consierge64 daemon exactly', () => {
    expect(DAEMON).toEqual({
      id: 'consierge64',
      name: 'Consierge64',
      department: 'The Daemon',
    });
  });
});
