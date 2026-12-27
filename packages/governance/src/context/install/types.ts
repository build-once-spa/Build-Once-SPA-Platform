/** Supported context harness installation paths (one verified mapping). */
export interface ContextHarnessInstallTarget {
  readonly harness: 'opencode' | 'codex' | 'gemini' | 'claude' | 'cursor' | 'copilot';
  readonly scope: 'global' | 'workspace';
  readonly path: string;
  readonly optionalDir?: string;
}

/** Injectable root directories for deterministic install layouts/drift tests. */
export interface ContextInstallRoots {
  readonly homeDir: string;
  readonly workspaceDir: string;
}

/** Declarative copy mapping from a canonical source file to an installed path. */
export interface ContextInstallFileSpec {
  readonly from: string;
  readonly to: string;
  readonly optionalDir?: string;
}

/** Declarative pointer file with exact canonical text. */
export interface ContextInstallPointerSpec {
  readonly path: string;
  readonly content: string;
}

/** Declarative recursive directory sync mapping. */
export interface ContextInstallDirectorySpec {
  readonly from: string;
  readonly to: string;
}

/** Complete declarative install plan evaluated by drift/apply helpers. */
export interface ContextInstallPlan {
  readonly files: readonly ContextInstallFileSpec[];
  readonly directories?: readonly ContextInstallDirectorySpec[];
  readonly pointers?: readonly ContextInstallPointerSpec[];
}

/** Stable drift codes for installed-state comparison. */
export type ContextInstallDriftKind =
  | 'canonical-source-missing'
  | 'missing-installed-file'
  | 'stale-installed-file'
  | 'missing-directory-file'
  | 'stale-directory-file'
  | 'missing-pointer'
  | 'stale-pointer';

/** One difference between installed state and canonical install plan. */
export interface ContextInstallDrift {
  readonly kind: ContextInstallDriftKind;
  readonly path: string;
  readonly expectedFrom?: string;
}

/** Deterministic read-only installed-state report. */
export interface ContextInstallReport {
  readonly ok: boolean;
  readonly checked: number;
  readonly drift: readonly ContextInstallDrift[];
}

/** Result of applying an install plan. */
export interface ContextInstallApplyResult {
  readonly actions: readonly string[];
  readonly written: number;
  readonly skipped: number;
}
