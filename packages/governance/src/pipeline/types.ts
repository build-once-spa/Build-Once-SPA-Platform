import type { VcsKind } from '../vcs/types.ts';

/** Canonical stage classification for a `PipelineStepSpec`. */
export type PipelineStageKind = 'typecheck' | 'lint' | 'quality' | 'test' | 'build' | 'custom';

/** Single deterministic verification step in a `PipelineSpec` IR. */
export interface PipelineStepSpec {
  readonly id: string;
  readonly kind: PipelineStageKind;
  readonly command: string;
  readonly required: boolean;
}

/** Minimal CI-agnostic `PipelineSpec` IR (#603 S1 seed). */
export interface PipelineSpec {
  readonly schemaVersion: '1.0';
  readonly name: string;
  readonly nodeFloor: string;
  readonly steps: readonly PipelineStepSpec[];
  readonly requireCleanTree: boolean;
  readonly requireLockfileParity: boolean;
}

/** Finding emitted when a workspace manifest disagrees with `package-lock.json`. */
export interface LockfileParityFinding {
  readonly packageJsonPath: string;
  readonly dependencyName: string;
  readonly declaredRange: string;
  readonly lockedVersion: string | null;
  readonly reason: 'missing-in-lockfile' | 'invalid-lockfile' | 'range-mismatch';
}

/** Result of `checkOfflineLockfileParity`. */
export interface LockfileParityReport {
  readonly ok: boolean;
  readonly lockfilePath: string;
  readonly checkedPackages: number;
  readonly checkedDependencies: number;
  readonly findings: readonly LockfileParityFinding[];
}

/** Verification stamp persisted at `.build-once/verified-tree.json`. */
export interface VerifiedTreeStamp {
  readonly schemaVersion: '1.0';
  readonly treeSha: string;
  readonly headSha: string | null;
  readonly vcsKind: VcsKind;
  readonly pipelineHash: string;
  readonly verifiedAt: string;
  readonly passedSteps: readonly string[];
}

/** Result of `verifyTreeStamp`. */
export interface VerifiedTreeCheckResult {
  readonly ok: boolean;
  readonly stampPath: string;
  readonly reason: string;
  readonly stamp: VerifiedTreeStamp | null;
}
