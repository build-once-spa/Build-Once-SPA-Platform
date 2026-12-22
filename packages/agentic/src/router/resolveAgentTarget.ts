import {
  COST_CLASS_RANK,
  FREEDOM_TIER_FLOORS,
  ROLE_CAPABILITY_FLOORS,
} from './defaultTargets.ts';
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
} from './routerTypes.ts';

const DEFAULT_CONTEXT_BYTES_REQUIRED = 16_384;

function toTimestampMs(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;

  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function evaluateHardFilters(
  candidate: AgentTargetSpec,
  task: TaskProfile,
  pool: PoolQuotaStatus | undefined,
  nowMs: number,
  effective: EffectiveRoutingPolicy,
): RejectedCandidateReason | null {
  if (effective.disabledTargetIds.has(candidate.id)) {
    return { targetId: candidate.id, code: 'DISABLED_BY_POLICY', reason: 'Disabled by routing policy override.' };
  }

  if (candidate.adOrTrainingFunded && task.dataClassification !== 'public-oss') {
    return { targetId: candidate.id, code: 'PRIVACY_EGRESS_DENIED', reason: `RFC-004 §3.2 blocks ad/training-funded tier on ${task.dataClassification}.` };
  }

  if (task.dataClassification === 'restricted-local' && candidate.costClass !== 'C0_LOCAL_FREE') {
    return { targetId: candidate.id, code: 'PRIVACY_EGRESS_DENIED', reason: 'RFC-004 §3.2 restricts restricted-local tasks to C0_LOCAL_FREE targets.' };
  }

  const copilotPrivateAllowed = candidate.id === 'github-copilot-free' && effective.allowCopilotPrivateRepo && task.dataClassification === 'private-repo';
  if (!copilotPrivateAllowed && !candidate.safeDataClasses.includes(task.dataClassification)) {
    return { targetId: candidate.id, code: 'PRIVACY_EGRESS_DENIED', reason: `Target does not permit data classification "${task.dataClassification}".` };
  }

  if (!candidate.supportedRoles.includes(task.roleTier)) {
    return { targetId: candidate.id, code: 'ROLE_UNSUPPORTED', reason: `Target does not support roleTier "${task.roleTier}".` };
  }

  const requiredBytes = task.contextBytesRequired ?? DEFAULT_CONTEXT_BYTES_REQUIRED;
  if (candidate.maxContextBytes < requiredBytes) {
    return { targetId: candidate.id, code: 'CONTEXT_WINDOW_TOO_SMALL', reason: `Context window ${candidate.maxContextBytes} B < required ${requiredBytes} B.` };
  }

  const capabilityFloor = task.minCapability ?? ROLE_CAPABILITY_FLOORS[task.roleTier];
  if (candidate.capabilityScore < capabilityFloor) {
    return { targetId: candidate.id, code: 'CAPABILITY_BELOW_FLOOR', reason: `Capability ${candidate.capabilityScore.toFixed(2)} < floor ${capabilityFloor.toFixed(2)}.` };
  }

  const exhaustedUntilMs = toTimestampMs(pool?.exhaustedUntil);
  if ((exhaustedUntilMs !== null && nowMs < exhaustedUntilMs) || (pool !== undefined && pool.remainingPct <= 0)) {
    return { targetId: candidate.id, code: 'QUOTA_EXHAUSTED', reason: `Quota pool "${candidate.quotaPoolId}" is exhausted or in 429 cooldown.` };
  }

  if (candidate.costClass === 'C3_PAYG_METERED') {
    const budgetDepleted = pool?.remainingBudgetUsd !== undefined && pool.remainingBudgetUsd <= 0;
    if (candidate.marginalUsdPerMtok > effective.maxPaygUsdPerMtok || budgetDepleted) {
      return { targetId: candidate.id, code: 'PAYG_BUDGET_EXCEEDED', reason: 'PAYG marginal rate or remaining budget cap exceeded.' };
    }
  }

  if (task.previousRefusalTargetIds?.includes(candidate.id)) {
    return { targetId: candidate.id, code: 'REFUSAL_FALLBACK_EXCLUDED', reason: 'Excluded after prior false-positive provider refusal.' };
  }

  const wantsRefusalFallback = Boolean(task.refusalFallback || (task.previousRefusalTargetIds && task.previousRefusalTargetIds.length > 0));
  const freedomFloor = wantsRefusalFallback ? Math.max(effective.minFreedom, FREEDOM_TIER_FLOORS.F2_OPEN_ROUTED_API) : effective.minFreedom;
  if (candidate.freedomScore < freedomFloor) {
    return { targetId: candidate.id, code: 'FREEDOM_BELOW_FLOOR', reason: `Freedom ${candidate.freedomScore.toFixed(2)} < required floor ${freedomFloor.toFixed(2)}.` };
  }

  const region = task.regionCode?.trim();
  if (region?.toLowerCase() === 'offline' && !candidate.offlineCapable) {
    return { targetId: candidate.id, code: 'REGION_OR_OFFLINE_BLOCKED', reason: 'Offline mode requires an offline-capable local target.' };
  }

  if (region && candidate.blockedRegions?.some((blocked) => blocked.toUpperCase() === region.toUpperCase())) {
    return { targetId: candidate.id, code: 'REGION_OR_OFFLINE_BLOCKED', reason: `Target is geo-restricted in region "${region}".` };
  }

  return null;
}

function scoreCandidate(
  candidate: AgentTargetSpec,
  task: TaskProfile,
  pool: PoolQuotaStatus | undefined,
  effective: EffectiveRoutingPolicy,
): number {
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
}

function buildOptimizationAdvisory(
  selected: AgentTargetSpec,
  task: TaskProfile,
  poolState: QuotaPoolSnapshot,
  effective: EffectiveRoutingPolicy,
): OptimizationAdvisory | null {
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
}

/**
 * Pure deterministic multi-tool agent router (`#61`).
 *
 * Boundary invariant: `freedomScore` selects exclusively among sanctioned models,
 * open-source harnesses, and local open-weight runtimes—it never authorizes bypassing
 * sandbox, authentication, CAPTCHA, or `RFC-004 §3.2` privacy/legal rules.
 */
export function resolveAgentTarget(
  task: TaskProfile,
  poolState: QuotaPoolSnapshot = { pools: {} },
  policy?: RoutingPolicy,
): ResolvedAgentRoute {
  const effective = resolveEffectivePolicy(policy, task);
  const nowMs = toTimestampMs(poolState.now) ?? Date.now();
  const rejected: RejectedCandidateReason[] = [];
  const scored: { target: AgentTargetSpec; score: number }[] = [];

  for (const candidate of effective.targets) {
    const pool = poolState.pools[candidate.quotaPoolId];
    const rejection = evaluateHardFilters(candidate, task, pool, nowMs, effective);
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
}
