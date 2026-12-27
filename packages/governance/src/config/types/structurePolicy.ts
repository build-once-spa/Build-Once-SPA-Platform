import type { StrictHygieneMode } from './lintPolicy.ts';

/** Enforcement mode for structural modularity, strict tsconfig, and test-layout lint checks. */
export type StructureCheckMode = StrictHygieneMode;

/** Enforcement mode for curated directory landing README checks (`inherit` follows `lint.structure.mode`). */
export type DirectoryLandingReadmesMode = 'inherit' | StructureCheckMode;

/** Reason-bearing exemption for a curated directory landing README finding. */
export interface DirectoryLandingReadmeExemption {
  readonly path: string;
  readonly reason: string;
  readonly sunsetIssue?: string;
}

/** Configuration for curated documentation-directory landing README auditing (`RFC-001-DIRECTORY-LANDING-README`). */
export interface LintDirectoryLandingReadmesConfig {
  readonly enabled?: boolean;
  readonly mode?: DirectoryLandingReadmesMode;
  readonly includeDirs?: readonly string[];
  readonly excludeDirs?: readonly string[];
  readonly exemptions?: readonly DirectoryLandingReadmeExemption[];
}

/** Fully resolved curated directory landing README policy. */
export interface ResolvedLintDirectoryLandingReadmesConfig {
  readonly enabled: boolean;
  readonly mode: DirectoryLandingReadmesMode;
  readonly includeDirs: readonly string[];
  readonly excludeDirs: readonly string[];
  readonly exemptions: readonly DirectoryLandingReadmeExemption[];
}

/** Configuration for feature-first browser SPA `src/` topology enforcement (`#367`). */
export interface LintSpaSrcTopologyConfig {
  readonly mode?: StructureCheckMode;
  readonly roots?: readonly string[];
  readonly allowedRootDirs?: readonly string[];
  readonly allowedRootFiles?: readonly string[];
}

/** Fully resolved feature-first browser SPA `src/` topology policy. */
export interface ResolvedLintSpaSrcTopologyConfig {
  readonly mode: StructureCheckMode;
  readonly roots: readonly string[];
  readonly allowedRootDirs: readonly string[];
  readonly allowedRootFiles: readonly string[];
}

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
  readonly directoryLandingReadmes?: boolean | LintDirectoryLandingReadmesConfig;
  readonly spaSrcTopology?: LintSpaSrcTopologyConfig;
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
  readonly directoryLandingReadmes: ResolvedLintDirectoryLandingReadmesConfig;
  readonly spaSrcTopology: ResolvedLintSpaSrcTopologyConfig;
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
