import type { ResolvedLintDependencyDepthConfig } from '../types/dependencyDepthPolicy.ts';
import type { ResolvedRuntimeEnginesPolicyConfig } from '../types/runtimeEnginesPolicy.ts';
import type {
  ResolvedLintDirectoryLandingReadmesConfig,
  ResolvedLintSpaSrcTopologyConfig,
  ResolvedLintStructureConfig,
} from '../types/structurePolicy.ts';
import {
  DEFAULT_GRANULAR_IMPORTS_CONFIG,
  DEFAULT_MODULE_EXPORTS_CONFIG,
  DEFAULT_UNUSED_SYMBOLS_CONFIG,
  DEFAULT_UPWARD_IMPORT_DEPTH_CONFIG,
} from './encapsulationDefaults.ts';

/** Default curated docs/hub directories checked for landing READMEs. */
export const DEFAULT_DIRECTORY_LANDING_README_INCLUDE_DIRS: readonly string[] = Object.freeze([
  'docs',
  'rfcs',
  'adr',
  'adrs',
  'decisions',
]);

/** Default generated, asset, and test directory exclusions for landing README checks. */
export const DEFAULT_DIRECTORY_LANDING_README_EXCLUDE_DIRS: readonly string[] = Object.freeze([
  'node_modules',
  'dist',
  'dist-*',
  'coverage',
  'cdk.out',
  '.git',
  'assets',
  'images',
  'img',
  'fonts',
  'icons',
  'media',
  'generated',
  '__tests__',
  '__fixtures__',
]);

/** Default curated directory landing README policy (`mode: 'inherit'` follows structure mode). */
export const DEFAULT_DIRECTORY_LANDING_READMES_CONFIG: ResolvedLintDirectoryLandingReadmesConfig = {
  enabled: true,
  mode: 'inherit',
  includeDirs: DEFAULT_DIRECTORY_LANDING_README_INCLUDE_DIRS,
  excludeDirs: DEFAULT_DIRECTORY_LANDING_README_EXCLUDE_DIRS,
  exemptions: [],
};

/** Default feature-first SPA src topology policy (`mode: 'off'` for opt-in adoption). */
export const DEFAULT_SPA_SRC_TOPOLOGY_CONFIG: ResolvedLintSpaSrcTopologyConfig = {
  mode: 'off',
  roots: ['src'],
  allowedRootDirs: [
    'app',
    'routes',
    'features',
    'components',
    'shared',
    'assets',
    '__tests__',
    '__fixtures__',
  ],
  allowedRootFiles: ['index.ts', 'main.ts'],
};

/** Default workspace package dependency-depth policy (`mode: 'off'` for backwards compatibility). */
export const DEFAULT_DEPENDENCY_DEPTH_CONFIG: ResolvedLintDependencyDepthConfig = {
  mode: 'off',
  packagesDir: 'packages',
  warnDepth: 3,
  maxDepth: 4,
  excludePackages: [],
};

/** Default 3-class `engines` / `devEngines` runtime policy (`enabled: false` for opt-in adoption). */
export const DEFAULT_RUNTIME_ENGINES_CONFIG: ResolvedRuntimeEnginesPolicyConfig = {
  enabled: false,
  nativeAddonAllowlist: [],
  minNodeLtsMajor: 22,
  minCliNodeRange: '>=22.18.0',
  classAAllowEnginesPackages: [],
};

/** Default structural lint policy (`mode: 'off'` for backwards compatibility; enable via `'audit'` or `'enforce'`). */
export const DEFAULT_STRUCTURE_CONFIG: ResolvedLintStructureConfig = {
  mode: 'off',
  softMaxLoc: 150,
  hardMaxLoc: 250,
  excludeImportsAndJsDoc: true,
  useFormattingInvariantLoc: true,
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
  directoryLandingReadmes: DEFAULT_DIRECTORY_LANDING_READMES_CONFIG,
  spaSrcTopology: DEFAULT_SPA_SRC_TOPOLOGY_CONFIG,
  dependencyDepth: DEFAULT_DEPENDENCY_DEPTH_CONFIG,
  upwardImportDepth: DEFAULT_UPWARD_IMPORT_DEPTH_CONFIG,
  moduleExports: DEFAULT_MODULE_EXPORTS_CONFIG,
  unusedSymbols: DEFAULT_UNUSED_SYMBOLS_CONFIG,
  granularImports: DEFAULT_GRANULAR_IMPORTS_CONFIG,
  requireMirroredUnitTests: false,
  coverageScopeAudit: false,
  coverageIncludes: [],
  coverageExcludes: [],
  coverageDocumentedExclusions: [],
  subpathAbsoluteImports: false,
  maxRelativeDepth: 1,
  forbidTsConfigPaths: true,
  compositionRootDefaults: false,
  compositionRootGlobs: [],
  envAllowedGlobs: [],
  forbiddenRepoPatterns: [],
  livingDocsSync: false,
  handoffFreshness: false,
  handoffPath: 'HANDOFF.md',
  staleHandoffHours: 48,
  assignAtStart: false,
  clickableReferences: false,
  explicitMergeQueues: false,
  livingVisualDocs: false,
  explicitPackageBoundaries: false,
  cleanNpmTarball: false,
  packageMetadataHygiene: false,
  runtimeEngines: DEFAULT_RUNTIME_ENGINES_CONFIG,
  noUnnecessaryJsFiles: false,
  jsFileAllowlist: [],
  sourceRoots: ['src', 'packages'],
  allowedFiles: [],
  allowedDirs: [],
};
