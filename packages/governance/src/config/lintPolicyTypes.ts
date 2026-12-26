/** Configuration for detecting hardcoded sibling-repository filesystem/executable references (`#266`). */
export interface LintSiblingPathsConfig {
  readonly enabled?: boolean;
  readonly mode?: 'enforce' | 'audit';
  readonly siblingRepos?: readonly string[];
  readonly allowedFiles?: readonly string[];
  readonly excludeGlobs?: readonly string[];
}

/** Fully resolved sibling-repository path check settings. */
export interface ResolvedLintSiblingPathsConfig {
  readonly enabled: boolean;
  readonly mode: 'enforce' | 'audit';
  readonly siblingRepos: readonly string[];
  readonly allowedFiles: readonly string[];
  readonly excludeGlobs: readonly string[];
}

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
