import { validateLlmEndpoint } from '../llm/endpointValidator.ts';
import {
  FREEDOM_TIER_FLOORS,
  ROLE_CAPABILITY_FLOORS,
} from './defaultTargets.ts';
import type { EffectiveRoutingPolicy } from './policyResolver.ts';
import type {
  AgentTargetSpec,
  PoolQuotaStatus,
  RejectedCandidateReason,
  TaskProfile,
} from './types.ts';

export const toTimestampMs = (value: string | number | null | undefined): number | null => {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;

  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
};

export const evaluateHardFilters = (
  candidate: AgentTargetSpec,
  task: TaskProfile,
  pool: PoolQuotaStatus | undefined,
  nowMs: number,
  effective: EffectiveRoutingPolicy,
  defaultContextBytesRequired: number,
): RejectedCandidateReason | null => {
  if (effective.disabledTargetIds.has(candidate.id)) {
    return {
      targetId: candidate.id,
      code: 'DISABLED_BY_POLICY',
      reason: 'Disabled by routing policy override.',
    };
  }

  if (candidate.adOrTrainingFunded && task.dataClassification !== 'public-oss') {
    return {
      targetId: candidate.id,
      code: 'PRIVACY_EGRESS_DENIED',
      reason: `RFC-004 §3.2 blocks ad/training-funded tier on ${task.dataClassification}.`,
    };
  }

  if (task.dataClassification === 'restricted-local' && candidate.costClass !== 'C0_LOCAL_FREE') {
    return {
      targetId: candidate.id,
      code: 'PRIVACY_EGRESS_DENIED',
      reason: 'RFC-004 §3.2 restricts restricted-local tasks to C0_LOCAL_FREE targets.',
    };
  }

  const copilotPrivateAllowed = candidate.id === 'github-copilot-free' && effective.allowCopilotPrivateRepo && task.dataClassification === 'private-repo';
  if (!copilotPrivateAllowed && !candidate.safeDataClasses.includes(task.dataClassification)) {
    return {
      targetId: candidate.id,
      code: 'PRIVACY_EGRESS_DENIED',
      reason: `Target does not permit data classification "${task.dataClassification}".`,
    };
  }

  if (!candidate.supportedRoles.includes(task.roleTier)) {
    return {
      targetId: candidate.id,
      code: 'ROLE_UNSUPPORTED',
      reason: `Target does not support roleTier "${task.roleTier}".`,
    };
  }

  const requiredBytes = task.contextBytesRequired ?? defaultContextBytesRequired;
  if (candidate.maxContextBytes < requiredBytes) {
    return {
      targetId: candidate.id,
      code: 'CONTEXT_WINDOW_TOO_SMALL',
      reason: `Context window ${candidate.maxContextBytes} B < required ${requiredBytes} B.`,
    };
  }

  const capabilityFloor = task.minCapability ?? ROLE_CAPABILITY_FLOORS[task.roleTier];
  if (candidate.capabilityScore < capabilityFloor) {
    return {
      targetId: candidate.id,
      code: 'CAPABILITY_BELOW_FLOOR',
      reason: `Capability ${candidate.capabilityScore.toFixed(2)} < floor ${capabilityFloor.toFixed(2)}.`,
    };
  }

  const exhaustedUntilMs = toTimestampMs(pool?.exhaustedUntil);
  if ((exhaustedUntilMs !== null && nowMs < exhaustedUntilMs) || (pool !== undefined && pool.remainingPct <= 0)) {
    return {
      targetId: candidate.id,
      code: 'QUOTA_EXHAUSTED',
      reason: `Quota pool "${candidate.quotaPoolId}" is exhausted or in 429 cooldown.`,
    };
  }

  if (candidate.costClass === 'C3_PAYG_METERED') {
    const budgetDepleted = pool?.remainingBudgetUsd !== undefined && pool.remainingBudgetUsd <= 0;
    if (candidate.marginalUsdPerMtok > effective.maxPaygUsdPerMtok || budgetDepleted) {
      return {
        targetId: candidate.id,
        code: 'PAYG_BUDGET_EXCEEDED',
        reason: 'PAYG marginal rate or remaining budget cap exceeded.',
      };
    }
  }

  if (task.previousRefusalTargetIds?.includes(candidate.id)) {
    return {
      targetId: candidate.id,
      code: 'REFUSAL_FALLBACK_EXCLUDED',
      reason: 'Excluded after prior false-positive provider refusal.',
    };
  }

  const wantsRefusalFallback = Boolean(task.refusalFallback || (task.previousRefusalTargetIds && task.previousRefusalTargetIds.length > 0));
  const freedomFloor = wantsRefusalFallback ? Math.max(effective.minFreedom, FREEDOM_TIER_FLOORS.F2_OPEN_ROUTED_API) : effective.minFreedom;
  if (candidate.freedomScore < freedomFloor) {
    return {
      targetId: candidate.id,
      code: 'FREEDOM_BELOW_FLOOR',
      reason: `Freedom ${candidate.freedomScore.toFixed(2)} < required floor ${freedomFloor.toFixed(2)}.`,
    };
  }

  const region = task.regionCode?.trim();
  if (region?.toLowerCase() === 'offline' && !candidate.offlineCapable) {
    return {
      targetId: candidate.id,
      code: 'REGION_OR_OFFLINE_BLOCKED',
      reason: 'Offline mode requires an offline-capable local target.',
    };
  }

  if (region && candidate.blockedRegions?.some((blocked) => blocked.toUpperCase() === region.toUpperCase())) {
    return {
      targetId: candidate.id,
      code: 'REGION_OR_OFFLINE_BLOCKED',
      reason: `Target is geo-restricted in region "${region}".`,
    };
  }

  if (candidate.llmEndpoint) {
    const endpointCheck = validateLlmEndpoint(candidate.llmEndpoint);
    if (!endpointCheck.ok && endpointCheck.code === 'EGRESS_POLICY_VIOLATION') {
      return {
        targetId: candidate.id,
        code: 'PRIVACY_EGRESS_DENIED',
        reason: endpointCheck.message,
      };
    }
  }

  return null;
};
