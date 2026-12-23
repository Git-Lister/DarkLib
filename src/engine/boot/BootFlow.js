/**
 * BootFlow is the meta-layer state machine above episodes. It owns the five
 * boot states (INTRO -> MENU -> CREATION -> EPISODE_BOOT -> PLAY), parses URL
 * skip flags, and guarantees single-fire transitions so no state (or its UI
 * mount) can be entered twice and cause the load/reload flicker.
 *
 * This module is pure: no DOM, no Three.js, no network. Tests can drive every
 * transition synchronously.
 */

export const STATES = Object.freeze({
  INTRO: 'intro',
  MENU: 'menu',
  CREATION: 'creation',
  EPISODE_BOOT: 'episode_boot',
  PLAY: 'play',
});

/**
 * Parses the boot skip/seed flags out of a query string.
 * @param {string} urlSearch
 * @returns {{ skipIntro: boolean, skipCreation: boolean, skipMenu: boolean, seed: number|null }}
 */
export function parseBootFlags(urlSearch = '') {
  const flags = {
    skipIntro: false,
    skipCreation: false,
    skipMenu: false,
    seed: null,
  };

  let params;
  try {
    params = new globalThis.URLSearchParams(urlSearch || '');
  } catch {
    return flags;
  }

  flags.skipIntro = params.get('skipIntro') === '1';
  flags.skipCreation = params.get('skipCreation') === '1';
  flags.skipMenu = params.get('skipMenu') === '1';

  const rawSeed = params.get('seed');
  if (rawSeed !== null && rawSeed.trim() !== '' && /^-?\d+$/.test(rawSeed.trim())) {
    const parsed = Number(rawSeed.trim());
    if (Number.isInteger(parsed)) {
      flags.seed = parsed;
    }
  }

  return flags;
}

export class BootFlow {
  /**
   * @param {{
   *   urlSearch?: string,
   *   eventBus?: import('../events/EventBus.js').default|null,
   *   onChange?: ((state: string) => void)|null
   * }} [options]
   */
  constructor({ urlSearch = '', eventBus = null, onChange = null } = {}) {
    this.flags = parseBootFlags(urlSearch);
    this.eventBus = eventBus;
    this.onChange = onChange;
    /** @type {string|null} */
    this.state = null;
  }

  /** @returns {string|null} */
  getState() {
    return this.state;
  }

  /** @returns {{ skipIntro: boolean, skipCreation: boolean, skipMenu: boolean, seed: number|null }} */
  getFlags() {
    return { ...this.flags };
  }

  /**
   * Sets the boot state and notifies observers exactly once per change.
   * Re-setting the current state is a no-op (idempotent).
   * @param {string} state
   * @returns {string}
   */
  setState(state) {
    if (this.state === state) {
      return this.state;
    }
    this.state = state;
    if (this.eventBus) {
      this.eventBus.emit('bootStateChanged', { state });
    }
    if (typeof this.onChange === 'function') {
      this.onChange(state);
    }
    return this.state;
  }

  /**
   * Begin the boot sequence. Respects the URL skip flags so the game can jump
   * straight past intro/menu into creation, episode boot or play.
   * @returns {string}
   */
  start() {
    if (this.flags.skipMenu) {
      if (this.flags.skipCreation) {
        return this.setState(STATES.EPISODE_BOOT);
      }
      return this.setState(STATES.CREATION);
    }
    if (this.flags.skipIntro) {
      return this.setState(STATES.MENU);
    }
    return this.setState(STATES.INTRO);
  }

  /**
   * Intro finished -> Main Menu.
   * @returns {string}
   */
  afterIntro() {
    return this._transition(STATES.INTRO, STATES.MENU);
  }

  /**
   * New Game chosen -> Character Creation, unless creation is skipped.
   * @returns {string}
   */
  onNewGame() {
    if (this.flags.skipCreation) {
      return this._transition(null, STATES.EPISODE_BOOT);
    }
    return this._transition(STATES.MENU, STATES.CREATION);
  }

  /**
   * Continue / Load chosen -> Episode Boot (restore).
   * @returns {string}
   */
  onContinue() {
    return this._transition(STATES.MENU, STATES.EPISODE_BOOT);
  }

  /**
   * Character creation confirmed/skipped -> Episode Boot.
   * @returns {string}
   */
  onCreationComplete() {
    return this._transition(STATES.CREATION, STATES.EPISODE_BOOT);
  }

  /**
   * Episode boot finished hydrating -> Play.
   * @returns {string}
   */
  onEpisodeBootComplete() {
    return this._transition(STATES.EPISODE_BOOT, STATES.PLAY);
  }

  /**
   * Single-fire transition: only fires when currently in the expected state
   * (or `from` is null for a state whose entry point is ambiguous). If the
   * target is already active, nothing happens.
   * @param {string|null} from
   * @param {string} to
   * @returns {string}
   */
  _transition(from, to) {
    if (this.state === to) {
      return this.state;
    }
    if (from !== null && this.state !== from) {
      return this.state;
    }
    return this.setState(to);
  }
}

export default BootFlow;
