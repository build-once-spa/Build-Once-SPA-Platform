import type { STALE_BASE_FINDING_CODE } from '#config/defaults/staleBaseDefaults.ts';
import type { DiffSizeRemediation } from '../pr/diffRemediation.ts';

/** Supported code-hosting and local diff providers for `ChangesetProviderAdapter`. */
export type ChangesetProviderKind = 'github-pr' | 'gitlab-mr' | 'local-git';

/** Provider-specific reference locating a changeset to inspect. */
export type ChangesetRef =
  | {
      readonly provider: 'github-pr';
      readonly owner: string;
      readonly repo: string;
      readonly number: number;
    }
  | {
      readonly provider: 'gitlab-mr';
      readonly projectPath: string;
      readonly iid: number;
    }
  | {
      readonly provider: 'local-git';
      readonly baseRef?: string;
      readonly headRef?: string;
    };

/** Git runner signature used by local git adapters and freshness probes. */
export type GitRunner = (args: readonly string[], cwd: string) => string;

/** Merge-base staleness and conflict risk telemetry for `STALE_BASE_BRANCH`. */
export interface StaleBaseBranchMetrics {
  readonly baseRef: string;
  readonly headRef?: string;
  readonly commitsBehind: number;
  readonly mergeBaseAgeHours?: number;
  readonly hasConflict?: boolean;
  readonly conflictingFiles?: readonly string[];
}

/** Changed file metadata evaluated for diff-size budgets and publish-safety hygiene. */
export interface ChangesetFileDiff {
  readonly path: string;
  readonly additions?: number;
  readonly deletions?: number;
  readonly patch?: string;
}

/** Canonical provider-agnostic changeset payload evaluated by `evaluateChangeset`. */
export interface ChangesetInput {
  readonly title: string;
  readonly body: string;
  readonly author?: string;
  readonly headBranch?: string;
  readonly baseBranch?: string;
  readonly labels?: readonly string[];
  readonly linkedTicketRefs?: readonly string[];
  /** @deprecated Use `linkedTicketRefs` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
  readonly linkedIssueRefs?: readonly string[];
  readonly changedFiles?: readonly ChangesetFileDiff[];
  readonly rootDir?: string;
  readonly provider?: ChangesetProviderKind;
  readonly url?: string;
  readonly baseFreshness?: StaleBaseBranchMetrics;
}

/** Machine-readable policy finding codes emitted by `evaluateChangeset`. */
export type ChangesetFindingCode =
  | 'MISSING_BODY_SECTIONS'
  | 'INVALID_CONVENTIONAL_TITLE'
  | 'MISSING_TICKET_LINK'
  | 'UNJUSTIFIED_TICKET_EXEMPTION'
  | 'DIFF_SIZE_WARN'
  | 'DIFF_SIZE_MAX'
  | 'FORBIDDEN_FILE'
  | 'FORBIDDEN_CONTENT'
  | 'MISSING_VISUAL_EVIDENCE'
  | 'RELATIVE_VISUAL_EVIDENCE_PATH'
  | 'PREVIEW_TESTING_WARN'
  | 'PREVIEW_TESTING_ERROR'
  | 'OPERATIONAL_CHECKLIST_WARN'
  | 'OPERATIONAL_CHECKLIST_ERROR'
  | 'CONDITIONAL_BODY_SECTION_WARN'
  | 'CONDITIONAL_BODY_SECTION_ERROR'
  | 'WORKFLOW_RULESET_PARITY_WARN'
  | 'ESCAPED_NEWLINE_IN_PR_BODY'
  | 'UNJUSTIFIED_ESCAPE_HATCH'
  | 'MISSING_CHANGESET_FILE'
  | 'UNCOVERED_PUBLISHABLE_PACKAGE'
  | typeof STALE_BASE_FINDING_CODE;

/** Individual check violation or warning emitted by `evaluateChangeset`. */
export interface ChangesetFinding {
  readonly code: ChangesetFindingCode;
  readonly severity: 'error' | 'warn';
  readonly message: string;
}

/** Structured evaluation summary returned by `evaluateChangeset`. */
export interface ChangesetReport {
  readonly ok: boolean;
  readonly ticketExemptReason: string | null;
  readonly detectedTicketRefs: readonly string[];
  readonly countedDiffLines: number;
  readonly findings: readonly ChangesetFinding[];
  readonly remediation?: DiffSizeRemediation;
}

/** Provider-agnostic port implemented by GitHub PR, GitLab MR, and local git diff adapters. */
export interface ChangesetProviderAdapter {
  readonly provider: ChangesetProviderKind;
  getChangeset(ref: ChangesetRef): Promise<ChangesetInput>;
}
