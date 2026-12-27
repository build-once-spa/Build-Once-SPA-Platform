import type {
  ResolvedLintEmptyDirsConfig,
  ResolvedLintSiblingPathsConfig,
  ResolvedLintStrictHygieneConfig,
  ResolvedLintStructureConfig,
} from '../types/index.ts';
import type { ResolvedGovernanceConfig } from '../types/index.ts';

/** Default empty-directory policy used by `DEFAULT_LINT_CONFIG`. */
export const DEFAULT_EMPTY_DIRS_CONFIG: ResolvedLintEmptyDirsConfig = {
  enabled: true,
  mode: 'enforce',
  excludeDirs: [
    '.git',
    'node_modules',
    'dist',
    'dist-lib',
    'dist-legacy',
    'dist-packages',
    'dist-workbench',
    'coverage',
    'cdk.out',
    'archive',
    '.cache',
    '.turbo',
    '.next',
  ],
  allowlist: [],
};

const DEFAULT_SIBLING_REPOS: readonly string[] = Object.freeze([
  'build-once-spa-platform',
  'Build-Once-SPA-Platform',
  'shared-browser-client-components',
  'best-media-software-system-ever',
  'openclient-security-plane',
  'engineering-rfcs',
  'ComputerScienceGuide',
  'ai-context',
  'portfolio',
]);

/** Default sibling-path hygiene policy used by `DEFAULT_LINT_CONFIG`. */
export const DEFAULT_SIBLING_PATHS_CONFIG: ResolvedLintSiblingPathsConfig = {
  enabled: true,
  mode: 'enforce',
  siblingRepos: DEFAULT_SIBLING_REPOS,
  allowedFiles: [],
  excludeGlobs: [
    '**/CHANGELOG.md',
    '**/archive/**',
    '**/post-mortems/**',
    '**/__fixtures__/**',
    '**/__tests__/**',
    'tests/**',
    '**/*.test.ts',
    '**/*.spec.ts',
  ],
};

/** Default strict hygiene policy (`mode: 'off'` for strict backwards compatibility; enable via `'audit'` or `'enforce'`). */
export const DEFAULT_STRICT_HYGIENE_CONFIG: ResolvedLintStrictHygieneConfig = {
  mode: 'off',
  noNonNullAssertion: true,
  noUnsafeTypeAssertion: true,
  noCommentOnlyCatch: true,
  noPlatformMatchMedia: true,
  noInlineStyles: true,
  noRawHexColors: true,
  themeFilePatterns: ['theme', 'token', 'palette'],
  uiDirs: ['views', 'components', 'styles'],
  allowedFiles: [],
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
  directoryLandingReadmes: true,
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

/** Default directory exclusions, readability thresholds, and architectural boundary folders for AST lint. */
export const DEFAULT_LINT_CONFIG: ResolvedGovernanceConfig['lint'] = {
  skipDirs: ['node_modules', 'dist', 'dist-lib', 'dist-legacy', 'dist-packages', 'dist-workbench', '.git', 'cdk.out', 'coverage'],
  allowedCastFiles: [],
  forbiddenImports: [],
  boundaryDirs: {
    platform: ['platform'],
    selectors: ['selectors', 'store'],
    controllers: ['controllers'],
  },
  readability: {
    maxBlockStatements: 7,
    minStatementsForSpanCheck: 4,
    maxBlockLines: 12,
    requireExportedJsDoc: true,
  },
  emptyDirs: DEFAULT_EMPTY_DIRS_CONFIG,
  siblingPaths: DEFAULT_SIBLING_PATHS_CONFIG,
  strictHygiene: DEFAULT_STRICT_HYGIENE_CONFIG,
  structure: DEFAULT_STRUCTURE_CONFIG,
};
