import type { StrictHygieneMode } from './lintPolicy.ts';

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
  readonly requireMirroredUnitTests?: boolean;
  readonly coverageScopeAudit?: boolean;
  readonly coverageIncludes?: readonly string[];
  readonly coverageExcludes?: readonly string[];
  readonly coverageDocumentedExclusions?: readonly string[];
  readonly subpathAbsoluteImports?: boolean;
  readonly maxRelativeDepth?: number;
  readonly forbidTsConfigPaths?: boolean;
  readonly compositionRootDefaults?: boolean;
  readonly compositionRootGlobs?: readonly string[];
  readonly envAllowedGlobs?: readonly string[];
  readonly forbiddenRepoPatterns?: readonly string[];
  readonly livingDocsSync?: boolean;
  readonly handoffFreshness?: boolean;
  readonly handoffPath?: string;
  readonly staleHandoffHours?: number;
  readonly assignAtStart?: boolean;
  readonly clickableReferences?: boolean;
  readonly explicitMergeQueues?: boolean;
  readonly livingVisualDocs?: boolean;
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
  readonly requireMirroredUnitTests: boolean;
  readonly coverageScopeAudit: boolean;
  readonly coverageIncludes: readonly string[];
  readonly coverageExcludes: readonly string[];
  readonly coverageDocumentedExclusions: readonly string[];
  readonly subpathAbsoluteImports: boolean;
  readonly maxRelativeDepth: number;
  readonly forbidTsConfigPaths: boolean;
  readonly compositionRootDefaults: boolean;
  readonly compositionRootGlobs: readonly string[];
  readonly envAllowedGlobs: readonly string[];
  readonly forbiddenRepoPatterns: readonly string[];
  readonly livingDocsSync: boolean;
  readonly handoffFreshness: boolean;
  readonly handoffPath: string;
  readonly staleHandoffHours: number;
  readonly assignAtStart: boolean;
  readonly clickableReferences: boolean;
  readonly explicitMergeQueues: boolean;
  readonly livingVisualDocs: boolean;
  readonly sourceRoots: readonly string[];
  readonly allowedFiles: readonly string[];
  readonly allowedDirs: readonly string[];
}
