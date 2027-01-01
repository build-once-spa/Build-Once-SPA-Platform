import type { AgenticTaskClass, ContextProfileSpec } from '../profiles/types.ts';
import type { ToolFloorProfile } from '../toolFloor/types.ts';

/** Experimental arm, trial order, and ordering strategy identifiers. */
export type AbArmId = 'T0' | 'T1';
export type AbTrialOrder = 'T0-first' | 'T1-first';
export type AbOrderingMode = 'fixed' | 'interleaved' | 'randomized';

/** Immutable control pack frozen identically across T0 and T1 in a paired trial. */
export interface AbFrozenControlPack {
  readonly taskClass: AgenticTaskClass;
  readonly contextProfile: ContextProfileSpec;
  readonly toolFloor: ToolFloorProfile;
  readonly prompt: string;
  readonly promptSha256: string;
}

/** Pinned commit SHA and runtime metadata for one experimental arm. */
export interface AbArmSpec {
  readonly arm: AbArmId;
  readonly commitSha: string;
  readonly label: string;
  readonly modelId: string;
}

/** Task specification evaluated across both T0 and T1 worktrees. */
export interface AbTrialTask {
  readonly taskId: string;
  readonly prompt: string;
  readonly taskClass: AgenticTaskClass;
  readonly contextProfile?: ContextProfileSpec;
  readonly toolFloor?: ToolFloorProfile;
}

/** Port abstracting git worktree creation and cleanup for clean-room isolation. */
export interface AbWorktreeGitPort {
  addWorktree(repoRoot: string, worktreePath: string, commitSha: string): Promise<void>;
  removeWorktree(repoRoot: string, worktreePath: string): Promise<void>;
}

/** Metrics emitted by executing a single arm of a paired A/B trial. */
export interface AbSingleRunMetrics {
  readonly durationMs: number;
  readonly totalTokens: number;
  readonly stepCount: number;
  readonly firstPassGatePassed: boolean;
  readonly exitCode: number;
}

/** Input passed to the injected trial execution port. */
export interface AbTrialExecutionInput {
  readonly taskId: string;
  readonly arm: AbArmId;
  readonly armSpec: AbArmSpec;
  readonly worktreePath: string;
  readonly controlPack: AbFrozenControlPack;
  readonly pairIndex: number;
}

/** Port executing one arm inside its isolated worktree with a frozen control pack. */
export type AbTrialExecutionPort = (input: AbTrialExecutionInput) => Promise<AbSingleRunMetrics>;

/** Outcome recorded for one arm within a paired A/B trial. */
export interface AbArmOutcome extends AbSingleRunMetrics {
  readonly worktreePath: string;
  readonly commitSha: string;
}

/** Recorded paired trial comparing T0 and T1 under an identical frozen control pack. */
export interface AbTrialRecord {
  readonly pairIndex: number;
  readonly taskId: string;
  readonly order: AbTrialOrder;
  readonly controlPack: AbFrozenControlPack;
  readonly t0: AbArmOutcome;
  readonly t1: AbArmOutcome;
}

/** Configuration options for `runAbWorktreeStudy`. */
export interface AbWorktreeStudyOptions {
  readonly studyId: string;
  readonly repoRoot: string;
  readonly worktreeBaseDir: string;
  readonly t0Spec: AbArmSpec;
  readonly t1Spec: AbArmSpec;
  readonly tasks: readonly AbTrialTask[];
  readonly orderingMode?: AbOrderingMode;
  readonly seed?: number;
  readonly cleanupWorktrees?: boolean;
  readonly git: AbWorktreeGitPort;
  readonly runTrial: AbTrialExecutionPort;
  readonly now?: () => number;
}

/** Deterministic, machine-readable artifact emitted by `runAbWorktreeStudy`. */
export interface AbStudyArtifact {
  readonly schemaVersion: '1.0.0';
  readonly studyId: string;
  readonly createdAt: string;
  readonly repoRoot: string;
  readonly t0Spec: AbArmSpec;
  readonly t1Spec: AbArmSpec;
  readonly orderingMode: AbOrderingMode;
  readonly seed: number;
  readonly trials: readonly AbTrialRecord[];
}

/** Paired summary statistics for a continuous or count metric (delta = T1 - T0). */
export interface PairedMetricSummary {
  readonly n: number;
  readonly t0Mean: number;
  readonly t1Mean: number;
  readonly meanDelta: number;
  readonly medianDelta: number;
  readonly stdDevDelta: number;
  readonly pairedTStat: number;
  readonly wilcoxonWPlus: number;
  readonly wilcoxonWMinus: number;
  readonly wilcoxonSignedRank: number;
  readonly wilcoxonNonZeroN: number;
  readonly bootstrapCi95: readonly [number, number];
}

/** Paired first-pass verification gate pass-rate comparison. */
export interface FirstPassGateSummary {
  readonly n: number;
  readonly t0PassRate: number;
  readonly t1PassRate: number;
  readonly deltaPassRate: number;
  readonly t1OnlyPassCount: number;
  readonly t0OnlyPassCount: number;
}

/** Aggregate statistical summary across all paired trials in an A/B study. */
export interface AbTrialStatsSummary {
  readonly schemaVersion: '1.0.0';
  readonly studyId: string;
  readonly pairCount: number;
  readonly durationMs: PairedMetricSummary;
  readonly totalTokens: PairedMetricSummary;
  readonly stepCount: PairedMetricSummary;
  readonly firstPassGate: FirstPassGateSummary;
}

/** Configuration options for bootstrap confidence interval estimation. */
export interface AbTrialStatsOptions {
  readonly bootstrapSamples?: number;
  readonly seed?: number;
}
