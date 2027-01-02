import { INVARIANT_RATCHET_MODE } from '@build-once-spa/contracts/governance';
import { RULE_MODE } from '#config/ruleModeEnums.ts';
import type { ResolvedLintInvariantsV262Config } from '#lint/v262/types.ts';
import type { ResolvedLintStrictClosedParamsConfig } from '#lint/strictClosedParams/types.ts';
import type { ResolvedLintZeroDepSharedContractsConfig } from '#lint/zeroDepContracts/types.ts';
import type { ResolvedLintAtomicHydrationConfig } from '#lint/atomicHydration/types.ts';
import type { ResolvedLintProdBundlePurityConfig } from '#lint/prodBundlePurity/types.ts';
import type { ResolvedLintTotalCoupledRegistriesConfig } from '#lint/totalCoupledRegistries/types.ts';
import type { ResolvedLintClosedWorldEnumsConfig } from '#lint/closedWorldEnums/types.ts';
import type { ResolvedLintUxFloorConfig } from '#lint/uxFloor/types.ts';
import type { ResolvedLintPortKernelConfig } from '#lint/portKernel/types.ts';
import { ORPHAN_DEFERRED_DEFAULTS, ORPHAN_DEFERRED_MODE } from '../orphanDeferredDefaults.ts';
import type { ResolvedLintOrphanDeferredConfig } from '#lint/orphanDeferred/types.ts';
import type { ResolvedLintInlineUiCopyConfig } from '#lint/uiCopy/types.ts';
import type { ResolvedLintConfigDefaultsConfig } from '#lint/configDefaults/types.ts';
import type { ResolvedLintRegexDisciplineConfig } from '#lint/regexDiscipline/types.ts';

const DEFAULT_INVARIANTS_V262_CONFIG: ResolvedLintInvariantsV262Config = {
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

const DEFAULT_STRICT_CLOSED_PARAMS_CONFIG: ResolvedLintStrictClosedParamsConfig = { mode: INVARIANT_RATCHET_MODE.WARN };
const DEFAULT_ZERO_DEP_SHARED_CONTRACTS_CONFIG: ResolvedLintZeroDepSharedContractsConfig = { mode: 'warn', contractPackages: [] };
const DEFAULT_ATOMIC_HYDRATION_CONFIG: ResolvedLintAtomicHydrationConfig = { mode: 'warn' };
const DEFAULT_TOTAL_COUPLED_REGISTRIES_CONFIG: ResolvedLintTotalCoupledRegistriesConfig = { mode: 'warn' };
const DEFAULT_CLOSED_WORLD_ENUMS_CONFIG: ResolvedLintClosedWorldEnumsConfig = { mode: INVARIANT_RATCHET_MODE.WARN };
const DEFAULT_PROD_BUNDLE_PURITY_CONFIG: ResolvedLintProdBundlePurityConfig = {
  mode: 'warn',
  allowMockImports: [],
  forbiddenPackages: [],
};
const DEFAULT_UX_FLOOR_CONFIG: ResolvedLintUxFloorConfig = { mode: 'warn', minBaseFontSizePx: 16 };
const DEFAULT_PORT_KERNEL_CONFIG: ResolvedLintPortKernelConfig = { mode: 'warn' };
const DEFAULT_ORPHAN_DEFERRED_CONFIG: ResolvedLintOrphanDeferredConfig = /*#__PURE__*/ Object.freeze({
  mode: ORPHAN_DEFERRED_MODE.WARN,
  deferredDirNames: ORPHAN_DEFERRED_DEFAULTS.deferredDirNames,
  deferredSubpathPrefixes: ORPHAN_DEFERRED_DEFAULTS.deferredSubpathPrefixes,
  flagGenericDeferredBucket: true,
  allowedFiles: Object.freeze([]),
});
const DEFAULT_INLINE_UI_COPY_CONFIG: ResolvedLintInlineUiCopyConfig = /*#__PURE__*/ Object.freeze({ mode: 'warn', allowedFiles: Object.freeze([]) });
const DEFAULT_CONFIG_DEFAULTS_CONFIG: ResolvedLintConfigDefaultsConfig = /*#__PURE__*/ Object.freeze({ mode: 'warn', allowedFiles: Object.freeze([]) });
const DEFAULT_REGEX_DISCIPLINE_CONFIG: ResolvedLintRegexDisciplineConfig = /*#__PURE__*/ Object.freeze({
  statefulMode: RULE_MODE.ERROR,
  repeatedMode: RULE_MODE.WARN,
  allowedFiles: Object.freeze([]),
});

/** Grouped default AST/static rule-pack configs re-exported individually by `lintDefaults.ts`. */
export const LINT_RULE_DEFAULTS = /*#__PURE__*/ Object.freeze({
  DEFAULT_INVARIANTS_V262_CONFIG,
  DEFAULT_STRICT_CLOSED_PARAMS_CONFIG,
  DEFAULT_ZERO_DEP_SHARED_CONTRACTS_CONFIG,
  DEFAULT_ATOMIC_HYDRATION_CONFIG,
  DEFAULT_TOTAL_COUPLED_REGISTRIES_CONFIG,
  DEFAULT_CLOSED_WORLD_ENUMS_CONFIG,
  DEFAULT_PROD_BUNDLE_PURITY_CONFIG,
  DEFAULT_UX_FLOOR_CONFIG,
  DEFAULT_PORT_KERNEL_CONFIG,
  DEFAULT_ORPHAN_DEFERRED_CONFIG,
  DEFAULT_INLINE_UI_COPY_CONFIG,
  DEFAULT_CONFIG_DEFAULTS_CONFIG,
  DEFAULT_REGEX_DISCIPLINE_CONFIG,
});
