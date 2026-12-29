import type {
  ResolvedLintGranularImportsConfig,
  ResolvedLintModuleExportsConfig,
  ResolvedLintUnusedSymbolsConfig,
  ResolvedLintUpwardImportDepthConfig,
} from '../types/encapsulationPolicy.ts';

/** Default upward relative-import depth policy (`mode: 'off'` for backwards compatibility). */
export const DEFAULT_UPWARD_IMPORT_DEPTH_CONFIG: ResolvedLintUpwardImportDepthConfig = {
  mode: 'off',
  maxDepth: 2,
  scope: 'new-files',
  baseRef: 'origin/main',
};

/** Default per-module export ceiling policy (`mode: 'off'` for backwards compatibility). */
export const DEFAULT_MODULE_EXPORTS_CONFIG: ResolvedLintModuleExportsConfig = {
  mode: 'off',
  maxValueExports: 4,
  scope: 'new-files',
  baseRef: 'origin/main',
  excludeBarrels: true,
  excludeTypeModules: true,
  excludeTests: true,
  allowlist: [],
};

/** Default strict unused-imports and unused/test-only-exports policy (`mode: 'off'` for backwards compatibility). */
export const DEFAULT_UNUSED_SYMBOLS_CONFIG: ResolvedLintUnusedSymbolsConfig = {
  mode: 'off',
  scope: 'new-files',
  baseRef: 'origin/main',
  checkUnusedImports: true,
  checkUnusedExports: true,
  includeTestsAsConsumers: false,
  excludeBarrels: true,
  excludeEntrypoints: true,
  allowlist: [],
};

/** Default granular subpath import and import-hygiene policy (`mode: 'off'` for backwards compatibility). */
export const DEFAULT_GRANULAR_IMPORTS_CONFIG: ResolvedLintGranularImportsConfig = {
  mode: 'off',
  scope: 'new-files',
  baseRef: 'origin/main',
  allowNamespaceFor: ['node:*', 'typescript'],
  checkPreferSubpath: true,
  checkNoNamespaceImport: true,
  checkNoWildcardReexport: true,
  checkNoLocalWildcardReexport: true,
  checkStrictTypeOnlyImports: true,
  checkNoSelfBarrelImport: true,
  checkNoUndeclaredBarrelFile: false,
  checkNoInternalBarrelImport: false,
  allowlist: [],
};
