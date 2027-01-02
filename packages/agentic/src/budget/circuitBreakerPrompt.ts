import type { EfficiencyBreach } from './types.ts';

/** Builds a human-readable stop-and-ask prompt for hard or soft circuit-breaker breaches. */
export const buildCircuitBreakerPrompt = (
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
