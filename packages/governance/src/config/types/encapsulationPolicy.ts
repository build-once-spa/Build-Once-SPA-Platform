import type { InvariantRatchetMode } from '@build-once-spa/contracts/governance';

/** Enforcement mode for module encapsulation, upward-import depth, and unused-symbol guardrails. */
export type EncapsulationCheckMode = InvariantRatchetMode;

/** File scope targeted by encapsulation guardrails (`new-files` checks branch additions; `all` scans the repo). */
export type EncapsulationCheckScope = 'new-files' | 'all';

/** Configurable upward relative-import depth guardrail (`#447`). */
export interface LintUpwardImportDepthConfig {
  readonly mode?: EncapsulationCheckMode;
  readonly maxDepth?: number;
  readonly scope?: EncapsulationCheckScope;
  readonly baseRef?: string;
  readonly newFiles?: readonly string[];
}

/** Fully resolved upward relative-import depth policy. */
export interface ResolvedLintUpwardImportDepthConfig {
  readonly mode: EncapsulationCheckMode;
  readonly maxDepth: number;
  readonly scope: EncapsulationCheckScope;
  readonly baseRef: string;
  readonly newFiles?: readonly string[];
}

/** Configurable per-module export ceiling guardrail (`#447`). */
export interface LintModuleExportsConfig {
  readonly mode?: EncapsulationCheckMode;
  readonly maxValueExports?: number;
  readonly maxTotalExports?: number;
  readonly scope?: EncapsulationCheckScope;
  readonly baseRef?: string;
  readonly newFiles?: readonly string[];
  readonly excludeBarrels?: boolean;
  readonly excludeTypeModules?: boolean;
  readonly excludeTests?: boolean;
  readonly allowlist?: readonly string[];
}

/** Fully resolved per-module export ceiling policy. */
export interface ResolvedLintModuleExportsConfig {
  readonly mode: EncapsulationCheckMode;
  readonly maxValueExports: number;
  readonly maxTotalExports?: number;
  readonly scope: EncapsulationCheckScope;
  readonly baseRef: string;
  readonly newFiles?: readonly string[];
  readonly excludeBarrels: boolean;
  readonly excludeTypeModules: boolean;
  readonly excludeTests: boolean;
  readonly allowlist: readonly string[];
}

/** Configurable unused-imports and unused/test-only-exports guardrail (`#447`). */
export interface LintUnusedSymbolsConfig {
  readonly mode?: EncapsulationCheckMode;
  readonly scope?: EncapsulationCheckScope;
  readonly baseRef?: string;
  readonly newFiles?: readonly string[];
  readonly checkUnusedImports?: boolean;
  readonly checkUnusedExports?: boolean;
  readonly includeTestsAsConsumers?: boolean;
  readonly excludeBarrels?: boolean;
  readonly excludeEntrypoints?: boolean;
  readonly allowlist?: readonly string[];
}

/** Fully resolved unused-imports and unused/test-only-exports policy. */
export interface ResolvedLintUnusedSymbolsConfig {
  readonly mode: EncapsulationCheckMode;
  readonly scope: EncapsulationCheckScope;
  readonly baseRef: string;
  readonly newFiles?: readonly string[];
  readonly checkUnusedImports: boolean;
  readonly checkUnusedExports: boolean;
  readonly includeTestsAsConsumers: boolean;
  readonly excludeBarrels: boolean;
  readonly excludeEntrypoints: boolean;
  readonly allowlist: readonly string[];
}

/** Configurable granular subpath imports, namespace/reexport bans, type-only imports, and self-barrel guardrails (`#451`). */
export interface LintGranularImportsConfig {
  readonly mode?: EncapsulationCheckMode;
  readonly scope?: EncapsulationCheckScope;
  readonly baseRef?: string;
  readonly newFiles?: readonly string[];
  readonly allowNamespaceFor?: readonly string[];
  readonly checkPreferSubpath?: boolean;
  readonly checkNoNamespaceImport?: boolean;
  readonly checkNoWildcardReexport?: boolean;
  readonly checkNoLocalWildcardReexport?: boolean;
  readonly checkStrictTypeOnlyImports?: boolean;
  readonly checkNoSelfBarrelImport?: boolean;
  readonly checkNoUndeclaredBarrelFile?: boolean;
  readonly checkNoInternalBarrelImport?: boolean;
  readonly allowlist?: readonly string[];
}

/** Fully resolved granular subpath imports and import-hygiene policy. */
export interface ResolvedLintGranularImportsConfig {
  readonly mode: EncapsulationCheckMode;
  readonly scope: EncapsulationCheckScope;
  readonly baseRef: string;
  readonly newFiles?: readonly string[];
  readonly allowNamespaceFor: readonly string[];
  readonly checkPreferSubpath: boolean;
  readonly checkNoNamespaceImport: boolean;
  readonly checkNoWildcardReexport: boolean;
  readonly checkNoLocalWildcardReexport: boolean;
  readonly checkStrictTypeOnlyImports: boolean;
  readonly checkNoSelfBarrelImport: boolean;
  readonly checkNoUndeclaredBarrelFile: boolean;
  readonly checkNoInternalBarrelImport: boolean;
  readonly allowlist: readonly string[];
}
