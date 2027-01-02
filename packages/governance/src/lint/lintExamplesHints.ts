import fs from 'node:fs';
import path from 'node:path';
import { classifyAstViolation } from '#rfc/rfcRuleMatcher.ts';

/** Offline remediation pointer surfacing `examplesRef` for a lint violation. */
export interface LintRemediationHint {
  readonly ruleId: string;
  readonly examplesRef: string;
  readonly fixSuggestion?: string;
}

const DEFAULT_HINTS_BY_KEY: Readonly<Record<string, LintRemediationHint>> = Object.freeze({
  'no-any': { ruleId: 'RFC-001-TS-NO-ANY', examplesRef: 'examples/rfc-001.md#rfc-001-ts-no-any', fixSuggestion: 'Replace `any` with `unknown` and narrow with type guards.' },
  'no-ts-suppression': { ruleId: 'RFC-001-TS-NO-SUPPRESSION', examplesRef: 'examples/rfc-001.md#rfc-001-ts-no-suppression', fixSuggestion: 'Fix the underlying type error instead of using TypeScript suppression directives.' },
  'no-double-cast': { ruleId: 'RFC-001-NO-DOUBLE-CAST', examplesRef: 'examples/rfc-001.md#rfc-001-no-double-cast', fixSuggestion: 'Replace `as unknown as T` with a runtime type guard.' },
  'no-non-null': { ruleId: 'RFC-001-NO-NON-NULL', examplesRef: 'examples/rfc-001.md#rfc-001-no-non-null', fixSuggestion: 'Narrow optional values explicitly instead of using `!`.' },
  'no-unsafe-cast': { ruleId: 'RFC-001-NO-UNSAFE-CAST', examplesRef: 'examples/rfc-001.md#rfc-001-no-unsafe-cast', fixSuggestion: 'Validate data at boundaries with type guards instead of `as T`.' },
  'no-empty-catch': { ruleId: 'RFC-001-NO-EMPTY-CATCH', examplesRef: 'examples/rfc-001.md#rfc-001-no-empty-catch', fixSuggestion: 'Handle, log, or rethrow caught errors explicitly.' },
  'no-controller-env': { ruleId: 'RFC-001-NO-CONTROLLER-ENV', examplesRef: 'examples/rfc-001.md#rfc-001-no-controller-env', fixSuggestion: 'Read `process.env` in config/defaults modules and inject values.' },
  'no-platform-leak': { ruleId: 'RFC-001-ZERO-PLATFORM-LEAK', examplesRef: 'examples/rfc-001.md#rfc-001-zero-platform-leak', fixSuggestion: 'Isolate browser/device globals behind platform adapters.' },
  'selector-only-state': { ruleId: 'RFC-001-SELECTOR-ONLY-STATE', examplesRef: 'examples/rfc-001.md#rfc-001-selector-only-state', fixSuggestion: 'Read state via selector hooks instead of `store.getState()`.' },
  'no-reflect-any-escape': { ruleId: 'RFC-001-NO-REFLECT-ANY-ESCAPE', examplesRef: 'examples/rfc-001.md#rfc-001-no-reflect-any-escape', fixSuggestion: 'Use typed property access or `Object.hasOwn` instead of `Reflect` escapes.' },
  'max-loc-hard': { ruleId: 'RFC-001-MODULARITY-CEILING', examplesRef: 'examples/rfc-001.md#rfc-001-modularity-ceiling', fixSuggestion: 'Split oversized module into cohesive <=150 LOC units.' },
  'max-loc-soft': { ruleId: 'RFC-001-MODULARITY-TARGET', examplesRef: 'examples/rfc-001.md#rfc-001-modularity-target', fixSuggestion: 'Extract helper modules to keep files concise.' },
  'lossless-modular-decomposition': { ruleId: 'RFC-001-LOSSLESS-MODULAR-DECOMPOSITION', examplesRef: 'examples/rfc-001.md#rfc-001-lossless-modular-decomposition', fixSuggestion: 'Expand multi-statement lines, throwaway tuple destructures, and cramped blocks (or run `build-once-gov format --write`).' },
  'prefer-arrow-functions': { ruleId: 'RFC-001-PREFER-ARROW-FUNCTIONS', examplesRef: 'examples/rfc-001.md#rfc-001-prefer-arrow-functions', fixSuggestion: 'Use `const fn = (...) => ...` for top-level functions.' },
  'sibling-paths': { ruleId: 'RFC-001-NO-SIBLING-REPO-PATHS', examplesRef: 'examples/rfc-001.md#rfc-001-no-sibling-repo-paths', fixSuggestion: 'Use package imports or config instead of relative sibling-repo paths.' },
  'empty-dirs': { ruleId: 'RFC-001-WORKSPACE-DEP-AND-DIR-HYGIENE', examplesRef: 'examples/rfc-001.md#rfc-001-workspace-dep-and-dir-hygiene', fixSuggestion: 'Remove empty directories or allowlist them.' },
  'no-internal-barrels': { ruleId: 'RFC-001-NO-INTERNAL-BARRELS', examplesRef: 'examples/rfc-001.md#rfc-001-no-internal-barrels', fixSuggestion: 'Import directly from leaf modules inside a package.' },
  'explicit-package-boundaries': { ruleId: 'RFC-001-EXPLICIT-PACKAGE-BOUNDARIES', examplesRef: 'examples/rfc-001.md#rfc-001-explicit-package-boundaries', fixSuggestion: 'Import across packages via public entrypoints only.' },
  'deterministic-module-placement': { ruleId: 'RFC-001-DETERMINISTIC-MODULE-PLACEMENT', examplesRef: 'examples/rfc-001.md#rfc-001-deterministic-module-placement', fixSuggestion: 'Place DOM/browser code in platform adapter directories.' },
  'placement-cohesion': { ruleId: 'RFC-001-PLACEMENT-COHESION', examplesRef: 'examples/rfc-001.md#rfc-001-placement-cohesion', fixSuggestion: 'Move isolated modules into their owning domain directory.' },
  'spa-src-topology': { ruleId: 'RFC-001-SPA-SRC-TOPOLOGY', examplesRef: 'examples/rfc-001.md#rfc-001-spa-src-topology', fixSuggestion: 'Follow the canonical `src/` SPA directory topology.' },
  'spa-layer-boundaries': { ruleId: 'RFC-001-SPA-LAYER-BOUNDARIES', examplesRef: 'examples/rfc-001.md#rfc-001-spa-layer-boundaries', fixSuggestion: 'Keep dependencies flowing strictly downward across SPA layers.' },
  'granular-colocated-unit-tests': { ruleId: 'RFC-001-GRANULAR-COLOCATED-UNIT-TESTS', examplesRef: 'examples/rfc-001.md#rfc-001-granular-colocated-unit-tests', fixSuggestion: 'Add a co-located `__tests__/<module>.test.ts` file.' },
  'exhaustive-typed-registries': { ruleId: 'RFC-001-EXHAUSTIVE-TYPED-REGISTRIES', examplesRef: 'examples/rfc-001.md#rfc-001-exhaustive-typed-registries', fixSuggestion: 'Use an exhaustive `Record<Enum, Value>` or `switch` with `never` check.' },
  'total-coupled-registries': { ruleId: 'RFC-001-TOTAL-COUPLED-REGISTRIES', examplesRef: 'examples/rfc-001.md#rfc-001-total-coupled-registries', fixSuggestion: 'Ensure coupled registries cover every key in the enum/union.' },
  'maximal-universal-port-kernel': { ruleId: 'RFC-001-MAXIMAL-UNIVERSAL-PORT-KERNEL', examplesRef: 'examples/rfc-001.md#rfc-001-maximal-universal-port-kernel', fixSuggestion: 'Route provider calls through the universal port kernel.' },
  'no-inline-styles': { ruleId: 'RFC-005-NO-INLINE-STYLES', examplesRef: 'examples/rfc-005.md#rfc-005-no-inline-styles', fixSuggestion: 'Move inline styles into constructable stylesheets or theme tokens.' },
  'theme-tokens': { ruleId: 'RFC-005-THEME-TOKENS', examplesRef: 'examples/rfc-005.md#rfc-005-theme-tokens', fixSuggestion: 'Use CSS custom property theme tokens instead of hardcoded literals.' },
  'no-inline-ui-copy': { ruleId: 'RFC-005-TYPED-UI-COPY-CATALOGS', examplesRef: 'examples/rfc-005.md#rfc-005-typed-ui-copy-catalogs', fixSuggestion: 'Move user-facing copy into typed copy/i18n catalogs.' },
  'no-repeated-config-defaults': { ruleId: 'RFC-001-CANONICAL-CONFIG-DEFAULTS', examplesRef: 'examples/rfc-001.md#rfc-001-canonical-config-defaults', fixSuggestion: 'Centralize repeated config defaults in canonical *Defaults.ts or *Constants.ts modules.' },
  'orphan-deferred-module': { ruleId: 'RFC-001-NO-ORPHAN-DEFERRED-MODULES', examplesRef: 'examples/rfc-001.md#rfc-001-no-orphan-deferred-modules', fixSuggestion: 'Wire deferred modules to their runtime entry or remove dead code.' },
});

const DEFAULT_HINTS_BY_ID: Readonly<Record<string, LintRemediationHint>> = Object.freeze(
  Object.fromEntries(Object.values(DEFAULT_HINTS_BY_KEY).map((hint) => [hint.ruleId, hint])),
);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const loadLocalManifestOverrides = (rootDir: string | undefined): ReadonlyMap<string, LintRemediationHint> => {
  const overrides = new Map<string, LintRemediationHint>();
  if (!rootDir) return overrides;

  const candidates = [path.join(rootDir, 'rules/rfc-manifest.json'), path.join(rootDir, 'rfc-manifest.json')];
  const manifestPath = candidates.find((p) => fs.existsSync(p));
  if (!manifestPath) return overrides;

  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const rules = isRecord(parsed) ? parsed['rules'] : undefined;
    if (!Array.isArray(rules)) return overrides;

    for (const entry of rules) {
      if (!isRecord(entry)) continue;

      const id = entry['id'];
      const rawRef = entry['examplesRef'];
      if (typeof id !== 'string' || typeof rawRef !== 'string') continue;

      const examplesRef = rawRef.trim();
      if (!examplesRef) continue;

      const rawFix = entry['fixSuggestion'];
      const fixSuggestion = typeof rawFix === 'string' && rawFix.trim() ? rawFix.trim() : undefined;
      const hint: LintRemediationHint = {
        ruleId: id,
        examplesRef,
        ...(fixSuggestion === undefined ? {} : { fixSuggestion }),
      };

      overrides.set(id, hint);
      const astRule = entry['astRule'];
      if (typeof astRule === 'string' && astRule.trim()) overrides.set(astRule.trim(), hint);
    }
  } catch {
    return overrides;
  }
  return overrides;
};

/** Collects deduplicated offline `examplesRef` remediation hints for formatted lint violations. */
export const collectLintRemediationHints = (
  violations: readonly string[],
  rootDir?: string,
): readonly LintRemediationHint[] => {
  if (violations.length === 0) return [];
  const overrides = loadLocalManifestOverrides(rootDir);
  const seenIds = new Set<string>();
  const hints: LintRemediationHint[] = [];

  for (const violation of violations) {
    const astKey = classifyAstViolation(violation);
    const idMatch = /\b(RFC-\d{3}-[A-Z0-9-]+)\b/.exec(violation);
    const explicitId = idMatch?.[1];
    const hint =
      (explicitId ? overrides.get(explicitId) : undefined) ??
      (astKey ? overrides.get(astKey) : undefined) ??
      (explicitId ? DEFAULT_HINTS_BY_ID[explicitId] : undefined) ??
      (astKey ? DEFAULT_HINTS_BY_KEY[astKey] : undefined);

    if (!hint || seenIds.has(hint.ruleId)) continue;
    seenIds.add(hint.ruleId);
    hints.push(hint);
  }
  return hints;
};
