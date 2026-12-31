import type { loadGovernanceConfig } from '#config/loader.ts';
import type { HandoffProbe } from '#context/contextHandoffProbe.ts';
import type { ManifestLoader } from '#context/contextPins.ts';
import type { runCoverageGate } from '#coverage-gate/coverageGate.ts';
import type { analyzeWorkspaceDependencyDepth } from '#lint/dependencyDepthCheck.ts';
import type { runRfcLint } from '#lint/rfcLint.ts';
import type { runParallelTasks } from '#parallel/parallelRunner.ts';
import type { checkRepoQualityContract } from '#pr/prContract.ts';
import type { evaluatePullRequest } from '#pr/prGate.ts';
import type { WatchCiReport } from '#pr/watchCi/types.ts';
import type { loadRfcManifest } from '#rfc/rfcManifestLoader.ts';
import type { runRfcScore } from '#rfc/score/rfcScoreEngine.ts';
import type {
  IssueTrackerAdapter,
  applyClosedIssueDeliveryTransition,
  applyDeliveryTransitionToGithub,
  auditRepoHygiene,
  auditTicketDrift,
  createGitHubTrackerAdapter,
  setupGitHubAppSecrets,
  syncParentIssue,
  upsertIssuesToProjectBoards,
} from '#tracker/index.ts';
import type { runPublishSafetyAudit } from '#validators/index.ts';

/** Parsed CLI flags map mapping `--flag` names to string values or boolean presence. */
export type GovernanceCliFlags = Record<string, string | boolean>;

/** Injectable domain service table passed into `build-once-gov` CLI controllers. */
export interface GovernanceCliServices {
  readonly loadGovernanceConfig: typeof loadGovernanceConfig;
  readonly runRfcLint: typeof runRfcLint;
  readonly analyzeWorkspaceDependencyDepth?: typeof analyzeWorkspaceDependencyDepth;
  readonly runCoverageGate: typeof runCoverageGate;
  readonly runRfcScore: typeof runRfcScore;
  readonly loadRfcManifest: typeof loadRfcManifest;
  readonly checkRepoQualityContract: typeof checkRepoQualityContract;
  readonly evaluatePullRequest: typeof evaluatePullRequest;
  readonly createGitHubTrackerAdapter: typeof createGitHubTrackerAdapter;
  readonly syncParentIssue: typeof syncParentIssue;
  readonly auditTicketDrift: typeof auditTicketDrift;
  readonly auditRepoHygiene: typeof auditRepoHygiene;
  readonly applyDeliveryTransitionToGithub: typeof applyDeliveryTransitionToGithub;
  readonly applyClosedIssueDeliveryTransition: typeof applyClosedIssueDeliveryTransition;
  readonly setupGitHubAppSecrets: typeof setupGitHubAppSecrets;
  readonly upsertIssuesToProjectBoards?: typeof upsertIssuesToProjectBoards;
  readonly runPublishSafetyAudit?: typeof runPublishSafetyAudit;
  readonly runParallelTasks?: typeof runParallelTasks;
  readonly trackerAdapter?: IssueTrackerAdapter;
  readonly resolveEnv: (name: string) => string | undefined;
  /** Optional injected RFC manifest loader used by `context` (offline tests). */
  readonly contextManifestLoader?: ManifestLoader;
  /** Optional injected git/gh probe used by `context handoff`. */
  readonly handoffProbe?: HandoffProbe;
  /** Optional clock for deterministic `context` output. */
  readonly now?: () => Date;
  /** Optional injected fetch implementation for offline CLI controller tests. */
  readonly fetchImpl?: typeof fetch;
  /** Optional warning sink (defaults to `process.stderr.write`) for deprecation notices. */
  readonly warn?: (message: string) => void;
  /** Optional injected notification callback for `watch-ci --notify`. */
  readonly watchCiNotify?: (report: WatchCiReport) => void | Promise<void>;
}

/** Structured JSON payload emitted inside every CLI response envelope. */
export interface GovernanceCliResponseBody<T = unknown> {
  readonly code: number;
  readonly type: string;
  readonly message: string;
  readonly cause?: string;
  readonly data?: T;
}

/** Uniform HTTP-style CLI execution result separating status, raw output, and structured data. */
export interface GovernanceCliResponse<T = unknown> {
  readonly statusCode: number;
  readonly ok: boolean;
  readonly rawText?: string;
  /** Optional explicit process exit code (e.g. `context` usage errors exit 2). */
  readonly exitCode?: number;
  readonly body: GovernanceCliResponseBody<T>;
}

/** Dispatched governance CLI command event carrying parsed flags and injected services. */
export interface GovernanceCliEvent {
  readonly command: string;
  readonly flags: GovernanceCliFlags;
  /** Leading positional arguments (e.g. the `context` subcommand). */
  readonly args?: readonly string[];
  /** Full unparsed token list after the subcommand name for positional/mixed-flag CLIs. */
  readonly rawArgs?: readonly string[];
  readonly cwd: string;
  readonly services: GovernanceCliServices;
}
