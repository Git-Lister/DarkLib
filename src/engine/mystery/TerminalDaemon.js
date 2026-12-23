/**
 * TerminalDaemon contract for Consierge64 terminal queries. Implementations
 * must stay archive-only; the deterministic daemon is fully offline.
 */

export class TerminalDaemon {
  async query(request) {
    throw new Error('not implemented');
  }
}

export class DeterministicTerminalDaemon extends TerminalDaemon {
  async query(request = {}) {
    const fallbackText =
      request && typeof request.fallbackText === 'string' ? request.fallbackText : '';
    const message =
      fallbackText ||
      'CONSIERGE64 // ARCHIVE-ONLY MODE. Daemon uplink unavailable; consult the Archive and case board.';

    const response = {
      message,
      usedClueIds: [],
      mode: 'DETERMINISTIC',
    };

    if (request && request.bias) {
      const toneFaculty = request.bias.toneFaculty || null;
      response.biasTone = toneFaculty;
      if (request.includeBiasTone === true && toneFaculty) {
        response.message = `[${String(toneFaculty).toUpperCase()}] ${message}`;
      }
    }

    return response;
  }
}

export default TerminalDaemon;
