import type {
  LintGranularImportsConfig,
  LintModuleExportsConfig,
  LintUnusedSymbolsConfig,
  LintUpwardImportDepthConfig,
  ResolvedLintGranularImportsConfig,
  ResolvedLintModuleExportsConfig,
  ResolvedLintUnusedSymbolsConfig,
  ResolvedLintUpwardImportDepthConfig,
} from '../types/encapsulationPolicy.ts';

const dedupeList = (base: readonly string[], override?: readonly string[]): readonly string[] => {
  if (!override || override.length === 0) return base;
  return [...new Set([...base, ...override])];
};

/** Merges upward relative-import depth overrides while preserving `exactOptionalPropertyTypes`. */
export const mergeUpwardImportDepthConfig = (
  base: ResolvedLintUpwardImportDepthConfig,
  override?: LintUpwardImportDepthConfig,
): ResolvedLintUpwardImportDepthConfig => {
  if (!override) return base;
  const newFiles = override.newFiles ?? base.newFiles;

  return {
    mode: override.mode ?? base.mode,
    maxDepth: override.maxDepth ?? base.maxDepth,
    scope: override.scope ?? base.scope,
    baseRef: override.baseRef ?? base.baseRef,
    ...(newFiles !== undefined ? { newFiles } : {}),
  };
};

/** Merges per-module export ceiling overrides (scalars replace; allowlist unions). */
export const mergeModuleExportsConfig = (
  base: ResolvedLintModuleExportsConfig,
  override?: LintModuleExportsConfig,
): ResolvedLintModuleExportsConfig => {
  if (!override) return base;
  const maxTotalExports = override.maxTotalExports ?? base.maxTotalExports;
  const newFiles = override.newFiles ?? base.newFiles;

  return {
    mode: override.mode ?? base.mode,
    maxValueExports: override.maxValueExports ?? base.maxValueExports,
    ...(maxTotalExports !== undefined ? { maxTotalExports } : {}),
    scope: override.scope ?? base.scope,
    baseRef: override.baseRef ?? base.baseRef,
    ...(newFiles !== undefined ? { newFiles } : {}),
    excludeBarrels: override.excludeBarrels ?? base.excludeBarrels,
    excludeTypeModules: override.excludeTypeModules ?? base.excludeTypeModules,
    excludeTests: override.excludeTests ?? base.excludeTests,
    allowlist: dedupeList(base.allowlist, override.allowlist),
  };
};

/** Merges unused-imports and unused/test-only-exports overrides (scalars replace; allowlist unions). */
export const mergeUnusedSymbolsConfig = (
  base: ResolvedLintUnusedSymbolsConfig,
  override?: LintUnusedSymbolsConfig,
): ResolvedLintUnusedSymbolsConfig => {
  if (!override) return base;
  const newFiles = override.newFiles ?? base.newFiles;

  return {
    mode: override.mode ?? base.mode,
    scope: override.scope ?? base.scope,
    baseRef: override.baseRef ?? base.baseRef,
    ...(newFiles !== undefined ? { newFiles } : {}),
    checkUnusedImports: override.checkUnusedImports ?? base.checkUnusedImports,
    checkUnusedExports: override.checkUnusedExports ?? base.checkUnusedExports,
    includeTestsAsConsumers: override.includeTestsAsConsumers ?? base.includeTestsAsConsumers,
    excludeBarrels: override.excludeBarrels ?? base.excludeBarrels,
    excludeEntrypoints: override.excludeEntrypoints ?? base.excludeEntrypoints,
    allowlist: dedupeList(base.allowlist, override.allowlist),
  };
};

/** Merges granular subpath-import overrides (scalars replace; `allowNamespaceFor` and `allowlist` union). */
export const mergeGranularImportsConfig = (
  base: ResolvedLintGranularImportsConfig,
  override?: LintGranularImportsConfig,
): ResolvedLintGranularImportsConfig => {
  if (!override) return base;
  const newFiles = override.newFiles ?? base.newFiles;

  return {
    mode: override.mode ?? base.mode,
    scope: override.scope ?? base.scope,
    baseRef: override.baseRef ?? base.baseRef,
    ...(newFiles !== undefined ? { newFiles } : {}),
    allowNamespaceFor: dedupeList(base.allowNamespaceFor, override.allowNamespaceFor),
    checkPreferSubpath: override.checkPreferSubpath ?? base.checkPreferSubpath,
    checkNoNamespaceImport: override.checkNoNamespaceImport ?? base.checkNoNamespaceImport,
    checkNoWildcardReexport: override.checkNoWildcardReexport ?? base.checkNoWildcardReexport,
    checkNoLocalWildcardReexport: override.checkNoLocalWildcardReexport ?? base.checkNoLocalWildcardReexport,
    checkStrictTypeOnlyImports: override.checkStrictTypeOnlyImports ?? base.checkStrictTypeOnlyImports,
    checkNoSelfBarrelImport: override.checkNoSelfBarrelImport ?? base.checkNoSelfBarrelImport,
    checkNoUndeclaredBarrelFile: override.checkNoUndeclaredBarrelFile ?? base.checkNoUndeclaredBarrelFile,
    checkNoInternalBarrelImport: override.checkNoInternalBarrelImport ?? base.checkNoInternalBarrelImport,
    allowlist: dedupeList(base.allowlist, override.allowlist),
  };
};
