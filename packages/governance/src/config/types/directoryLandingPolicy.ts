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
