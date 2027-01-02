import type {
  BudgetWindowExtension,
  CircuitBreakerResult,
  EfficiencyBudget,
  EfficiencyCounters,
} from '../budget/types.ts';
import type { HandoffCheckInput } from '../handoff/types/ledger.ts';
import type { HookFindingSeverity } from './hookEnums.ts';

/** Supported hook lifecycle stages for `runAgenticHook` (`#394`, `#650`). */
export type AgenticHookKind = 'pre-commit' | 'pre-push' | 'pre-tool' | 'pr-check' | 'stop';

/** Structured check dimensions composed by the agentic hook runner. */
export type HookDimensionId = 'circuit-breaker' | 'privacy-scan' | 'staged-lint' | 'attribution' | 'handoff-ledger';

/** Severity level attached to an individual hook finding. */
export type { HookFindingSeverity };

/** Single structured finding emitted by a hook dimension check. */
export interface HookFinding {
  readonly code: string;
  readonly severity: HookFindingSeverity;
  readonly message: string;
  readonly path?: string;
}

/** Per-dimension execution outcome inside `AgenticHookReport`. */
export interface HookDimensionResult {
  readonly dimension: HookDimensionId;
  readonly ok: boolean;
  readonly exitCode: 0 | 1 | 2;
  readonly skipped?: boolean;
  readonly summary: string;
  readonly findings: readonly HookFinding[];
}

/** Context passed into injectable privacy, staged-lint, and attribution hook runners. */
export interface HookScanContext {
  readonly kind: AgenticHookKind;
  readonly rootDir: string;
  readonly stagedFiles: readonly string[];
  readonly diffText?: string;
  readonly commitMessage?: string;
}

/** Injectable runner function signature for one hook check dimension. */
export type HookDimensionRunner = (
  ctx: HookScanContext,
) => Promise<HookDimensionResult> | HookDimensionResult;

/** Optional injectable runners overriding default local/CI hook checks for clean testing. */
export interface HookRunners {
  readonly secretPrivacyScan?: HookDimensionRunner;
  readonly stagedLintCheck?: HookDimensionRunner;
  readonly attributionCheck?: HookDimensionRunner;
  readonly handoffLedgerCheck?: HookDimensionRunner;
}

/** Input accepted by `runAgenticHook`. */
export interface RunAgenticHookInput {
  readonly kind: AgenticHookKind;
  readonly rootDir: string;
  readonly toolName?: string;
  readonly counters?: EfficiencyCounters;
  readonly budget?: EfficiencyBudget;
  readonly windowExtension?: Partial<BudgetWindowExtension>;
  readonly statePath?: string;
  readonly stagedFiles?: readonly string[];
  readonly diffText?: string;
  readonly commitMessage?: string;
  readonly handoffLedger?: Omit<HandoffCheckInput, 'rootDir'>;
  readonly runners?: HookRunners;
}

/** Flattened hook finding tagged with its originating dimension. */
export interface TaggedHookFinding extends HookFinding {
  readonly dimension: HookDimensionId;
}

/** Aggregated `schemaVersion: '1.0'` report returned by `runAgenticHook`. */
export interface AgenticHookReport {
  readonly schemaVersion: '1.0';
  readonly kind: AgenticHookKind;
  readonly ok: boolean;
  readonly exitCode: 0 | 1 | 2;
  readonly dimensions: readonly HookDimensionResult[];
  readonly findings: readonly TaggedHookFinding[];
  readonly circuitBreaker?: CircuitBreakerResult;
}
