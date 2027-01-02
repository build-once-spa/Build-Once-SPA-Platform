import { DEFAULT_FREE_AGENT_TARGETS } from './defaultFreeTargets.ts';
import { DEFAULT_PAID_AGENT_TARGETS } from './defaultPaidTargets.ts';
import {
  DEFAULT_TARGET_LABELS,
  TARGET_LABEL_KEY,
  isTargetLabelKey,
  resolveTargetLabel,
  type TargetLabelKey,
  type TargetLabelTranslator,
} from './targetCopy.ts';

export {
  DEFAULT_TARGET_LABELS,
  TARGET_LABEL_KEY,
  isTargetLabelKey,
  resolveTargetLabel,
  type TargetLabelKey,
  type TargetLabelTranslator,
};
import type {
  AgentRoleTier,
  AgentTargetSpec,
  CostClass,
  FreedomInput,
  FreedomTier,
  RoutingPolicy,
} from './types.ts';

/** Canonical numeric floor `[0, 1]` corresponding to each `FreedomTier`. */
export const FREEDOM_TIER_FLOORS: Readonly<Record<FreedomTier, number>> = {
  F0_HEAVILY_GATED: 0.0,
  F1_MANAGED_COMMERCIAL: 0.35,
  F2_OPEN_ROUTED_API: 0.65,
  F3_SOVEREIGN_LOCAL: 0.85,
};

/** Minimum capability floor required for each `AgentRoleTier`. */
export const ROLE_CAPABILITY_FLOORS: Readonly<Record<AgentRoleTier, number>> = {
  planner: 0.88,
  executor: 0.70,
  mechanical: 0.60,
};

/** Deterministic ordering rank for `CostClass` tie-breaking (lowest marginal burn first). */
export const COST_CLASS_RANK: Readonly<Record<CostClass, number>> = {
  C0_LOCAL_FREE: 0,
  C1_HOSTED_FREE: 1,
  C2_SUBSCRIPTION_INCLUDED: 2,
  C3_PAYG_METERED: 3,
};

/** Normalizes a numeric `[0, 1]` or named `FreedomTier` input into a clamped `[0, 1]` floor. */
export const normalizeFreedomFloor = (input?: FreedomInput, fallback = 0.35): number => {
  if (input === undefined) return fallback;
  if (typeof input === 'string') return FREEDOM_TIER_FLOORS[input];
  if (!Number.isFinite(input)) return fallback;

  return Math.max(0, Math.min(1, input));
};

const target = (spec: AgentTargetSpec): AgentTargetSpec => {
  return spec;
};

/** Built-in catalog of 11 sanctioned targets spanning `C0`–`C3` and `F1`–`F3` (`#60`, `#61`). */
export const DEFAULT_AGENT_TARGETS: readonly AgentTargetSpec[] = [
  ...DEFAULT_FREE_AGENT_TARGETS,
  target({
    id: TARGET_LABEL_KEY.ANTIGRAVITY_GEMINI_POOL,
    label: resolveTargetLabel(TARGET_LABEL_KEY.ANTIGRAVITY_GEMINI_POOL),
    costClass: 'C2_SUBSCRIPTION_INCLUDED',
    freedomTier: 'F1_MANAGED_COMMERCIAL',
    freedomScore: 0.50,
    quotaPoolId: 'agy-gemini',
    supportedRoles: ['planner', 'executor', 'mechanical'],
    safeDataClasses: ['public-oss', 'private-repo'],
    adOrTrainingFunded: false,
    offlineCapable: false,
    maxContextBytes: 524_288,
    capabilityScore: 0.95,
    marginalUsdPerMtok: 0,
    cliHint: 'agy --model gemini-pool',
  }),
  target({
    id: TARGET_LABEL_KEY.ANTIGRAVITY_THIRD_PARTY_POOL,
    label: resolveTargetLabel(TARGET_LABEL_KEY.ANTIGRAVITY_THIRD_PARTY_POOL),
    costClass: 'C2_SUBSCRIPTION_INCLUDED',
    freedomTier: 'F1_MANAGED_COMMERCIAL',
    freedomScore: 0.50,
    quotaPoolId: 'agy-third-party',
    supportedRoles: ['planner', 'executor', 'mechanical'],
    safeDataClasses: ['public-oss', 'private-repo'],
    adOrTrainingFunded: false,
    offlineCapable: false,
    maxContextBytes: 262_144,
    capabilityScore: 0.95,
    marginalUsdPerMtok: 0,
    cliHint: 'agy --model partner-pool',
  }),
  target({
    id: TARGET_LABEL_KEY.CLAUDE_CODE_SUBSCRIPTION,
    label: resolveTargetLabel(TARGET_LABEL_KEY.CLAUDE_CODE_SUBSCRIPTION),
    costClass: 'C2_SUBSCRIPTION_INCLUDED',
    freedomTier: 'F1_MANAGED_COMMERCIAL',
    freedomScore: 0.50,
    quotaPoolId: 'claude-code',
    supportedRoles: ['planner', 'executor', 'mechanical'],
    safeDataClasses: ['public-oss', 'private-repo'],
    adOrTrainingFunded: false,
    offlineCapable: false,
    maxContextBytes: 262_144,
    capabilityScore: 0.94,
    marginalUsdPerMtok: 0,
    cliHint: 'claude',
  }),
  ...DEFAULT_PAID_AGENT_TARGETS,
];

/** Default balanced routing policy favoring `$0` offload and `< 20%` pre-lockout failover. */
export const DEFAULT_ROUTING_POLICY: Required<
  Pick<RoutingPolicy, 'defaultMinFreedom' | 'failoverThresholdPct' | 'maxPaygUsdPerMtok' | 'costWeight' | 'capabilityWeight' | 'freedomWeight' | 'allowCopilotPrivateRepo'>
> = {
  defaultMinFreedom: 0.35,
  failoverThresholdPct: 20,
  maxPaygUsdPerMtok: 5.0,
  costWeight: 0.45,
  capabilityWeight: 0.35,
  freedomWeight: 0.20,
  allowCopilotPrivateRepo: false,
};
