import type { AgenticTaskClass } from '../profiles/types.ts';
import type { CostClass } from '../router/types.ts';
import type {
  TelemetryCostClass,
  TelemetryGateStatus,
  TelemetryTokenEvidence,
} from './telemetryErrorRegistry.ts';

/** Canonical short cost-class, gate status, and token evidence types (`RFC-007 §4`). */
export type { TelemetryCostClass, TelemetryGateStatus, TelemetryTokenEvidence };

/** Accepted cost-class inputs (short `C0`–`C3` or full router `CostClass`). */
export type TelemetryCostClassInput = TelemetryCostClass | CostClass;

/** Structured input accepted by `buildSessionTelemetryRecord` and `appendSessionTelemetry`. */
export interface SessionTelemetryInput {
  readonly sessionId?: string;
  readonly parentSessionId?: string;
  readonly timestamp?: string;
  readonly repo: string;
  readonly taskClass: AgenticTaskClass;
  readonly toolId: string;
  readonly modelId: string;
  readonly costClass: TelemetryCostClassInput;
  readonly toolsUsed?: readonly string[];
  readonly filesTouchedCount: number;
  readonly commandsRunCount: number;
  readonly gateOutcomes: Readonly<Record<string, TelemetryGateStatus>>;
  readonly handbackCount: number;
  readonly tokenEvidence?: TelemetryTokenEvidence;
  readonly estimatedInputTokens?: number;
  readonly estimatedOutputTokens?: number;
  readonly estimatedUsd?: number;
  readonly durationMs?: number;
}

/** Validated, secret-free JSONL session telemetry record conforming to `RFC-007 Chapter 02 §4`. */
export interface SessionTelemetryRecord {
  readonly sessionId: string;
  readonly parentSessionId?: string;
  readonly timestamp: string;
  readonly repo: string;
  readonly taskClass: AgenticTaskClass;
  readonly toolId: string;
  readonly modelId: string;
  readonly costClass: TelemetryCostClass;
  readonly toolsUsed: readonly string[];
  readonly filesTouchedCount: number;
  readonly commandsRunCount: number;
  readonly gateOutcomes: Readonly<Record<string, TelemetryGateStatus>>;
  readonly handbackCount: number;
  readonly tokenEvidence?: TelemetryTokenEvidence;
  readonly estimatedInputTokens?: number;
  readonly estimatedOutputTokens?: number;
  readonly estimatedUsd?: number;
  readonly durationMs?: number;
}

/** Aggregated observability metrics computed across one or more session telemetry records. */
export interface SessionTelemetrySummary {
  readonly sessionCount: number;
  readonly byCostClass: Readonly<Record<TelemetryCostClass, number>>;
  readonly totalFilesTouched: number;
  readonly totalCommandsRun: number;
  readonly totalHandbacks: number;
  readonly totalEstimatedUsd: number;
  readonly measuredTokensTotal: number;
  readonly estimatedTokensTotal: number;
  readonly totalDurationMs: number;
  readonly allGatesPassedCount: number;
}
