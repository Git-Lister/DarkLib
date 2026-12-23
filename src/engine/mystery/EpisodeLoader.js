/**
 * Episode YAML parsing and validation helpers. No filesystem access.
 */
import yaml from 'js-yaml';
import { validateEpisode } from './EpisodeValidator.js';

/**
 * Parses episode YAML text into an object.
 * @param {string} yamlText
 * @returns {any}
 */
export function parseEpisodeYaml(yamlText) {
  return yaml.load(yamlText);
}

/**
 * Parses and validates episode YAML text.
 * @param {string} yamlText
 * @returns {{ valid: boolean, errors: string[], def: any }}
 */
export function loadEpisodeFromYaml(yamlText) {
  let def;
  try {
    def = parseEpisodeYaml(yamlText);
  } catch (error) {
    return {
      valid: false,
      errors: [`YAML parse error: ${error.message}`],
      def: null,
    };
  }
  const { valid, errors } = validateEpisode(def);
  return { valid, errors, def };
}
