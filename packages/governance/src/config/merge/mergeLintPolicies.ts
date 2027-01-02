import type { LintInvariantsV262Config } from '#lint/v262/types.ts';
import type { LintZeroDepSharedContractsConfig } from '#lint/zeroDepContracts/types.ts'; import type { LintAtomicHydrationConfig } from '#lint/atomicHydration/types.ts';
import type { LintProdBundlePurityConfig } from '#lint/prodBundlePurity/types.ts'; import type { LintUxFloorConfig } from '#lint/uxFloor/types.ts'; import type { LintOrphanDeferredConfig } from '#lint/orphanDeferred/types.ts';
import type { LintTotalCoupledRegistriesConfig } from '#lint/totalCoupledRegistries/types.ts'; import type { LintClosedWorldEnumsConfig } from '#lint/closedWorldEnums/types.ts'; import type { LintPortKernelConfig } from '#lint/portKernel/types.ts';
import type { LintInlineUiCopyConfig } from '#lint/uiCopy/types.ts'; import type { LintConfigDefaultsConfig } from '#lint/configDefaults/types.ts';
import type { LintRegexDisciplineConfig } from '#lint/regexDiscipline/types.ts';
import type { LintFunctionsConfig, LintPlacementConfig, LintPlacementPackageMetadata, LintSiblingPathsConfig, LintStrictHygieneConfig } from '../types/lintPolicy.ts';
import type { ResolvedGovernanceConfig } from '../types/resolved.ts';

const dedupeStrings = (base: readonly string[], override?: readonly string[]): readonly string[] => override ? [...new Set([...base, ...override])] : base;

/** Merges sibling-repo path check overrides while unioning allowed file entries. */
export const mergeSiblingPaths = (base: ResolvedGovernanceConfig['lint']['siblingPaths'], override?: LintSiblingPathsConfig): ResolvedGovernanceConfig['lint']['siblingPaths'] =>
  override ? { enabled: override.enabled ?? base.enabled, mode: override.mode ?? base.mode, siblingRepos: dedupeStrings(base.siblingRepos, override.siblingRepos), allowedFiles: dedupeStrings(base.allowedFiles, override.allowedFiles), excludeGlobs: override.excludeGlobs ?? base.excludeGlobs } : base;

/** Merges strict hygiene lint overrides while preserving theme patterns and allowlists. */
export const mergeStrictHygiene = (
  base: ResolvedGovernanceConfig['lint']['strictHygiene'],
  override?: LintStrictHygieneConfig,
): ResolvedGovernanceConfig['lint']['strictHygiene'] => {
  if (!override) return base;

  return {
    mode: override.mode ?? base.mode,
    noNonNullAssertion: override.noNonNullAssertion ?? base.noNonNullAssertion,
    noUnsafeTypeAssertion: override.noUnsafeTypeAssertion ?? base.noUnsafeTypeAssertion,
    noCommentOnlyCatch: override.noCommentOnlyCatch ?? base.noCommentOnlyCatch,
    noPlatformMatchMedia: override.noPlatformMatchMedia ?? base.noPlatformMatchMedia,
    noInlineStyles: override.noInlineStyles ?? base.noInlineStyles,
    noRawHexColors: override.noRawHexColors ?? base.noRawHexColors,
    themeFilePatterns: override.themeFilePatterns ?? base.themeFilePatterns,
    uiDirs: override.uiDirs ?? base.uiDirs,
    allowedFiles: dedupeStrings(base.allowedFiles, override.allowedFiles),
  };
};

/** Merges continuous arrow-first function policy overrides and structural exception flags. */
export const mergeFunctionsConfig = (
  base: ResolvedGovernanceConfig['lint']['functions'],
  override?: LintFunctionsConfig,
): ResolvedGovernanceConfig['lint']['functions'] => {
  if (!override) return base;
  const newFilesStrictness = override.newFilesStrictness ?? base.newFilesStrictness;
  const baseRef = override.baseRef ?? base.baseRef;
  const newFiles = override.newFiles ?? base.newFiles;

  return {
    mode: override.mode ?? base.mode,
    strictness: override.strictness ?? base.strictness,
    ...(newFilesStrictness !== undefined ? { newFilesStrictness } : {}),
    ...(baseRef !== undefined ? { baseRef } : {}),
    ...(newFiles !== undefined ? { newFiles } : {}),
    allowedCases: {
      classMethods: override.allowedCases?.classMethods ?? base.allowedCases.classMethods,
      generators: override.allowedCases?.generators ?? base.allowedCases.generators,
      overloads: override.allowedCases?.overloads ?? base.allowedCases.overloads,
      assertsPredicates: override.allowedCases?.assertsPredicates ?? base.allowedCases.assertsPredicates,
      explicitThisParam: override.allowedCases?.explicitThisParam ?? base.allowedCases.explicitThisParam,
      legacyCompatGlobs: dedupeStrings(base.allowedCases.legacyCompatGlobs, override.allowedCases?.legacyCompatGlobs),
    },
    allowedFiles: dedupeStrings(base.allowedFiles, override.allowedFiles),
  };
};

/** Merges deterministic module placement, lifecycle, and cohesion overrides (`#475`). */
export const mergePlacementConfig = (
  base: ResolvedGovernanceConfig['lint']['placement'],
  override?: LintPlacementConfig,
): ResolvedGovernanceConfig['lint']['placement'] => {
  if (!override) return base;
  const lifecycle = override.lifecycle ?? base.lifecycle;
  const environment = override.environment ?? base.environment;
  const packages: Record<string, LintPlacementPackageMetadata> = { ...base.packages };

  for (const [key, meta] of Object.entries(override.packages ?? {})) {
    const lc = meta.lifecycle ?? packages[key]?.lifecycle;
    const env = meta.environment ?? packages[key]?.environment;
    packages[key] = { ...(lc !== undefined ? { lifecycle: lc } : {}), ...(env !== undefined ? { environment: env } : {}) };
  }

  const genericBuckets = typeof override.genericBuckets === 'boolean'
    ? override.genericBuckets : Array.isArray(override.genericBuckets) ? override.genericBuckets.length > 0 : base.genericBuckets;
  const genericBucketNames = Array.isArray(override.genericBuckets)
    ? [...new Set(override.genericBuckets.map((name) => name.trim().toLowerCase()).filter(Boolean))] : base.genericBucketNames;

  return {
    mode: override.mode ?? base.mode, ...(lifecycle !== undefined ? { lifecycle } : {}), ...(environment !== undefined ? { environment } : {}), packages,
    multiUtilityPackages: dedupeStrings(base.multiUtilityPackages, override.multiUtilityPackages),
    exemptSubdirs: dedupeStrings(base.exemptSubdirs, override.exemptSubdirs),
    checkDisconnectedIslands: override.checkDisconnectedIslands ?? base.checkDisconnectedIslands,
    checkLifecycleBoundaries: override.checkLifecycleBoundaries ?? base.checkLifecycleBoundaries,
    checkDependencyGravity: override.checkDependencyGravity ?? base.checkDependencyGravity,
    genericBuckets, genericBucketNames, skillDomainAffinity: override.skillDomainAffinity ?? base.skillDomainAffinity,
  };
};

/** Merges v2.62 Distinguished-Engineer invariant overrides (`warn` default, `error` ratchet). */
export const mergeInvariantsV262Config = (
  base: ResolvedGovernanceConfig['lint']['invariants'],
  override?: LintInvariantsV262Config,
): ResolvedGovernanceConfig['lint']['invariants'] => {
  if (!override) return base;
  const mode = override.mode ?? base.mode;
  const fallback = override.mode ?? undefined;

  return {
    mode,
    noReflectAnyEscape: override.noReflectAnyEscape ?? fallback ?? base.noReflectAnyEscape,
    workspaceDepAndDirHygiene: override.workspaceDepAndDirHygiene ?? fallback ?? base.workspaceDepAndDirHygiene,
    noSynonymAliases: override.noSynonymAliases ?? fallback ?? base.noSynonymAliases,
    exhaustiveTypedRegistries: override.exhaustiveTypedRegistries ?? fallback ?? base.exhaustiveTypedRegistries,
    soundTypeGuards: override.soundTypeGuards ?? fallback ?? base.soundTypeGuards,
    lazyNonEntryRoutes: override.lazyNonEntryRoutes ?? fallback ?? base.lazyNonEntryRoutes,
    noStaticDeferredImport: override.noStaticDeferredImport ?? fallback ?? base.noStaticDeferredImport,
    eagerEntryRoutes: override.eagerEntryRoutes ?? base.eagerEntryRoutes,
    allowedFiles: dedupeStrings(base.allowedFiles, override.allowedFiles),
    allowedGhostDirs: dedupeStrings(base.allowedGhostDirs, override.allowedGhostDirs),
  };
};

/** Merges `RFC-001-ZERO-DEP-SHARED-CONTRACTS` and `atomicHydrationAndRouteCommit` overrides. */
export const mergeZeroDepSharedContractsConfig = (base: ResolvedGovernanceConfig['lint']['zeroDepSharedContracts'], override?: LintZeroDepSharedContractsConfig): ResolvedGovernanceConfig['lint']['zeroDepSharedContracts'] =>
  override ? { mode: override.mode ?? base.mode, contractPackages: dedupeStrings(base.contractPackages, override.contractPackages) } : base;

/** Merges `atomicHydrationAndRouteCommit` overrides (`warn` default, `enforce` ratchet). */
export const mergeAtomicHydrationConfig = (base: ResolvedGovernanceConfig['lint']['atomicHydrationAndRouteCommit'], override?: LintAtomicHydrationConfig): ResolvedGovernanceConfig['lint']['atomicHydrationAndRouteCommit'] => override ? { mode: override.mode ?? base.mode } : base;

/** Merges `totalCoupledRegistries` and `closedWorldEnums` overrides. */
export const mergeTotalCoupledRegistriesConfig = (base: ResolvedGovernanceConfig['lint']['totalCoupledRegistries'], override?: LintTotalCoupledRegistriesConfig): ResolvedGovernanceConfig['lint']['totalCoupledRegistries'] => override ? { mode: override.mode ?? base.mode } : base;
export const mergeClosedWorldEnumsConfig = (base: ResolvedGovernanceConfig['lint']['closedWorldEnums'], override?: LintClosedWorldEnumsConfig): ResolvedGovernanceConfig['lint']['closedWorldEnums'] => override ? { mode: override.mode ?? base.mode } : base;

/** Merges `prodBundlePurity` overrides (`warn` default, `enforce` ratchet). */
export const mergeProdBundlePurityConfig = (base: ResolvedGovernanceConfig['lint']['prodBundlePurity'], override?: LintProdBundlePurityConfig): ResolvedGovernanceConfig['lint']['prodBundlePurity'] =>
  override ? { mode: override.mode ?? base.mode, allowMockImports: dedupeStrings(base.allowMockImports, override.allowMockImports), forbiddenPackages: dedupeStrings(base.forbiddenPackages, override.forbiddenPackages) } : base;

/** Merges `uxFloor` static CSS/template overrides. */ export const mergeUxFloorConfig = (base: ResolvedGovernanceConfig['lint']['uxFloor'], override?: LintUxFloorConfig): ResolvedGovernanceConfig['lint']['uxFloor'] => (override ? { mode: override.mode ?? base.mode, minBaseFontSizePx: override.minBaseFontSizePx ?? base.minBaseFontSizePx } : base);
/** Merges `portKernel` overrides. */ export const mergePortKernelConfig = (base: ResolvedGovernanceConfig['lint']['portKernel'], override?: LintPortKernelConfig): ResolvedGovernanceConfig['lint']['portKernel'] => (override ? { mode: override.mode ?? base.mode } : base);

/** Merges `orphanDeferred` AST/graph guard overrides (`warn` default, `enforce` ratchet). */
export const mergeOrphanDeferredConfig = (base: ResolvedGovernanceConfig['lint']['orphanDeferred'], override?: LintOrphanDeferredConfig): ResolvedGovernanceConfig['lint']['orphanDeferred'] =>
  override ? { mode: override.mode ?? base.mode, deferredDirNames: override.deferredDirNames ?? base.deferredDirNames, deferredSubpathPrefixes: override.deferredSubpathPrefixes ?? base.deferredSubpathPrefixes, flagGenericDeferredBucket: override.flagGenericDeferredBucket ?? base.flagGenericDeferredBucket, allowedFiles: dedupeStrings(base.allowedFiles, override.allowedFiles) } : base;

/** Merges `inlineUiCopy`, `configDefaults`, and `regexDiscipline` overrides. */
export const mergeInlineUiCopyConfig = (base: ResolvedGovernanceConfig['lint']['inlineUiCopy'], override?: LintInlineUiCopyConfig): ResolvedGovernanceConfig['lint']['inlineUiCopy'] =>
  override ? { mode: override.mode ?? base.mode, ...(override.copyKeyTupleMode !== undefined ? { copyKeyTupleMode: override.copyKeyTupleMode } : base.copyKeyTupleMode !== undefined ? { copyKeyTupleMode: base.copyKeyTupleMode } : {}), allowedFiles: dedupeStrings(base.allowedFiles, override.allowedFiles) } : base;
export const mergeConfigDefaultsConfig = (base: ResolvedGovernanceConfig['lint']['configDefaults'], override?: LintConfigDefaultsConfig): ResolvedGovernanceConfig['lint']['configDefaults'] =>
  override ? { mode: override.mode ?? base.mode, allowedFiles: dedupeStrings(base.allowedFiles, override.allowedFiles) } : base;
export const mergeRegexDisciplineConfig = (base: ResolvedGovernanceConfig['lint']['regexDiscipline'], override?: LintRegexDisciplineConfig): ResolvedGovernanceConfig['lint']['regexDiscipline'] =>
  override ? { statefulMode: override.statefulMode ?? base.statefulMode, repeatedMode: override.repeatedMode ?? base.repeatedMode, allowedFiles: dedupeStrings(base.allowedFiles, override.allowedFiles) } : base;
