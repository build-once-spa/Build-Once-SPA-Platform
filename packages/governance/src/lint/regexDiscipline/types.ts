import type { InvariantRatchetMode } from '@build-once-spa/contracts/governance';

/** Enforcement mode for `regex-discipline` AST checks. */
export type RegexDisciplineMode = InvariantRatchetMode;

/** Optional user override for `lint.regexDiscipline`. */
export interface LintRegexDisciplineConfig {
  readonly statefulMode?: RegexDisciplineMode;
  readonly repeatedMode?: RegexDisciplineMode;
  readonly allowedFiles?: readonly string[];
}

/** Resolved configuration for `lint.regexDiscipline`. */
export interface ResolvedLintRegexDisciplineConfig {
  readonly statefulMode: RegexDisciplineMode;
  readonly repeatedMode: RegexDisciplineMode;
  readonly allowedFiles: readonly string[];
}

/** Result returned by `checkRegexDiscipline`. */
export interface RegexDisciplineCheckResult {
  readonly warnings: readonly string[];
  readonly violations: readonly string[];
  readonly filesChecked: number;
}
