'use strict';

/**
 * Maps SDK registry commands (dotted canonical form) to gsd-tools CJS argv.
 * Used when workflows invoke `node gsd-tools.cjs query <canonical> ...` and
 * the bundled SDK dist is unavailable — mirrors sdk query-fallback-bridge-adapter.
 */

const {
  STATE_COMMAND_ALIASES,
  VERIFY_COMMAND_ALIASES,
  INIT_COMMAND_ALIASES,
  PHASE_COMMAND_ALIASES,
  PHASES_COMMAND_ALIASES,
  VALIDATE_COMMAND_ALIASES,
  ROADMAP_COMMAND_ALIASES,
  NON_FAMILY_COMMAND_ALIASES,
} = require('./command-aliases.generated.cjs');

const ALL_ALIAS_ENTRIES = [
  ...STATE_COMMAND_ALIASES,
  ...VERIFY_COMMAND_ALIASES,
  ...INIT_COMMAND_ALIASES,
  ...PHASE_COMMAND_ALIASES,
  ...PHASES_COMMAND_ALIASES,
  ...VALIDATE_COMMAND_ALIASES,
  ...ROADMAP_COMMAND_ALIASES,
  ...NON_FAMILY_COMMAND_ALIASES,
];

function buildCanonicalToCjsBaseArgv() {
  const map = new Map();
  for (const entry of ALL_ALIAS_ENTRIES) {
    if (entry.aliases && entry.aliases.length > 0) {
      map.set(entry.canonical, entry.aliases[0].split(/\s+/));
      continue;
    }
    if (entry.canonical.includes('.')) {
      const dotIdx = entry.canonical.indexOf('.');
      const head = entry.canonical.slice(0, dotIdx);
      const rest = entry.canonical.slice(dotIdx + 1);
      if (head && rest) {
        map.set(entry.canonical, [head, rest]);
      }
      continue;
    }
    map.set(entry.canonical, [entry.canonical]);
  }
  // Top-level CJS commands invoked via `gsd-sdk query` but absent from generated manifests.
  map.set('agent-skills', ['agent-skills']);
  map.set('audit-open', ['audit-open']);
  map.set('config-get', ['config-get']);
  map.set('config-path', ['config-path']);
  return map;
}

const CANONICAL_TO_CJS_BASE = buildCanonicalToCjsBaseArgv();

/**
 * @param {string} canonical - Registry command (e.g. init.verify-work, config-get)
 * @param {string[]} [registryArgs]
 * @returns {string[]}
 */
function dottedCommandToCjsArgv(canonical, registryArgs = []) {
  const base = CANONICAL_TO_CJS_BASE.get(canonical);
  if (base) {
    return [...base, ...registryArgs];
  }
  if (typeof canonical === 'string' && canonical.includes('.')) {
    const dotIdx = canonical.indexOf('.');
    const head = canonical.slice(0, dotIdx);
    const rest = canonical.slice(dotIdx + 1);
    if (head && rest) {
      return [head, rest, ...registryArgs];
    }
  }
  return [canonical, ...registryArgs];
}

module.exports = {
  dottedCommandToCjsArgv,
  CANONICAL_TO_CJS_BASE,
};
