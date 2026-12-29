import { COST_CLASS_RANK } from './defaultTargets.ts';
import { evaluateHardFilters, toTimestampMs } from './hardFilters.ts';
import { resolveEffectivePolicy, type EffectiveRoutingPolicy } from './policyResolver.ts';
import type {
  AgentTargetSpec,
  OptimizationAdvisory,
  PoolQuotaStatus,
  QuotaPoolSnapshot,
  RejectedCandidateReason,
  ResolvedAgentRoute,
  RoutingPolicy,
  TaskProfile,
} from './types.ts';

const DEFAULT_CONTEXT_BYTES_REQUIRED = 16_384;

const scoreCandidate = (
  candidate: AgentTargetSpec,
  task: TaskProfile,
  pool: PoolQuotaStatus | undefined,
  effective: EffectiveRoutingPolicy,
): number => {
  const remainingPct = pool?.remainingPct ?? 100;
  let costUtility: number;

  if (task.roleTier === 'mechanical') {
    costUtility = candidate.costClass === 'C1_HOSTED_FREE' ? 1.0 : candidate.costClass === 'C0_LOCAL_FREE' ? 0.80 : candidate.costClass === 'C2_SUBSCRIPTION_INCLUDED' ? 0.40 : 0.05;
  } else {
    const lowHeadroomPenalty = candidate.costClass === 'C2_SUBSCRIPTION_INCLUDED' && remainingPct < effective.failoverThresholdPct ? -0.45 : 0;
    costUtility = (candidate.costClass === 'C2_SUBSCRIPTION_INCLUDED' ? 1.0 : candidate.costClass === 'C1_HOSTED_FREE' || candidate.costClass === 'C0_LOCAL_FREE' ? 0.85 : 0.35) + lowHeadroomPenalty;
  }

  const preferredBonus = effective.preferredTargetIds.has(candidate.id) ? 0.15 : 0;
  return (
    effective.costWeight * costUtility +
    effective.capabilityWeight * candidate.capabilityScore +
    effective.freedomWeight * candidate.freedomScore +
    preferredBonus
  );
};

const buildOptimizationAdvisory = (
  selected: AgentTargetSpec,
  task: TaskProfile,
  poolState: QuotaPoolSnapshot,
  effective: EffectiveRoutingPolicy,
): OptimizationAdvisory | null => {
  if (!task.currentTargetId || task.currentTargetId === selected.id) return null;
  const current = effective.targets.find((t) => t.id === task.currentTargetId);
  if (!current) return null;

  const isOffload = (current.costClass === 'C2_SUBSCRIPTION_INCLUDED' || current.costClass === 'C3_PAYG_METERED')
    && (selected.costClass === 'C0_LOCAL_FREE' || selected.costClass === 'C1_HOSTED_FREE');
  if (isOffload) {
    return {
      evidenceKind: 'measured',
      dimension: 'agentic-cost-quota',
      summary: `Optimization Note [agentic-cost-quota]: ${task.roleTier} task on ${current.id} (${current.costClass}) -> offload to ${selected.id} (${selected.costClass}, $0 marginal burn, 0% frontier quota).`,
    };
  }

  const currentPool = poolState.pools[current.quotaPoolId];
  if (currentPool && currentPool.remainingPct < effective.failoverThresholdPct) {
    return {
      evidenceKind: 'measured',
      dimension: 'agentic-cost-quota',
      summary: `Optimization Note [agentic-cost-quota]: ${current.quotaPoolId} at ${currentPool.remainingPct}% (< ${effective.failoverThresholdPct}% failover floor) -> fail over to ${selected.id} via HANDOFF.md to prevent 429 lockout.`,
    };
  }

  return null;
};

/**
 * Pure deterministic multi-tool agent router (`#61`).
 *
 * Boundary invariant: `freedomScore` selects exclusively among sanctioned models,
 * open-source harnesses, and local open-weight runtimes—it never authorizes bypassing
 * sandbox, authentication, CAPTCHA, or `RFC-004 §3.2` privacy/legal rules.
 */
export const resolveAgentTarget = (
  task: TaskProfile,
  poolState: QuotaPoolSnapshot = { pools: {} },
  policy?: RoutingPolicy,
): ResolvedAgentRoute => {
  const effective = resolveEffectivePolicy(policy, task);
  const nowMs = toTimestampMs(poolState.now) ?? Date.now();
  const rejected: RejectedCandidateReason[] = [];
  const scored: { target: AgentTargetSpec; score: number }[] = [];

  for (const candidate of effective.targets) {
    const pool = poolState.pools[candidate.quotaPoolId];
    const rejection = evaluateHardFilters(candidate, task, pool, nowMs, effective, DEFAULT_CONTEXT_BYTES_REQUIRED);
    if (rejection) {
      rejected.push(rejection);
      continue;
    }

    scored.push({ target: candidate, score: scoreCandidate(candidate, task, pool, effective) });
  }

  scored.sort((a, b) => {
    const delta = b.score - a.score;
    if (Math.abs(delta) > 1e-9) return delta;
    const costDelta = COST_CLASS_RANK[a.target.costClass] - COST_CLASS_RANK[b.target.costClass];
    return costDelta !== 0 ? costDelta : a.target.id.localeCompare(b.target.id);
  });

  const selected = scored[0]?.target ?? null;
  if (!selected) {
    return {
      ok: false,
      selected: null,
      fallbacks: [],
      handoffRequired: false,
      rationale: `No eligible agent target satisfied all hard filters for role=${task.roleTier}, data=${task.dataClassification} (${rejected.length} rejected).`,
      optimizationAdvisory: null,
      rejected,
    };
  }

  const fallbacks = scored.slice(1).map((entry) => entry.target);
  const handoffRequired = Boolean(task.currentTargetId && task.currentTargetId !== selected.id);
  const optimizationAdvisory = buildOptimizationAdvisory(selected, task, poolState, effective);

  return {
    ok: true,
    selected,
    fallbacks,
    handoffRequired,
    rationale: `Selected ${selected.id} (${selected.costClass}, ${selected.freedomTier}, freedom=${selected.freedomScore.toFixed(2)}, capability=${selected.capabilityScore.toFixed(2)}) for role=${task.roleTier}, data=${task.dataClassification}.`,
    optimizationAdvisory,
    rejected,
  };
};
