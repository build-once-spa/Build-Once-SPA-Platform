/** Configuration for flagging empty authored directories in the repository lint pass (`#158`). */
export interface LintEmptyDirsConfig {
  readonly enabled?: boolean;
  readonly mode?: 'enforce' | 'audit';
  readonly excludeDirs?: readonly string[];
  readonly allowlist?: readonly string[];
}

/** Fully resolved empty-directory hygiene settings. */
export interface ResolvedLintEmptyDirsConfig {
  readonly enabled: boolean;
  readonly mode: 'enforce' | 'audit';
  readonly excludeDirs: readonly string[];
  readonly allowlist: readonly string[];
}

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
