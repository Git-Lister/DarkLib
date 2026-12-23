/**
 * IntroSequence renders the meta-layer opening: a full-screen dark, monospace
 * institutional typewriter card (sardonic Marenghi / Twilight Zone pastiche).
 * It is the only intro shown before the Main Menu — the old TypewriterIntro
 * boot text is no longer used for the opening — and it always removes its DOM
 * cleanly, leaving no Consierge64 HUD visible behind it.
 */

export const INTRO_SCRIPT = [
  'Manchester. The year is 19\u259a0 \u2014 or perhaps 20\u259e0. The records are a little unclear.',
  'When they tore down the old All Saints Library beyond the Mancunian Way, nobody thought to ask what was buried underneath.',
  'Now DarkLib stands in its place: state-of-the-art, fully networked, and only slightly haunted.',
  'Something ancient has learned to read a card catalogue.',
  'Who has DarkLib ensnared today?',
];

const INTRO_STYLES = `
.intro-sequence {
  position: fixed;
  inset: 0;
  background: #05070a;
  color: #9fb6a0;
  z-index: 500;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  font-family: 'Courier New', Courier, monospace;
}
.intro-sequence-inner {
  max-width: min(92vw, 720px);
  padding: 40px 32px;
  text-align: left;
  white-space: pre-wrap;
  line-height: 1.7;
  font-size: 16px;
}
.intro-sequence-cursor {
  color: #c8b04a;
}
.intro-sequence-footer {
  position: absolute;
  bottom: 28px;
  left: 0;
  right: 0;
  text-align: center;
  color: #4a5a4a;
  font-size: 12px;
  letter-spacing: 2px;
  text-transform: uppercase;
}
.intro-sequence-skip {
  position: absolute;
  top: 20px;
  right: 20px;
  background: transparent;
  border: 1px solid #2a3a2f;
  color: #c8b04a;
  font-family: 'Courier New', Courier, monospace;
  padding: 6px 12px;
  cursor: pointer;
  letter-spacing: 1px;
}
`;

export default class IntroSequence {
  constructor() {
    /** @type {HTMLElement|null} */
    this.element = null;
    /** @type {HTMLElement|null} */
    this.textEl = null;
    /** @type {number|null} */
    this.timer = null;
    /** @type {Function|null} */
    this.resolveFn = null;
    /** @type {Promise<void>|null} */
    this.promise = null;
    /** @type {string} */
    this.fullText = INTRO_SCRIPT.join('\n\n');
    /** @type {Function|null} */
    this.boundSkip = null;
    /** @type {Function|null} */
    this.boundKeyDown = null;
  }

  /**
   * Renders the intro and types out the script. Resolves when it completes or
   * is skipped (click, Enter, Space, ESC or the SKIP button).
   * @param {{ interval?: number }} [options]
   * @returns {Promise<void>}
   */
  start(options = {}) {
    const interval = options.interval ?? 24;

    this.close();

    this._injectStyles();
    const root = document.getElementById('ui-root') || document.body;

    const element = document.createElement('div');
    element.className = 'intro-sequence';
    const inner = document.createElement('div');
    inner.className = 'intro-sequence-inner';
    const textEl = document.createElement('span');
    inner.appendChild(textEl);
    inner.appendChild(document.createTextNode(''));
    const cursor = document.createElement('span');
    cursor.className = 'intro-sequence-cursor';
    cursor.textContent = '▌';
    inner.appendChild(cursor);
    element.appendChild(inner);

    const skip = document.createElement('button');
    skip.type = 'button';
    skip.className = 'intro-sequence-skip';
    skip.textContent = 'SKIP ▸';
    element.appendChild(skip);

    const footer = document.createElement('div');
    footer.className = 'intro-sequence-footer';
    footer.textContent = 'CLICK / ENTER / ESC TO ADVANCE';
    element.appendChild(footer);

    root.appendChild(element);

    this.element = element;
    this.textEl = textEl;

    this.boundSkip = () => this.skip();
    this.boundKeyDown = (event) => {
      const key = event.key;
      if (key === 'Enter' || key === ' ' || key === 'Escape' || key === 'Esc') {
        if (event.preventDefault) event.preventDefault();
        this.skip();
      }
    };

    element.addEventListener('click', this.boundSkip);
    skip.addEventListener('click', (event) => {
      if (event.stopPropagation) event.stopPropagation();
      this.skip();
    });
    document.addEventListener('keydown', this.boundKeyDown, true);

    this.promise = new Promise((resolve) => {
      this.resolveFn = resolve;
    });

    this._type(interval);

    return this.promise;
  }

  _type(interval) {
    let i = 0;
    const step = () => {
      if (this.element === null) {
        return;
      }
      if (i >= this.fullText.length) {
        this._complete();
        return;
      }
      if (this.textEl) {
        this.textEl.textContent = this.fullText.slice(0, i + 1);
      }
      i += 1;
      this.timer = setTimeout(step, interval);
    };
    step();
  }

  /**
   * Instantly reveal the full script and resolve the promise.
   * @returns {void}
   */
  skip() {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.textEl) {
      this.textEl.textContent = this.fullText;
    }
    this._complete();
  }

  _complete() {
    if (this.element === null) {
      return;
    }
    this.close();
  }

  /**
   * Removes the intro overlay and resolves the start() promise if pending.
   * @returns {void}
   */
  close() {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.boundKeyDown) {
      document.removeEventListener('keydown', this.boundKeyDown, true);
      this.boundKeyDown = null;
    }
    if (this.element) {
      if (this.boundSkip) {
        this.element.removeEventListener('click', this.boundSkip);
      }
      this.element.remove();
      this.element = null;
      this.textEl = null;
    }
    this.boundSkip = null;
    if (this.resolveFn) {
      const resolve = this.resolveFn;
      this.resolveFn = null;
      this.promise = null;
      resolve();
    }
  }

  _injectStyles() {
    if (document.getElementById('intro-sequence-styles')) return;
    const style = document.createElement('style');
    style.id = 'intro-sequence-styles';
    style.textContent = INTRO_STYLES;
    document.head.appendChild(style);
  }
}
