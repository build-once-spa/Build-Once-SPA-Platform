import type { LintDependencyDepthConfig, ResolvedLintDependencyDepthConfig } from './dependencyDepthPolicy.ts';
import type { LintDirectoryLandingReadmesConfig, ResolvedLintDirectoryLandingReadmesConfig, StructureCheckMode } from './directoryLandingPolicy.ts';
import type {
  LintGranularImportsConfig, LintModuleExportsConfig, LintUnusedSymbolsConfig, LintUpwardImportDepthConfig,
  ResolvedLintGranularImportsConfig, ResolvedLintModuleExportsConfig, ResolvedLintUnusedSymbolsConfig, ResolvedLintUpwardImportDepthConfig,
} from './encapsulationPolicy.ts';
import type {
  ResolvedRuntimeEnginesPolicyConfig,
  RuntimeEnginesPolicyConfig,
} from './runtimeEnginesPolicy.ts';

export type {
  DirectoryLandingReadmeExemption, DirectoryLandingReadmesMode, LintDirectoryLandingReadmesConfig,
  ResolvedLintDirectoryLandingReadmesConfig, StructureCheckMode,
} from './directoryLandingPolicy.ts';
export type {
  ResolvedRuntimeEnginesPolicyConfig,
  RuntimeEnginesPolicyConfig,
} from './runtimeEnginesPolicy.ts';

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
  readonly excludeImportsAndJsDoc?: boolean;
  readonly useFormattingInvariantLoc?: boolean;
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
  readonly dependencyDepth?: LintDependencyDepthConfig;
  readonly upwardImportDepth?: LintUpwardImportDepthConfig;
  readonly moduleExports?: LintModuleExportsConfig;
  readonly unusedSymbols?: LintUnusedSymbolsConfig;
  readonly granularImports?: LintGranularImportsConfig;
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
  readonly explicitPackageBoundaries?: boolean;
  readonly cleanNpmTarball?: boolean;
  readonly packageMetadataHygiene?: boolean;
  readonly runtimeEngines?: boolean | RuntimeEnginesPolicyConfig;
  readonly noUnnecessaryJsFiles?: boolean;
  readonly jsFileAllowlist?: readonly string[];
  readonly sourceRoots?: readonly string[];
  readonly allowedFiles?: readonly string[];
  readonly allowedDirs?: readonly string[];
}

/** Fully resolved structural lint policy consumed by `runRfcLint`. */
export interface ResolvedLintStructureConfig {
  readonly mode: StructureCheckMode;
  readonly softMaxLoc: number;
  readonly hardMaxLoc: number;
  readonly excludeImportsAndJsDoc: boolean;
  readonly useFormattingInvariantLoc: boolean;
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
  readonly dependencyDepth: ResolvedLintDependencyDepthConfig;
  readonly upwardImportDepth: ResolvedLintUpwardImportDepthConfig;
  readonly moduleExports: ResolvedLintModuleExportsConfig;
  readonly unusedSymbols: ResolvedLintUnusedSymbolsConfig;
  readonly granularImports: ResolvedLintGranularImportsConfig;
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
  readonly explicitPackageBoundaries: boolean;
  readonly cleanNpmTarball: boolean;
  readonly packageMetadataHygiene: boolean;
  readonly runtimeEngines: ResolvedRuntimeEnginesPolicyConfig;
  readonly noUnnecessaryJsFiles: boolean;
  readonly jsFileAllowlist: readonly string[];
  readonly sourceRoots: readonly string[];
  readonly allowedFiles: readonly string[];
  readonly allowedDirs: readonly string[];
}
