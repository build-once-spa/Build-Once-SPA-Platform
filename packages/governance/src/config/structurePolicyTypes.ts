import type { StrictHygieneMode } from './strictLintPolicyTypes.ts';

/** Enforcement mode for structural modularity, strict tsconfig, and test-layout lint checks. */
export type StructureCheckMode = StrictHygieneMode;

/** Configuration for RFC-001 structural modularity, barrel/shim, tsconfig strictness, and test-layout checks. */
export interface LintStructureConfig {
  readonly mode?: StructureCheckMode;
  readonly softMaxLoc?: number;
  readonly hardMaxLoc?: number;
  readonly requireBarrels?: boolean;
  readonly noSiblingShims?: boolean;
  readonly oneClassPerFile?: boolean;
  readonly maxFilesPerDir?: number;
  readonly strictTsConfig?: boolean;
  readonly requiredTsCompilerFlags?: readonly string[];
  readonly requireColocatedUnitTests?: boolean;
  readonly domainTypePurity?: boolean;
  readonly noEmptyTypeModules?: boolean;
  readonly noAdHocTypesFiles?: boolean;
  readonly requireTypeBarrelReExport?: boolean;
  readonly runtimeVersionFloor?: boolean;
  readonly workflowStageDag?: boolean;
  readonly directoryLandingReadmes?: boolean;
  readonly sourceRoots?: readonly string[];
  readonly allowedFiles?: readonly string[];
  readonly allowedDirs?: readonly string[];
}

/** Fully resolved structural lint policy consumed by `runRfcLint`. */
export interface ResolvedLintStructureConfig {
  readonly mode: StructureCheckMode;
  readonly softMaxLoc: number;
  readonly hardMaxLoc: number;
  readonly requireBarrels: boolean;
  readonly noSiblingShims: boolean;
  readonly oneClassPerFile: boolean;
  readonly maxFilesPerDir: number;
  readonly strictTsConfig: boolean;
  readonly requiredTsCompilerFlags: readonly string[];
  readonly requireColocatedUnitTests: boolean;
  readonly domainTypePurity: boolean;
  readonly noEmptyTypeModules: boolean;
  readonly noAdHocTypesFiles: boolean;
  readonly requireTypeBarrelReExport: boolean;
  readonly runtimeVersionFloor: boolean;
  readonly workflowStageDag: boolean;
  readonly directoryLandingReadmes: boolean;
  readonly sourceRoots: readonly string[];
  readonly allowedFiles: readonly string[];
  readonly allowedDirs: readonly string[];
}

/** Default structural lint policy (`mode: 'off'` for backwards compatibility; enable via `'audit'` or `'enforce'`). */
export const DEFAULT_STRUCTURE_CONFIG: ResolvedLintStructureConfig = {
  mode: 'off',
  softMaxLoc: 150,
  hardMaxLoc: 250,
  requireBarrels: true,
  noSiblingShims: true,
  oneClassPerFile: true,
  maxFilesPerDir: 15,
  strictTsConfig: true,
  requiredTsCompilerFlags: [
    'strict',
    'noUncheckedIndexedAccess',
    'exactOptionalPropertyTypes',
    'noImplicitReturns',
    'noPropertyAccessFromIndexSignature',
    'verbatimModuleSyntax',
  ],
  requireColocatedUnitTests: true,
  domainTypePurity: true,
  noEmptyTypeModules: true,
  noAdHocTypesFiles: true,
  requireTypeBarrelReExport: true,
  runtimeVersionFloor: true,
  workflowStageDag: true,
  directoryLandingReadmes: true,
  sourceRoots: ['src', 'packages'],
  allowedFiles: [],
  allowedDirs: [],
};
