/**
 * PuzzleLoader reads puzzle definitions from YAML files authored by staff.
 */
import catalogueRaw from '../../campaigns/darkplace/puzzles/library-card-catalogue.yaml?raw';
import yaml from 'js-yaml';

export default class PuzzleLoader {
  /**
   * Loads all puzzle definitions and returns an object mapping puzzle IDs to
   * their definitions.
   * @returns {Promise<Object>}
   */
  async loadPuzzles() {
    const puzzles = {};
    const parsed = yaml.load(catalogueRaw);
    if (parsed && parsed.id) {
      const warningsBeforePenalty =
        Number.isInteger(parsed.warningsBeforePenalty) &&
        parsed.warningsBeforePenalty >= 0
          ? parsed.warningsBeforePenalty
          : 2;
      puzzles[parsed.id] = {
        ...parsed,
        hint:
          typeof parsed.hint === 'string' && parsed.hint.trim().length > 0
            ? parsed.hint
            : null,
        warnings: Array.isArray(parsed.warnings)
          ? parsed.warnings.filter((warning) => typeof warning === 'string')
          : [],
        warningsBeforePenalty,
      };
    }
    return puzzles;
  }
}
