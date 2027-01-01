import type { LlmEndpointConfig } from '../llm/types.ts';

/** Model-agnostic agent execution role tier (`model-guide.md`). */
export type AgentRoleTier = 'planner' | 'executor' | 'mechanical';

/** Data classification enforced by the `RFC-004 §3.2` privacy egress guard. */
export type DataClassification = 'public-oss' | 'private-repo' | 'restricted-local';

/** Four-tier cost taxonomy ordered from `$0` sovereign local to metered burst. */
export type CostClass =
  | 'C0_LOCAL_FREE'
  | 'C1_HOSTED_FREE'
  | 'C2_SUBSCRIPTION_INCLUDED'
  | 'C3_PAYG_METERED';

/** Four-tier operational freedom & regional availability taxonomy (`F0`–`F3`). */
export type FreedomTier =
  | 'F0_HEAVILY_GATED'
  | 'F1_MANAGED_COMMERCIAL'
  | 'F2_OPEN_ROUTED_API'
  | 'F3_SOVEREIGN_LOCAL';

/** Freedom floor accepted as a normalized `[0, 1]` score or named `FreedomTier`. */
export type FreedomInput = number | FreedomTier;

/** Machine-readable hard-filter rejection code emitted by `resolveAgentTarget`. */
export type RejectionCode =
  | 'DISABLED_BY_POLICY'
  | 'PRIVACY_EGRESS_DENIED'
  | 'ROLE_UNSUPPORTED'
  | 'CONTEXT_WINDOW_TOO_SMALL'
  | 'CAPABILITY_BELOW_FLOOR'
  | 'QUOTA_EXHAUSTED'
  | 'PAYG_BUDGET_EXCEEDED'
  | 'REFUSAL_FALLBACK_EXCLUDED'
  | 'FREEDOM_BELOW_FLOOR'
  | 'REGION_OR_OFFLINE_BLOCKED';

/** Descriptor for a sanctioned model/harness target evaluated by the router. */
export interface AgentTargetSpec {
  readonly id: string;
  readonly label: string;
  readonly costClass: CostClass;
  readonly freedomTier: FreedomTier;
  readonly freedomScore: number;
  readonly quotaPoolId: string;
  readonly supportedRoles: readonly AgentRoleTier[];
  readonly safeDataClasses: readonly DataClassification[];
  readonly adOrTrainingFunded: boolean;
  readonly offlineCapable: boolean;
  readonly blockedRegions?: readonly string[];
  readonly maxContextBytes: number;
  readonly capabilityScore: number;
  readonly marginalUsdPerMtok: number;
  readonly cliHint: string;
  readonly llmEndpoint?: LlmEndpointConfig;
}

/** Task-level requirements passed into `resolveAgentTarget`. */
export interface TaskProfile {
  readonly roleTier: AgentRoleTier;
  readonly dataClassification: DataClassification;
  readonly contextBytesRequired?: number;
  readonly minFreedom?: FreedomInput;
  readonly regionCode?: string;
  readonly repo?: string;
  readonly filePath?: string;
  readonly taskClass?: string;
  readonly minCapability?: number;
  readonly currentTargetId?: string;
  readonly refusalFallback?: boolean;
  readonly previousRefusalTargetIds?: readonly string[];
}

/** Live quota and burst-budget status for a single `quotaPoolId`. */
export interface PoolQuotaStatus {
  readonly remainingPct: number;
  readonly exhaustedUntil?: string | number | null;
  readonly remainingBudgetUsd?: number;
}

/** Point-in-time snapshot of all quota pools used for deterministic failover. */
export interface QuotaPoolSnapshot {
  readonly now?: string | number;
  readonly pools: Readonly<Record<string, PoolQuotaStatus>>;
}

/** Granular override rule matched by repository, path globs, task class, or role tier. */
export interface RoutingPolicyOverride {
  readonly match: {
    readonly repo?: string;
    readonly pathGlobs?: readonly string[];
    readonly taskClass?: string;
    readonly roleTier?: AgentRoleTier;
  };
  readonly minFreedom?: FreedomInput;
  readonly freedomWeight?: number;
  readonly costWeight?: number;
  readonly capabilityWeight?: number;
  readonly preferredTargetIds?: readonly string[];
  readonly disabledTargetIds?: readonly string[];
  readonly allowCopilotPrivateRepo?: boolean;
}

/** Configurable routing policy controlling targets, thresholds, weights, and overrides. */
export interface RoutingPolicy {
  readonly targets?: readonly AgentTargetSpec[];
  readonly defaultMinFreedom?: FreedomInput;
  readonly failoverThresholdPct?: number;
  readonly maxPaygUsdPerMtok?: number;
  readonly freedomWeight?: number;
  readonly costWeight?: number;
  readonly capabilityWeight?: number;
  readonly allowCopilotPrivateRepo?: boolean;
  readonly overrides?: readonly RoutingPolicyOverride[];
}

/** Deterministic audit entry explaining why a candidate target was filtered out. */
export interface RejectedCandidateReason {
  readonly targetId: string;
  readonly code: RejectionCode;
  readonly reason: string;
}

/** Measured-dimension optimization advisory aligned with `RFC-006 §3.5`. */
export interface OptimizationAdvisory {
  readonly evidenceKind: 'measured' | 'human-inspection-required';
  readonly dimension: 'agentic-cost-quota';
  readonly summary: string;
}

/** Deterministic route decision returned by `resolveAgentTarget`. */
export interface ResolvedAgentRoute {
  readonly ok: boolean;
  readonly selected: AgentTargetSpec | null;
  readonly fallbacks: readonly AgentTargetSpec[];
  readonly handoffRequired: boolean;
  readonly rationale: string;
  readonly optimizationAdvisory: OptimizationAdvisory | null;
  readonly rejected: readonly RejectedCandidateReason[];
}
