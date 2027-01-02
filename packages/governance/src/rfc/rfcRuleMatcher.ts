import { ORPHAN_DEFERRED_RULE_ID } from '#config/defaults/orphanDeferredDefaults.ts';
import { ORPHAN_DEFERRED_AST_RULE_KEY } from '#config/defaults/orphanDeferredRuleDefaults.ts';

const globToRegExp = (glob: string): RegExp => {
  const escaped = glob
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*\//g, '__GLOBSTAR_SLASH__')
    .replace(/\*\*/g, '__GLOBSTAR__')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '[^/]')
    .replace(/__GLOBSTAR_SLASH__/g, '(?:.*/)?')
    .replace(/__GLOBSTAR__/g, '.*');
  return new RegExp(`^${escaped}$`);
};

/** Checks whether `relPath` matches at least one `includes` glob and no `excludes` glob. */
export const matchesGlobPatterns = (
  relPath: string,
  includes: readonly string[],
  excludes: readonly string[] = [],
): boolean => {
  const norm = relPath.replace(/\\/g, '/');
  const included = includes.some((p) => globToRegExp(p).test(norm));
  if (!included) return false;
  return !excludes.some((p) => globToRegExp(p).test(norm));
};

const AST_VIOLATION_RULES: ReadonlyArray<readonly [string, string]> = [
  ['explicit any keyword', 'no-any'],
  ['forbidden ts suppression', 'no-ts-suppression'],
  ['double-cast', 'no-double-cast'],
  ['double cast', 'no-double-cast'],
  ['navigator.userAgent', 'no-platform-leak'],
  ['platform leak', 'no-platform-leak'],
  ['platform media query (matchMedia)', 'no-platform-leak'],
  ['store.getState()', 'selector-only-state'],
  ['silent empty catch block', 'no-empty-catch'],
  ['RFC-001-NO-EMPTY-CATCH', 'no-empty-catch'],
  ['process.env', 'no-controller-env'],
  ['RFC-001 §7.5', 'semantic-readability'],
  ['hardcoded sibling-repo path', 'sibling-paths'],
  ['empty directory is forbidden', 'empty-dirs'],
  ['RFC-001-NO-NON-NULL', 'no-non-null'],
  ['RFC-001-NO-UNSAFE-CAST', 'no-unsafe-cast'],
  ['RFC-005-NO-INLINE-STYLES', 'no-inline-styles'],
  ['RFC-005-THEME-TOKENS', 'theme-tokens'],
  ['RFC-001-BARREL-EXPORTS', 'barrel-exports'],
  ['RFC-001-NO-SIBLING-SHIMS', 'no-sibling-shims'],
  ['RFC-001-ONE-CLASS-PER-FILE', 'one-class-per-file'],
  ['RFC-001-COHESIVE-DIR-BOUNDARIES', 'cohesive-dir-boundaries'],
  ['RFC-001-STRICT-TSCONFIG', 'strict-tsconfig'],
  ['RFC-001-COLOCATED-UNIT-TESTS', 'colocated-unit-tests'],
  ['RFC-001-DOMAIN-TYPE-MODULES', 'domain-type-modules'],
  ['RFC-001-RUNTIME-VERSION-FLOOR-AND-LATEST', 'runtime-version-floor'],
  ['RFC-001-WORKFLOW-STAGE-DAG', 'workflow-stage-dag'],
  ['RFC-001-DIRECTORY-LANDING-README', 'directory-landing-readme'],
  ['RFC-001-SPA-SRC-TOPOLOGY', 'spa-src-topology'],
  ['RFC-001-SPA-LAYER-BOUNDARIES', 'spa-layer-boundaries'],
  ['RFC-001-GRANULAR-COLOCATED-UNIT-TESTS', 'granular-colocated-unit-tests'],
  ['RFC-001-COVERAGE-SCOPE-COMPLETENESS', 'coverage-scope-completeness'],
  ['RFC-001-SUBPATH-ABSOLUTE-IMPORTS', 'subpath-absolute-imports'],
  ['RFC-004-COMPOSITION-ROOT-DEFAULTS', 'composition-root-defaults'],
  ['RFC-001-LIVING-PACKAGE-DOCS-SYNC', 'living-package-docs-sync'],
  ['RFC-006-HANDOFF-LEDGER', 'handoff-freshness'],
  ['RFC-001-ASSIGN-AT-WORK-START', 'assign-at-work-start'],
  ['RFC-004-EXPLICIT-INSTRUCTIONS-AND-MERGE-QUEUES', 'explicit-merge-queue'],
  ['RFC-004-CLICKABLE-REFERENCE-HYGIENE', 'clickable-reference-hygiene'],
  ['RFC-005-LIVING-VISUAL-DOCS', 'living-visual-docs'],
  ['RFC-001-NO-INTERNAL-BARRELS', 'no-internal-barrels'],
  ['RFC-001-EXPLICIT-PACKAGE-BOUNDARIES', 'explicit-package-boundaries'],
  ['RFC-001-CLEAN-NPM-TARBALL', 'clean-npm-tarball'],
  ['RFC-001-NO-UNNECESSARY-JS-FILES', 'no-unnecessary-js-files'],
  ['RFC-001-PREFER-ARROW-FUNCTIONS', 'prefer-arrow-functions'],
  ['RFC-001-DETERMINISTIC-MODULE-PLACEMENT', 'deterministic-module-placement'],
  ['RFC-001-PLACEMENT-COHESION', 'placement-cohesion'],
  ['RFC-001-MODULARITY-CEILING', 'max-loc-hard'],
  ['RFC-001-MODULARITY-TARGET', 'max-loc-soft'],
  ['RFC-001-LOSSLESS-MODULAR-DECOMPOSITION', 'lossless-modular-decomposition'],
  ['RFC-001-NO-REFLECT-ANY-ESCAPE', 'no-reflect-any-escape'],
  ['RFC-001-WORKSPACE-DEP-AND-DIR-HYGIENE', 'workspace-dep-and-dir-hygiene'],
  ['RFC-001-NO-SYNONYM-ALIASES', 'no-synonym-aliases'],
  ['RFC-001-EXHAUSTIVE-TYPED-REGISTRIES', 'exhaustive-typed-registries'],
  ['RFC-001-TOTAL-COUPLED-REGISTRIES', 'total-coupled-registries'],
  ['RFC-001-MAXIMAL-UNIVERSAL-PORT-KERNEL', 'maximal-universal-port-kernel'],
  ['[no-inline-ui-copy]', 'no-inline-ui-copy'],
  ['[no-repeated-config-defaults]', 'no-repeated-config-defaults'],
  ['[regex-discipline]', 'no-stateful-global-regex'],
  ['[coupled-error-registries]', 'coupled-error-registries'],
  [ORPHAN_DEFERRED_RULE_ID, ORPHAN_DEFERRED_AST_RULE_KEY],
];

/** Maps a formatted AST violation message to its manifest `astRule` identifier. */
export const REGISTERED_AST_RULE_KEYS: ReadonlySet<string> = new Set(
  AST_VIOLATION_RULES.map(([, ruleKey]) => ruleKey),
);

/** Maps a formatted AST violation message to its manifest `astRule` identifier. */
export const classifyAstViolation = (violation: string): string | null => {
  for (const [needle, ruleKey] of AST_VIOLATION_RULES) {
    if (violation.includes(needle)) return ruleKey;
  }

  return null;
};

/** Parses `file:line: message` or `file: message` strings into structured locations. */
export const parseViolationLocation = (violation: string): {
  file: string;
  line: number;
  message: string;
} => {
  const withLine = /^([^:]+):(\d+):\s*(.+)$/.exec(violation);
  if (withLine) {
    return {
      file: withLine[1] ?? '',
      line: Number(withLine[2] ?? '1'),
      message: withLine[3] ?? violation,
    };
  }

  const noLine = /^([^:]+):\s*(.+)$/.exec(violation);
  return {
    file: noLine?.[1] ?? '',
    line: 1,
    message: noLine?.[2] ?? violation,
  };
};

/**
 * True when the line directly above carries `rfc-allow <RULE-ID>: <non-empty reason>` for this rule.
 * Scope is exactly the next line; an empty reason never suppresses.
 */
export const isLineAllowed = (ruleId: string, previousLine: string | undefined): boolean => {
  if (previousLine === undefined) return false;

  const match = /rfc-allow\s+([A-Z0-9-]+)\s*:\s*(\S.*)$/.exec(previousLine);
  return match !== null && match[1] === ruleId;
};
