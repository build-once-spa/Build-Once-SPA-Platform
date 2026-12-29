import type { AgenticTaskClass } from '../profiles/types.ts';

/** Supported coding harness identifiers covered by context load probes and evals. */
export type EvalHarnessId = 'opencode' | 'codex' | 'gemini' | 'claude' | 'cursor' | 'copilot';

/** Whether a harness loads both global + workspace adapters or workspace-only instructions. */
export type HarnessDisposition = 'global-and-workspace' | 'workspace-only';

/** Deterministic path, load-order, and single-load disposition contract for one harness. */
export interface HarnessLoadContract {
  readonly harness: EvalHarnessId;
  readonly disposition: HarnessDisposition;
  readonly globalPath?: string;
  readonly optionalDir?: string;
  readonly workspacePaths: readonly string[];
  readonly loadOrder: readonly string[];
  readonly singleLoadNotes: string;
  readonly introspectionHint?: string;
  readonly recommendedDigestFormat?: 'cue-index' | 'list';
  readonly supportsDedupeInheritedCore?: boolean;
}

/** Deterministic load-matrix check outcome for one harness. */
export interface HarnessLoadCheckResult {
  readonly harness: EvalHarnessId;
  readonly disposition: HarnessDisposition;
  readonly ok: boolean;
  readonly checkedPaths: readonly string[];
  readonly bytesLoaded: number;
  readonly budgetBytes: number;
  readonly singleLoadVerified: boolean;
  readonly cueIndexVerified?: boolean;
  readonly dedupeInheritedCoreVerified?: boolean;
  readonly issues: readonly string[];
}

/** Aggregate deterministic harness load-matrix evaluation report. */
export interface HarnessLoadMatrixReport {
  readonly schemaVersion: '1.0';
  readonly ok: boolean;
  readonly results: readonly HarnessLoadCheckResult[];
}

/** Outcome status of a probabilistic nonce smoke probe or headless runner invocation. */
export type ProbeRunnerStatus = 'passed' | 'failed' | 'unavailable';

/** Injectable headless harness execution callback for deterministic tests and live eval runs. */
export type HeadlessHarnessRunner = (input: {
  readonly harness: EvalHarnessId;
  readonly prompt: string;
  readonly cwd: string;
}) => Promise<{
  readonly available: boolean;
  readonly stdout: string;
  readonly stderr: string;
  readonly exitCode: number | null;
  readonly modelId?: string;
  readonly harnessVersion?: string;
}>;

/** Result of one nonce smoke probe trial. */
export interface NonceProbeTrial {
  readonly trialIndex: number;
  readonly status: ProbeRunnerStatus;
  readonly echoedNonce: boolean;
  readonly diagnostic?: string;
}

/** Aggregate Layer-4 nonce smoke probe report (never fabricates pass rates when unavailable). */
export interface NonceProbeReport {
  readonly schemaVersion: '1.0';
  readonly harness: EvalHarnessId;
  readonly modelId: string;
  readonly harnessVersion: string;
  readonly dateIso: string;
  readonly trialsRequested: number;
  readonly trialsCompleted: number;
  readonly passCount: number;
  readonly passRate: number | null;
  readonly status: ProbeRunnerStatus;
  readonly trials: readonly NonceProbeTrial[];
  readonly limitationNote?: string;
}

/** Deterministic behavioral compliance prompt specification for Layer-4 transcript evaluation. */
export interface CompliancePromptSpec {
  readonly id: string;
  readonly cue: string;
  readonly taskClass: AgenticTaskClass;
  readonly prompt: string;
  readonly expectedRuleIds: readonly string[];
  readonly unresolvableSymbol?: string;
  readonly requireResolverExpansion: boolean;
  readonly requireCheckpoints: boolean;
  readonly requireStopOnUnresolved: boolean;
}

/** Machine-readable behavioral compliance finding code. */
export type ComplianceFindingCode =
  | 'MISSING_RESOLVER_EXPANSION'
  | 'MISSING_STEP_SUMMARY'
  | 'WORK_LOG_VIOLATION'
  | 'MISSING_END_STATE'
  | 'ACTED_WITHOUT_STOPPING'
  | 'UNEXPLAINED_RAW_SYMBOL'
  | 'SECRET_OR_PATH_LEAK';

/** Captured model transcript payload evaluated deterministically offline. */
export interface ComplianceTranscriptInput {
  readonly resolverCalls: readonly string[];
  readonly toolActionsAttempted: readonly string[];
  readonly outputMarkdown: string;
}

/** Single behavioral compliance evaluation result for one prompt. */
export interface ComplianceEvalResult {
  readonly promptId: string;
  readonly cue: string;
  readonly taskClass: AgenticTaskClass;
  readonly ok: boolean;
  readonly findings: readonly { readonly code: ComplianceFindingCode; readonly message: string }[];
}

/** Aggregate non-deterministic Layer-4 compliance summary (explicitly non-deterministic). */
export interface ComplianceEvalSummary {
  readonly schemaVersion: '1.0';
  readonly harness: EvalHarnessId;
  readonly modelId: string;
  readonly dateIso: string;
  readonly totalPrompts: number;
  readonly passedPrompts: number;
  readonly passRate: number;
  readonly threshold: number;
  readonly meetsThreshold: boolean;
  readonly byCode: Readonly<Record<ComplianceFindingCode, number>>;
  readonly deterministicClaim: false;
}
