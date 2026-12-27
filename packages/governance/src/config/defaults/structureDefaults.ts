import type {
  ResolvedLintDirectoryLandingReadmesConfig,
  ResolvedLintSpaSrcTopologyConfig,
  ResolvedLintStructureConfig,
} from '../types/index.ts';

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
  allowedRootDirs: ['app', 'routes', 'features', 'components', 'shared', 'assets', '__tests__', '__fixtures__'],
  allowedRootFiles: ['index.ts', 'main.ts'],
};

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
  directoryLandingReadmes: DEFAULT_DIRECTORY_LANDING_READMES_CONFIG,
  spaSrcTopology: DEFAULT_SPA_SRC_TOPOLOGY_CONFIG,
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
  sourceRoots: ['src', 'packages'],
  allowedFiles: [],
  allowedDirs: [],
};
