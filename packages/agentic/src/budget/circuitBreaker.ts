import { estimateTranscriptUsage } from './estimator.ts';
import type {
  BudgetWindowExtension,
  CircuitBreakerOptions,
  CircuitBreakerResult,
  EfficiencyBreach,
  EfficiencyBudget,
  EfficiencyCounters,
  EfficiencyDimension,
  EfficiencyThresholdPair,
} from './types.ts';

/** Default `#422` efficiency budget thresholds and read-only handoff tool allowlist. */
export const DEFAULT_EFFICIENCY_BUDGET: EfficiencyBudget = {
  schemaVersion: '1.0',
  tokens: { softWarn: 120_000, hardStop: 200_000 },
  usd: { softWarn: 2.0, hardStop: 5.0 },
  toolCalls: { softWarn: 30, hardStop: 50 },
  consecutiveRetries: { softWarn: 2, hardStop: 3 },
  subagentSpawns: { softWarn: 8, hardStop: 12 },
  allowlistedReadOnlyTools: [
    'read_file',
    'enter_plan_mode',
    'manage_task',
    'update_steps',
    'ask_question',
  ],
};

const nonNeg = (label: string, value: number | undefined): number => {
  const resolved = value ?? 0;
  if (!Number.isFinite(resolved) || resolved < 0) {
    throw new Error(`Invalid ${label}: expected a non-negative finite number, received ${String(value)}.`);
  }

  return resolved;
};

const normalizeExtension = (ext?: Partial<BudgetWindowExtension>): BudgetWindowExtension => {
  return {
    extraTokens: nonNeg('windowExtension.extraTokens', ext?.extraTokens),
    extraUsd: nonNeg('windowExtension.extraUsd', ext?.extraUsd),
    extraCalls: nonNeg('windowExtension.extraCalls', ext?.extraCalls),
  };
};

const checkDimension = (
  dimension: EfficiencyDimension,
  actual: number,
  pair: EfficiencyThresholdPair,
  extension: number,
  breached: EfficiencyBreach[],
): void => {
  const effectiveHard = pair.hardStop + extension;
  const effectiveSoft = pair.softWarn + extension;

  if (actual >= effectiveHard) {
    breached.push({ dimension, level: 'hard', actual, limit: effectiveHard, baseLimit: pair.hardStop });
    return;
  }

  if (actual >= effectiveSoft) {
    breached.push({ dimension, level: 'warn', actual, limit: effectiveSoft, baseLimit: pair.softWarn });
  }
};

const buildStopAndAskPrompt = (
  level: 'warn' | 'block',
  breached: readonly EfficiencyBreach[],
  toolName: string | undefined,
): string => {
  const summary = breached
    .map((b) => `${b.dimension}=${b.actual} (limit=${b.limit})`)
    .join(', ');

  if (level === 'warn') {
    return `Efficiency soft-warning reached (${summary}). Prefer direct verification or summarize progress before spawning more work.`;
  }

  const target = toolName ? ` for tool "${toolName}"` : '';
  return `Efficiency circuit breaker tripped${target} (${summary}). Stop mutating/looping, summarize findings via enter_plan_mode or ask_question, and request a bounded raise with "build-once-agentic budget raise".`;
};

/**
 * Evaluates session counters against `budget` (plus any granted `windowExtension`),
 * allowing allowlisted read-only/handoff tools so agents can stop and ask cleanly.
 */
export const evaluateCircuitBreaker = (
  counters: EfficiencyCounters,
  budget: EfficiencyBudget = DEFAULT_EFFICIENCY_BUDGET,
  options: CircuitBreakerOptions = {},
): CircuitBreakerResult => {
  const usage = estimateTranscriptUsage(counters);
  const ext = normalizeExtension(options.windowExtension);
  const breached: EfficiencyBreach[] = [];

  checkDimension('tokens', usage.tokens, budget.tokens, ext.extraTokens, breached);
  checkDimension('usd', usage.usd, budget.usd, ext.extraUsd, breached);
  checkDimension('toolCalls', nonNeg('toolCalls', counters.toolCalls), budget.toolCalls, ext.extraCalls, breached);
  checkDimension('consecutiveRetries', nonNeg('consecutiveRetries', counters.consecutiveRetries), budget.consecutiveRetries, 0, breached);
  checkDimension('subagentSpawns', nonNeg('subagentSpawns', counters.subagentSpawns), budget.subagentSpawns, 0, breached);

  const toolName = options.toolName?.trim() || undefined;
  const isAllowlisted = toolName !== undefined && budget.allowlistedReadOnlyTools.includes(toolName);
  const hasHard = breached.some((b) => b.level === 'hard');
  const hasWarn = breached.some((b) => b.level === 'warn');
  const base = {
    schemaVersion: '1.0' as const,
    breached,
    usage,
    ...(toolName === undefined ? {} : { toolName }),
  };

  if (hasHard && isAllowlisted) {
    return { ...base, decision: 'allow', code: 'OK', exitCode: 0, stopAndAskPrompt: null, allowlistedToolBypassed: true };
  }
  if (hasHard) {
    return { ...base, decision: 'block', code: 'EFFICIENCY_THRESHOLD_EXCEEDED', exitCode: 2, stopAndAskPrompt: buildStopAndAskPrompt('block', breached, toolName), allowlistedToolBypassed: false };
  }
  if (hasWarn) {
    return { ...base, decision: 'warn', code: 'EFFICIENCY_SOFT_WARN', exitCode: 0, stopAndAskPrompt: buildStopAndAskPrompt('warn', breached, toolName), allowlistedToolBypassed: false };
  }
  return { ...base, decision: 'allow', code: 'OK', exitCode: 0, stopAndAskPrompt: null, allowlistedToolBypassed: false };
};
