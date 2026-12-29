import type { SessionTelemetryRecord, TelemetryCostClass, TelemetryGateStatus } from '#agentic/observability/types';
import type { AgenticTaskClass } from '#agentic/profiles/types';
import type { DataClassification } from '#agentic/router/types';
import type { ToolCapability } from '#agentic/toolFloor/types';
import type { ResolvedDelegationPolicy, ResolvedSubagentSpec, SubagentHarnessId } from './config.ts';

/** Machine-readable fail-closed denial or failure codes for `delegateTask`. */
export type DelegationDenyCode = 'KILL_SWITCH_ACTIVE' | 'MAX_DEPTH_EXCEEDED' | 'UNKNOWN_SUBAGENT' | 'CAN_DELEGATE_FORBIDDEN' | 'PARENT_NOT_ALLOWED' | 'ZONE_1_FORBIDDEN' | 'TOOL_FLOOR_DENIED' | 'INVALID_HARNESS' | 'EXECUTION_FAILED' | 'INVALID_CHILD_REPORT' | 'CONTEXT_ECHO_MISMATCH' | 'ZONE_1_REQUEST_FORBIDDEN';

/** Compact handoff envelope passed to a delegated child subagent. */
export interface DelegationEnvelope {
  readonly version: 'delegation-envelope.v1';
  readonly parentSessionId: string;
  readonly subagentId: string;
  readonly harness: SubagentHarnessId;
  readonly taskClass: AgenticTaskClass;
  readonly depth: number;
  readonly objective: string;
  readonly workspace: string;
  readonly constraints: readonly string[];
  readonly changedPaths: readonly string[];
  readonly acceptanceChecks: readonly string[];
  readonly allowedCapabilities: readonly ToolCapability[];
  readonly reportSchema: string;
  readonly contextEchoDigest: string;
}

/** Provenance metadata required inside every structured child report. */
export interface DelegationChildReportProvenance {
  readonly subagentId: string;
  readonly harness: SubagentHarnessId;
  readonly modelId: string;
  readonly taskClass: AgenticTaskClass;
  readonly contextEchoDigest: string;
  readonly durationMs?: number;
}

/** Structured child report returned by a delegated subagent. */
export interface DelegationChildReport {
  readonly status: 'pass' | 'fail' | 'blocked';
  readonly summary: string;
  readonly evidence: readonly string[];
  readonly filesTouched: readonly string[];
  readonly zone1Requested: boolean;
  readonly followUps: readonly string[];
  readonly provenance: DelegationChildReportProvenance;
}

/** Result of validating and redacting a child subagent's report. */
export interface DelegationReportValidationResult {
  readonly ok: boolean;
  readonly code?: 'INVALID_CHILD_REPORT' | 'CONTEXT_ECHO_MISMATCH' | 'ZONE_1_REQUEST_FORBIDDEN';
  readonly error?: string;
  readonly report?: DelegationChildReport;
}

/** Deterministic headless CLI command constructed for one of the 5 supported harnesses. */
export interface HeadlessLaunchCommand {
  readonly harness: SubagentHarnessId;
  readonly bin: string;
  readonly args: readonly string[];
  readonly prompt: string;
  readonly cwd: string;
}

/** Raw output returned by a headless launcher executor. */
export interface HeadlessExecutionResult {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
}

/** Injectable executor for running headless harness commands (or mocking in tests). */
export type HeadlessLauncherExecutor = (command: HeadlessLaunchCommand) => Promise<HeadlessExecutionResult>;

/** Input payload for `delegateTask` (CLI `delegate` and MCP `delegate_task`). */
export interface DelegateTaskInput {
  readonly subagentId: string;
  readonly objective: string;
  readonly harness?: SubagentHarnessId;
  readonly workspace?: string;
  readonly repo?: string;
  readonly parentSessionId?: string;
  readonly parentSubagentId?: string;
  readonly depth?: number;
  readonly constraints?: readonly string[];
  readonly changedPaths?: readonly string[];
  readonly acceptanceChecks?: readonly string[];
  readonly requestedTools?: readonly string[];
  readonly zone1Requested?: boolean;
  readonly dataClassification?: DataClassification;
  readonly modelId?: string;
  readonly costClass?: TelemetryCostClass;
  readonly dryRun?: boolean;
}

/** Dependencies and policy context for `delegateTask`. */
export interface DelegateTaskOptions {
  readonly rootDir?: string;
  readonly subagents: Readonly<Record<string, ResolvedSubagentSpec>> | readonly ResolvedSubagentSpec[];
  readonly delegation?: ResolvedDelegationPolicy;
  readonly executor?: HeadlessLauncherExecutor;
  readonly ledgerPath?: string;
  readonly env?: NodeJS.ProcessEnv;
  readonly killSwitchActive?: boolean;
  readonly recordTelemetry?: boolean;
  readonly now?: () => Date;
  readonly idFactory?: () => string;
}

/** Structured outcome returned by `delegateTask`. */
export interface DelegateTaskResult {
  readonly ok: boolean;
  readonly dryRun: boolean;
  readonly code?: DelegationDenyCode;
  readonly message: string;
  readonly gateOutcomes: Readonly<Record<string, TelemetryGateStatus>>;
  readonly envelope?: DelegationEnvelope;
  readonly launchCommand?: HeadlessLaunchCommand;
  readonly report?: DelegationChildReport;
  readonly telemetryRecord?: SessionTelemetryRecord;
  readonly ledgerPath?: string;
}
