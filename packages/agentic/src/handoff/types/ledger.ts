import type { HandoffCheckSeverity } from '../toolSpecs.ts';

/** Parsed `git worktree list --porcelain` entry for one repository worktree. */
export interface WorktreeEntry {
  readonly repoDir: string;
  readonly repoName: string;
  readonly path: string;
  readonly headSha: string | null;
  readonly branch: string | null;
  readonly isBare: boolean;
  readonly isMain: boolean;
}

/** Injectable git and filesystem probe for handoff ledger staleness and worktree checks. */
export interface HandoffLedgerProbe {
  readonly discoverRepos: (rootDir: string, explicitRepos?: readonly string[]) => readonly string[];
  readonly listWorktrees: (repoDir: string) => readonly WorktreeEntry[];
  readonly latestMutationMs: (worktreePath: string) => number | null;
}

/** Finding codes emitted by `checkHandoffLedger`. */
type HandoffCheckFindingCode =
  | 'HANDOFF_MISSING'
  | 'HANDOFF_UPDATED_HEADER_MISSING'
  | 'HANDOFF_UPDATED_HEADER_INVALID'
  | 'HANDOFF_MISSING_SECTION'
  | 'HANDOFF_PDF_MISSING'
  | 'HANDOFF_PDF_INVALID'
  | 'HANDOFF_PDF_STALE'
  | 'HANDOFF_UNRECORDED_WORKTREE'
  | 'HANDOFF_STALE_LAG';

/** Severity level for a handoff ledger check finding. */
export type { HandoffCheckSeverity };

/** Single structured finding produced by `checkHandoffLedger`. */
export interface HandoffCheckFinding {
  readonly code: HandoffCheckFindingCode;
  readonly severity: HandoffCheckSeverity;
  readonly message: string;
  readonly path?: string;
}

/** Input options for `checkHandoffLedger`. */
export interface HandoffCheckInput {
  readonly rootDir: string;
  readonly handoffPath?: string;
  readonly repos?: readonly string[];
  readonly maxLagMinutes?: number;
  readonly strict?: boolean;
  readonly now?: Date;
  readonly probe?: HandoffLedgerProbe;
}

/** Structured report returned by `checkHandoffLedger`. */
export interface HandoffCheckReport {
  readonly schemaVersion: '1.0';
  readonly ok: boolean;
  readonly exitCode: 0 | 1;
  readonly strict: boolean;
  readonly handoffPath: string;
  readonly pdfPath: string;
  readonly updatedAt: string | null;
  readonly latestMutationAt: string | null;
  readonly lagMinutes: number | null;
  readonly maxLagMinutes: number;
  readonly reposScanned: readonly string[];
  readonly worktrees: readonly WorktreeEntry[];
  readonly unrecordedWorktrees: readonly WorktreeEntry[];
  readonly findings: readonly HandoffCheckFinding[];
}

/** PDF renderer callback used by `runHandoffCheckpoint` to generate `HANDOFF.pdf`. */
export type HandoffPdfRenderer = (
  markdownPath: string,
  pdfPath: string,
) => { readonly ok: boolean; readonly error?: string };

/** Input options for `runHandoffCheckpoint`. */
export interface HandoffCheckpointInput {
  readonly rootDir: string;
  readonly handoffPath?: string;
  readonly repos?: readonly string[];
  readonly prs?: readonly string[];
  readonly summary?: string;
  readonly dryRun?: boolean;
  readonly noPdf?: boolean;
  readonly mdToPdfScript?: string;
  readonly now?: Date;
  readonly probe?: HandoffLedgerProbe;
  readonly pdfRenderer?: HandoffPdfRenderer;
}

/** Structured result returned by `runHandoffCheckpoint`. */
export interface HandoffCheckpointResult {
  readonly schemaVersion: '1.0';
  readonly ok: boolean;
  readonly dryRun: boolean;
  readonly handoffPath: string;
  readonly pdfPath: string;
  readonly pdfGenerated: boolean;
  readonly updatedAt: string;
  readonly worktreeCount: number;
  readonly prCount: number;
  readonly markdown: string;
  readonly error?: string;
}
