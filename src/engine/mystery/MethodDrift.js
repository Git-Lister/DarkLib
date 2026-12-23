/**
 * MethodDrift turns repeated Faculty use into progression: every threshold
 * number of uses raises a Faculty by +1, or logs a caricature overreach at
 * the maximum value.
 */
import { FACULTY_IDS } from './Faculties.js';

export const DRIFT_THRESHOLD = 3;

export class MethodDrift {
  constructor(eventBus, gameState) {
    this.eventBus = eventBus;
    this.gameState = gameState;
  }

  recordFacultyUse(facultyId, { success = true } = {}) {
    void success;
    if (!FACULTY_IDS.includes(facultyId)) {
      return { changed: false, error: 'UNKNOWN_FACULTY' };
    }

    const value = this.gameState.getFaculty(facultyId);
    const drift = this.gameState.getFacultyDrift(facultyId) + 1;

    if (drift >= DRIFT_THRESHOLD) {
      this.gameState.setFacultyDrift(facultyId, 0);
      if (value < 3) {
        this.gameState.adjustFaculty(facultyId, 1);
        if (this.eventBus) {
          this.eventBus.emit('facultyDrift', {
            facultyId,
            driftPoints: 0,
            facultyValue: value + 1,
            raised: true,
            caricature: false,
          });
        }
        return {
          changed: true,
          facultyValue: value + 1,
          driftPoints: 0,
          raised: true,
          caricature: false,
        };
      }

      if (this.eventBus) {
        this.eventBus.emit('facultyCaricature', { facultyId });
      }
      this.gameState.logBadTake({
        facultyId,
        reason: 'CARICATURE_OVERREACH',
        context: 'method_drift',
      });
      if (this.eventBus) {
        this.eventBus.emit('facultyDrift', {
          facultyId,
          driftPoints: 0,
          facultyValue: value,
          raised: false,
          caricature: true,
        });
      }
      return {
        changed: false,
        facultyValue: value,
        driftPoints: 0,
        raised: false,
        caricature: true,
      };
    }

    this.gameState.setFacultyDrift(facultyId, drift);
    if (this.eventBus) {
      this.eventBus.emit('facultyDrift', {
        facultyId,
        driftPoints: drift,
        facultyValue: value,
        raised: false,
        caricature: false,
      });
    }
    return {
      changed: false,
      facultyValue: value,
      driftPoints: drift,
      raised: false,
      caricature: false,
    };
  }

  applyCalibration(facultyId) {
    return this.gameState.spendCalibration(facultyId);
  }
}

export default MethodDrift;
