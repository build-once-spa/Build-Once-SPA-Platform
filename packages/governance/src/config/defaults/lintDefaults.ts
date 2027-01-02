import { AUTHOR_SIBLING_REPOS } from './authorOrgDefaults.ts';
import { INVARIANT_RATCHET_MODE } from '@build-once-spa/contracts/governance';
import { RULE_MODE } from '#config/ruleModeEnums.ts';
import type {
  ResolvedLintEmptyDirsConfig,
  ResolvedLintFunctionsConfig,
  ResolvedLintPlacementConfig,
  ResolvedLintSiblingPathsConfig,
  ResolvedLintStrictHygieneConfig,
} from '../types/lintPolicy.ts';
import type { ResolvedLintInvariantsV262Config } from '#lint/v262/types.ts';
import type { ResolvedLintStrictClosedParamsConfig } from '#lint/strictClosedParams/types.ts';
import type { ResolvedLintZeroDepSharedContractsConfig } from '#lint/zeroDepContracts/types.ts';
import type { ResolvedLintAtomicHydrationConfig } from '#lint/atomicHydration/types.ts';
import type { ResolvedLintProdBundlePurityConfig } from '#lint/prodBundlePurity/types.ts';
import type { ResolvedLintTotalCoupledRegistriesConfig } from '#lint/totalCoupledRegistries/types.ts';
import type { ResolvedLintClosedWorldEnumsConfig } from '#lint/closedWorldEnums/types.ts';
import type { ResolvedLintUxFloorConfig } from '#lint/uxFloor/types.ts';
import type { ResolvedLintPortKernelConfig } from '#lint/portKernel/types.ts';
import { ORPHAN_DEFERRED_DEFAULTS, ORPHAN_DEFERRED_MODE } from './orphanDeferredDefaults.ts';
import type { ResolvedLintOrphanDeferredConfig } from '#lint/orphanDeferred/types.ts';
import type { ResolvedLintInlineUiCopyConfig } from '#lint/uiCopy/types.ts';
import type { ResolvedLintConfigDefaultsConfig } from '#lint/configDefaults/types.ts';
import type { ResolvedLintRegexDisciplineConfig } from '#lint/regexDiscipline/types.ts';
import type { ResolvedGovernanceConfig } from '../types/resolved.ts';
import { DEFAULT_STRUCTURE_CONFIG } from './structureDefaults.ts';

export { DEFAULT_MODULE_EXPORTS_CONFIG, DEFAULT_UNUSED_SYMBOLS_CONFIG, DEFAULT_UPWARD_IMPORT_DEPTH_CONFIG } from './encapsulationDefaults.ts';
export {
  DEFAULT_DEPENDENCY_DEPTH_CONFIG,
  DEFAULT_DIRECTORY_LANDING_README_EXCLUDE_DIRS,
  DEFAULT_DIRECTORY_LANDING_README_INCLUDE_DIRS,
  DEFAULT_DIRECTORY_LANDING_READMES_CONFIG,
  DEFAULT_RUNTIME_ENGINES_CONFIG,
  DEFAULT_SPA_SRC_TOPOLOGY_CONFIG,
  DEFAULT_STRUCTURE_CONFIG,
} from './structureDefaults.ts';

/** Default empty-directory policy used by `DEFAULT_LINT_CONFIG`. */
export const DEFAULT_EMPTY_DIRS_CONFIG: ResolvedLintEmptyDirsConfig = {
  enabled: true,
  mode: 'enforce',
  excludeDirs: ['.git', 'node_modules', 'dist', 'dist-lib', 'dist-legacy', 'dist-packages', 'dist-workbench', 'coverage', 'cdk.out', 'archive', '.cache', '.turbo', '.next'],
  allowlist: [],
};

/** Default sibling-path hygiene policy used by `DEFAULT_LINT_CONFIG`. */
export const DEFAULT_SIBLING_PATHS_CONFIG: ResolvedLintSiblingPathsConfig = {
  enabled: true,
  mode: 'enforce',
  siblingRepos: AUTHOR_SIBLING_REPOS,
  allowedFiles: [],
  excludeGlobs: ['**/CHANGELOG.md', '**/archive/**', '**/post-mortems/**', '**/__fixtures__/**', '**/__tests__/**', 'tests/**', '**/*.test.ts', '**/*.spec.ts'],
};

/** Default strict hygiene policy (`mode: 'off'` for strict backwards compatibility; enable via `'audit'` or `'enforce'`). */
export const DEFAULT_STRICT_HYGIENE_CONFIG: ResolvedLintStrictHygieneConfig = {
  mode: 'off',
  noNonNullAssertion: true,
  noUnsafeTypeAssertion: true,
  noCommentOnlyCatch: true,
  noPlatformMatchMedia: true,
  noInlineStyles: true,
  noRawHexColors: true,
  themeFilePatterns: ['theme', 'token', 'palette'],
  uiDirs: ['views', 'components', 'styles'],
  allowedFiles: [],
};

/** Default arrow-first function policy (`mode: 'off'` opt-in, default strictness `0.75` preserving structural cases). */
export const DEFAULT_FUNCTIONS_CONFIG: ResolvedLintFunctionsConfig = {
  mode: 'off',
  strictness: 0.75,
  baseRef: 'origin/main',
  allowedCases: { classMethods: true, generators: true, overloads: true, assertsPredicates: true, explicitThisParam: true, legacyCompatGlobs: [] },
  allowedFiles: [],
};

/** Default generic bucket directory names flagged when `lint.placement.genericBuckets` is enabled. */
export const DEFAULT_GENERIC_BUCKET_NAMES: readonly string[] = Object.freeze(['utils', 'helpers', 'common', 'misc', 'shared', 'skills']);

/** Default deterministic module placement policy (`mode: 'off'` for backwards compatibility). */
export const DEFAULT_PLACEMENT_CONFIG: ResolvedLintPlacementConfig = {
  mode: 'off',
  packages: {},
  multiUtilityPackages: [],
  exemptSubdirs: [],
  checkDisconnectedIslands: true,
  checkLifecycleBoundaries: true,
  checkDependencyGravity: true,
  genericBuckets: false,
  genericBucketNames: DEFAULT_GENERIC_BUCKET_NAMES,
  skillDomainAffinity: false,
};

/** Default v2.62 Distinguished-Engineer invariant policy (`warn` default for safe rollout, `error` ratchet). */
export const DEFAULT_INVARIANTS_V262_CONFIG: ResolvedLintInvariantsV262Config = {
  mode: INVARIANT_RATCHET_MODE.WARN,
  noReflectAnyEscape: INVARIANT_RATCHET_MODE.WARN,
  workspaceDepAndDirHygiene: INVARIANT_RATCHET_MODE.WARN,
  noSynonymAliases: INVARIANT_RATCHET_MODE.WARN,
  exhaustiveTypedRegistries: INVARIANT_RATCHET_MODE.WARN,
  soundTypeGuards: INVARIANT_RATCHET_MODE.WARN,
  lazyNonEntryRoutes: INVARIANT_RATCHET_MODE.WARN,
  noStaticDeferredImport: INVARIANT_RATCHET_MODE.WARN,
  eagerEntryRoutes: ['home'],
  allowedFiles: [],
  allowedGhostDirs: [],
};

/** Default `strictClosedParams` AST guard policy (`warn` default for safe rollout, `error` ratchet). */
export const DEFAULT_STRICT_CLOSED_PARAMS_CONFIG: ResolvedLintStrictClosedParamsConfig = { mode: INVARIANT_RATCHET_MODE.WARN };

/** Default `RFC-001-ZERO-DEP-SHARED-CONTRACTS` policy (`warn` default for `warn -> remediate -> enforce` rollout). */
export const DEFAULT_ZERO_DEP_SHARED_CONTRACTS_CONFIG: ResolvedLintZeroDepSharedContractsConfig = { mode: 'warn', contractPackages: [] };

/** Default `atomicHydrationAndRouteCommit` policy (`warn` default for `warn -> remediate -> enforce` rollout). */
export const DEFAULT_ATOMIC_HYDRATION_CONFIG: ResolvedLintAtomicHydrationConfig = { mode: 'warn' };

/** Default `totalCoupledRegistries` policy (`warn` default). */
export const DEFAULT_TOTAL_COUPLED_REGISTRIES_CONFIG: ResolvedLintTotalCoupledRegistriesConfig = { mode: 'warn' };

/** Default `closedWorldEnums` policy (`warn` default). */
export const DEFAULT_CLOSED_WORLD_ENUMS_CONFIG: ResolvedLintClosedWorldEnumsConfig = { mode: INVARIANT_RATCHET_MODE.WARN };

/** Default `prodBundlePurity` policy (`warn` default). */
export const DEFAULT_PROD_BUNDLE_PURITY_CONFIG: ResolvedLintProdBundlePurityConfig = { mode: 'warn', allowMockImports: [], forbiddenPackages: [] };

/** Default `uxFloor` static CSS/template policy (`warn` default). */
export const DEFAULT_UX_FLOOR_CONFIG: ResolvedLintUxFloorConfig = { mode: 'warn', minBaseFontSizePx: 16 };

/** Default `portKernel` AST policy (`warn` default). */
export const DEFAULT_PORT_KERNEL_CONFIG: ResolvedLintPortKernelConfig = { mode: 'warn' };

/** Default `orphanDeferred` AST/graph policy (`warn` default). */
export const DEFAULT_ORPHAN_DEFERRED_CONFIG: ResolvedLintOrphanDeferredConfig = /*#__PURE__*/ Object.freeze({
  mode: ORPHAN_DEFERRED_MODE.WARN,
  deferredDirNames: ORPHAN_DEFERRED_DEFAULTS.deferredDirNames,
  deferredSubpathPrefixes: ORPHAN_DEFERRED_DEFAULTS.deferredSubpathPrefixes,
  flagGenericDeferredBucket: true,
  allowedFiles: Object.freeze([]),
});

/** Default `inlineUiCopy` policy (`warn` default). */
export const DEFAULT_INLINE_UI_COPY_CONFIG: ResolvedLintInlineUiCopyConfig = /*#__PURE__*/ Object.freeze({ mode: 'warn', allowedFiles: Object.freeze([]) });

/** Default `configDefaults` policy (`warn` default). */
export const DEFAULT_CONFIG_DEFAULTS_CONFIG: ResolvedLintConfigDefaultsConfig = /*#__PURE__*/ Object.freeze({ mode: 'warn', allowedFiles: Object.freeze([]) });

/** Default `regexDiscipline` policy (`error` for stateful `/g`/`/y` hazards, `warn` for repeated cross-file regexes). */
export const DEFAULT_REGEX_DISCIPLINE_CONFIG: ResolvedLintRegexDisciplineConfig = /*#__PURE__*/ Object.freeze({
  statefulMode: RULE_MODE.ERROR,
  repeatedMode: RULE_MODE.WARN,
  allowedFiles: Object.freeze([]),
});

/** Default directory exclusions, readability thresholds, and architectural boundary folders for AST lint. */
export const DEFAULT_LINT_CONFIG: ResolvedGovernanceConfig['lint'] = {
  skipDirs: ['node_modules', 'dist', 'dist-lib', 'dist-legacy', 'dist-packages', 'dist-workbench', '.git', 'cdk.out', 'coverage'],
  allowedCastFiles: [],
  forbiddenImports: [],
  boundaryDirs: { platform: ['platform'], selectors: ['selectors', 'store'], controllers: ['controllers'] },
  readability: { maxBlockStatements: 7, minStatementsForSpanCheck: 4, maxBlockLines: 12, requireExportedJsDoc: true, antiGolf: { mode: 'warn', maxLineLength: 140 } },
  emptyDirs: DEFAULT_EMPTY_DIRS_CONFIG,
  siblingPaths: DEFAULT_SIBLING_PATHS_CONFIG,
  strictHygiene: DEFAULT_STRICT_HYGIENE_CONFIG,
  functions: DEFAULT_FUNCTIONS_CONFIG,
  placement: DEFAULT_PLACEMENT_CONFIG,
  structure: DEFAULT_STRUCTURE_CONFIG,
  invariants: DEFAULT_INVARIANTS_V262_CONFIG,
  zeroDepSharedContracts: DEFAULT_ZERO_DEP_SHARED_CONTRACTS_CONFIG,
  atomicHydrationAndRouteCommit: DEFAULT_ATOMIC_HYDRATION_CONFIG,
  totalCoupledRegistries: DEFAULT_TOTAL_COUPLED_REGISTRIES_CONFIG,
  closedWorldEnums: DEFAULT_CLOSED_WORLD_ENUMS_CONFIG,
  prodBundlePurity: DEFAULT_PROD_BUNDLE_PURITY_CONFIG,
  uxFloor: DEFAULT_UX_FLOOR_CONFIG,
  portKernel: DEFAULT_PORT_KERNEL_CONFIG,
  orphanDeferred: DEFAULT_ORPHAN_DEFERRED_CONFIG,
  inlineUiCopy: DEFAULT_INLINE_UI_COPY_CONFIG,
  configDefaults: DEFAULT_CONFIG_DEFAULTS_CONFIG,
  regexDiscipline: DEFAULT_REGEX_DISCIPLINE_CONFIG,
};
