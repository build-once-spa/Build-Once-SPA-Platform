import type { CircuitBreakerDecision } from './budgetEnums.ts';

/** Soft-warning and hard-stop threshold pair for one efficiency dimension. */
export interface EfficiencyThresholdPair {
  readonly softWarn: number;
  readonly hardStop: number;
}

/** Canonical efficiency dimensions tracked by the `#422` circuit breaker. */
export type EfficiencyDimension =
  | 'tokens'
  | 'usd'
  | 'toolCalls'
  | 'consecutiveRetries'
  | 'subagentSpawns';

/** Configurable efficiency budget policy (`schemaVersion: '1.0'`). */
export interface EfficiencyBudget {
  readonly schemaVersion: '1.0';
  readonly tokens: EfficiencyThresholdPair;
  readonly usd: EfficiencyThresholdPair;
  readonly toolCalls: EfficiencyThresholdPair;
  readonly consecutiveRetries: EfficiencyThresholdPair;
  readonly subagentSpawns: EfficiencyThresholdPair;
  readonly allowlistedReadOnlyTools: readonly string[];
}

/** Input accepted by `estimateTranscriptUsage` (telemetry fields or transcript byte fallback). */
export interface TranscriptUsageInput {
  readonly inputTokens?: number;
  readonly outputTokens?: number;
  readonly totalTokens?: number;
  readonly tokens?: number;
  readonly usd?: number;
  readonly transcriptBytes?: number;
  readonly modelTier?: string;
  readonly perMillionTokens?: number;
}

/** Deterministic token and USD usage estimate with explicit provenance. */
export interface TranscriptUsageEstimate {
  readonly tokens: number;
  readonly usd: number;
  readonly tokenSource: 'telemetry' | 'transcript-bytes';
  readonly usdSource: 'telemetry' | 'rate-estimated';
  readonly modelTier: string;
  readonly perMillionTokens: number;
}

/** Runtime session counters evaluated by the efficiency circuit breaker. */
export interface EfficiencyCounters extends TranscriptUsageInput {
  readonly toolCalls?: number;
  readonly consecutiveRetries?: number;
  readonly subagentSpawns?: number;
}

/** Bounded additive window extension unlocked via `budget raise`. */
export interface BudgetWindowExtension {
  readonly extraTokens: number;
  readonly extraUsd: number;
  readonly extraCalls: number;
}

/** Audit record of one `raiseBudgetWindow` grant persisted in `BudgetState`. */
export interface BudgetWindowGrant extends BudgetWindowExtension {
  readonly grantedAt: string;
  readonly reason: string;
}

/** Persisted JSON state for session efficiency counters and window extensions. */
export interface BudgetState {
  readonly schemaVersion: '1.0';
  readonly updatedAt: string;
  readonly counters: {
    readonly tokens: number;
    readonly usd: number;
    readonly transcriptBytes: number;
    readonly toolCalls: number;
    readonly consecutiveRetries: number;
    readonly subagentSpawns: number;
  };
  readonly windowExtension: BudgetWindowExtension;
  readonly grants: readonly BudgetWindowGrant[];
}

/** Individual threshold breach detected during circuit-breaker evaluation. */
export interface EfficiencyBreach {
  readonly dimension: EfficiencyDimension;
  readonly level: 'warn' | 'hard';
  readonly actual: number;
  readonly limit: number;
  readonly baseLimit: number;
}

/** Gate decision returned by `evaluateCircuitBreaker`. */
export type { CircuitBreakerDecision };

/** Machine-readable status code returned by `evaluateCircuitBreaker`. */
export type CircuitBreakerCode = 'OK' | 'EFFICIENCY_SOFT_WARN' | 'EFFICIENCY_THRESHOLD_EXCEEDED';

/** Optional runtime controls for `evaluateCircuitBreaker`. */
export interface CircuitBreakerOptions {
  readonly toolName?: string;
  readonly windowExtension?: Partial<BudgetWindowExtension>;
}

/** Structured evaluation output from `evaluateCircuitBreaker`. */
export interface CircuitBreakerResult {
  readonly schemaVersion: '1.0';
  readonly decision: CircuitBreakerDecision;
  readonly code: CircuitBreakerCode;
  readonly exitCode: 0 | 2;
  readonly breached: readonly EfficiencyBreach[];
  readonly usage: TranscriptUsageEstimate;
  readonly stopAndAskPrompt: string | null;
  readonly toolName?: string;
  readonly allowlistedToolBypassed: boolean;
}
