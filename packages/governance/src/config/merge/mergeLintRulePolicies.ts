import type { LintZeroDepSharedContractsConfig } from '#lint/zeroDepContracts/types.ts';
import type { LintAtomicHydrationConfig } from '#lint/atomicHydration/types.ts';
import type { LintProdBundlePurityConfig } from '#lint/prodBundlePurity/types.ts';
import type { LintUxFloorConfig } from '#lint/uxFloor/types.ts';
import type { LintOrphanDeferredConfig } from '#lint/orphanDeferred/types.ts';
import type { LintTotalCoupledRegistriesConfig } from '#lint/totalCoupledRegistries/types.ts';
import type { LintClosedWorldEnumsConfig } from '#lint/closedWorldEnums/types.ts';
import type { LintPortKernelConfig } from '#lint/portKernel/types.ts';
import type { LintInlineUiCopyConfig } from '#lint/uiCopy/types.ts';
import type { LintConfigDefaultsConfig } from '#lint/configDefaults/types.ts';
import type { LintRegexDisciplineConfig } from '#lint/regexDiscipline/types.ts';
import type { ResolvedGovernanceConfig } from '../types/resolved.ts';

const dedupeStrings = (base: readonly string[], override?: readonly string[]): readonly string[] =>
  override ? [...new Set([...base, ...override])] : base;

/** Grouped policy-merge helpers for optional lint rule packs. */
export const LINT_RULE_MERGERS = Object.freeze({
  mergeZeroDepSharedContractsConfig: (base: ResolvedGovernanceConfig['lint']['zeroDepSharedContracts'], override?: LintZeroDepSharedContractsConfig): ResolvedGovernanceConfig['lint']['zeroDepSharedContracts'] =>
    override ? { mode: override.mode ?? base.mode, contractPackages: dedupeStrings(base.contractPackages, override.contractPackages) } : base,

  mergeAtomicHydrationConfig: (base: ResolvedGovernanceConfig['lint']['atomicHydrationAndRouteCommit'], override?: LintAtomicHydrationConfig): ResolvedGovernanceConfig['lint']['atomicHydrationAndRouteCommit'] =>
    override ? { mode: override.mode ?? base.mode } : base,

  mergeTotalCoupledRegistriesConfig: (base: ResolvedGovernanceConfig['lint']['totalCoupledRegistries'], override?: LintTotalCoupledRegistriesConfig): ResolvedGovernanceConfig['lint']['totalCoupledRegistries'] =>
    override ? { mode: override.mode ?? base.mode } : base,

  mergeClosedWorldEnumsConfig: (base: ResolvedGovernanceConfig['lint']['closedWorldEnums'], override?: LintClosedWorldEnumsConfig): ResolvedGovernanceConfig['lint']['closedWorldEnums'] =>
    override ? { mode: override.mode ?? base.mode } : base,

  mergeProdBundlePurityConfig: (base: ResolvedGovernanceConfig['lint']['prodBundlePurity'], override?: LintProdBundlePurityConfig): ResolvedGovernanceConfig['lint']['prodBundlePurity'] =>
    override ? {
      mode: override.mode ?? base.mode,
      allowMockImports: dedupeStrings(base.allowMockImports, override.allowMockImports),
      forbiddenPackages: dedupeStrings(base.forbiddenPackages, override.forbiddenPackages),
    } : base,

  mergeUxFloorConfig: (base: ResolvedGovernanceConfig['lint']['uxFloor'], override?: LintUxFloorConfig): ResolvedGovernanceConfig['lint']['uxFloor'] =>
    (override ? { mode: override.mode ?? base.mode, minBaseFontSizePx: override.minBaseFontSizePx ?? base.minBaseFontSizePx } : base),

  mergePortKernelConfig: (base: ResolvedGovernanceConfig['lint']['portKernel'], override?: LintPortKernelConfig): ResolvedGovernanceConfig['lint']['portKernel'] =>
    (override ? { mode: override.mode ?? base.mode } : base),

  mergeOrphanDeferredConfig: (base: ResolvedGovernanceConfig['lint']['orphanDeferred'], override?: LintOrphanDeferredConfig): ResolvedGovernanceConfig['lint']['orphanDeferred'] =>
    override ? {
      mode: override.mode ?? base.mode,
      deferredDirNames: override.deferredDirNames ?? base.deferredDirNames,
      deferredSubpathPrefixes: override.deferredSubpathPrefixes ?? base.deferredSubpathPrefixes,
      flagGenericDeferredBucket: override.flagGenericDeferredBucket ?? base.flagGenericDeferredBucket,
      allowedFiles: dedupeStrings(base.allowedFiles, override.allowedFiles),
    } : base,

  mergeInlineUiCopyConfig: (base: ResolvedGovernanceConfig['lint']['inlineUiCopy'], override?: LintInlineUiCopyConfig): ResolvedGovernanceConfig['lint']['inlineUiCopy'] =>
    override ? {
      mode: override.mode ?? base.mode,
      ...(override.copyKeyTupleMode !== undefined ? { copyKeyTupleMode: override.copyKeyTupleMode } : base.copyKeyTupleMode !== undefined ? { copyKeyTupleMode: base.copyKeyTupleMode } : {}),
      allowedFiles: dedupeStrings(base.allowedFiles, override.allowedFiles),
    } : base,

  mergeConfigDefaultsConfig: (base: ResolvedGovernanceConfig['lint']['configDefaults'], override?: LintConfigDefaultsConfig): ResolvedGovernanceConfig['lint']['configDefaults'] =>
    override ? { mode: override.mode ?? base.mode, allowedFiles: dedupeStrings(base.allowedFiles, override.allowedFiles) } : base,

  mergeRegexDisciplineConfig: (base: ResolvedGovernanceConfig['lint']['regexDiscipline'], override?: LintRegexDisciplineConfig): ResolvedGovernanceConfig['lint']['regexDiscipline'] =>
    override ? {
      statefulMode: override.statefulMode ?? base.statefulMode,
      repeatedMode: override.repeatedMode ?? base.repeatedMode,
      allowedFiles: dedupeStrings(base.allowedFiles, override.allowedFiles),
    } : base,
});
