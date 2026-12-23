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

    return {
      message,
      usedClueIds: [],
      mode: 'DETERMINISTIC',
    };
  }
}

export default TerminalDaemon;
