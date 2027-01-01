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
  target({ id: TARGET_LABEL_KEY.OLLAMA_LOCAL_CODER, label: resolveTargetLabel(TARGET_LABEL_KEY.OLLAMA_LOCAL_CODER), costClass: 'C0_LOCAL_FREE', freedomTier: 'F3_SOVEREIGN_LOCAL', freedomScore: 0.95, quotaPoolId: 'local-ollama', supportedRoles: ['mechanical', 'executor'], safeDataClasses: ['public-oss', 'private-repo', 'restricted-local'], adOrTrainingFunded: false, offlineCapable: true, maxContextBytes: 131_072, capabilityScore: 0.72, marginalUsdPerMtok: 0, cliHint: 'aider --model ollama_chat/qwen2.5-coder:32b' }),
  target({ id: TARGET_LABEL_KEY.FREEBUFF_CLI, label: resolveTargetLabel(TARGET_LABEL_KEY.FREEBUFF_CLI), costClass: 'C1_HOSTED_FREE', freedomTier: 'F1_MANAGED_COMMERCIAL', freedomScore: 0.45, quotaPoolId: 'freebuff-hosted', supportedRoles: ['mechanical', 'executor'], safeDataClasses: ['public-oss'], adOrTrainingFunded: true, offlineCapable: false, maxContextBytes: 131_072, capabilityScore: 0.78, marginalUsdPerMtok: 0, cliHint: 'freebuff' }),
  target({ id: TARGET_LABEL_KEY.GEMINI_CLI_FREE, label: resolveTargetLabel(TARGET_LABEL_KEY.GEMINI_CLI_FREE), costClass: 'C1_HOSTED_FREE', freedomTier: 'F1_MANAGED_COMMERCIAL', freedomScore: 0.50, quotaPoolId: 'gemini-cli-free', supportedRoles: ['mechanical', 'executor'], safeDataClasses: ['public-oss'], adOrTrainingFunded: true, offlineCapable: false, maxContextBytes: 262_144, capabilityScore: 0.80, marginalUsdPerMtok: 0, cliHint: 'gemini' }),
  target({ id: TARGET_LABEL_KEY.OPENCODE_ZEN_FREE, label: resolveTargetLabel(TARGET_LABEL_KEY.OPENCODE_ZEN_FREE), costClass: 'C1_HOSTED_FREE', freedomTier: 'F2_OPEN_ROUTED_API', freedomScore: 0.75, quotaPoolId: 'opencode-free', supportedRoles: ['mechanical'], safeDataClasses: ['public-oss'], adOrTrainingFunded: true, offlineCapable: false, maxContextBytes: 65_536, capabilityScore: 0.70, marginalUsdPerMtok: 0, cliHint: 'opencode' }),
  target({ id: TARGET_LABEL_KEY.GITHUB_COPILOT_FREE, label: resolveTargetLabel(TARGET_LABEL_KEY.GITHUB_COPILOT_FREE), costClass: 'C1_HOSTED_FREE', freedomTier: 'F1_MANAGED_COMMERCIAL', freedomScore: 0.45, quotaPoolId: 'copilot-free', supportedRoles: ['mechanical'], safeDataClasses: ['public-oss'], adOrTrainingFunded: false, offlineCapable: false, maxContextBytes: 65_536, capabilityScore: 0.68, marginalUsdPerMtok: 0, cliHint: 'gh copilot' }),
  target({ id: TARGET_LABEL_KEY.ANTIGRAVITY_GEMINI_POOL, label: resolveTargetLabel(TARGET_LABEL_KEY.ANTIGRAVITY_GEMINI_POOL), costClass: 'C2_SUBSCRIPTION_INCLUDED', freedomTier: 'F1_MANAGED_COMMERCIAL', freedomScore: 0.50, quotaPoolId: 'agy-gemini', supportedRoles: ['planner', 'executor', 'mechanical'], safeDataClasses: ['public-oss', 'private-repo'], adOrTrainingFunded: false, offlineCapable: false, maxContextBytes: 524_288, capabilityScore: 0.95, marginalUsdPerMtok: 0, cliHint: 'agy --model gemini-pool' }),
  target({ id: TARGET_LABEL_KEY.ANTIGRAVITY_THIRD_PARTY_POOL, label: resolveTargetLabel(TARGET_LABEL_KEY.ANTIGRAVITY_THIRD_PARTY_POOL), costClass: 'C2_SUBSCRIPTION_INCLUDED', freedomTier: 'F1_MANAGED_COMMERCIAL', freedomScore: 0.50, quotaPoolId: 'agy-third-party', supportedRoles: ['planner', 'executor', 'mechanical'], safeDataClasses: ['public-oss', 'private-repo'], adOrTrainingFunded: false, offlineCapable: false, maxContextBytes: 262_144, capabilityScore: 0.95, marginalUsdPerMtok: 0, cliHint: 'agy --model partner-pool' }),
  target({ id: TARGET_LABEL_KEY.CLAUDE_CODE_SUBSCRIPTION, label: resolveTargetLabel(TARGET_LABEL_KEY.CLAUDE_CODE_SUBSCRIPTION), costClass: 'C2_SUBSCRIPTION_INCLUDED', freedomTier: 'F1_MANAGED_COMMERCIAL', freedomScore: 0.50, quotaPoolId: 'claude-code', supportedRoles: ['planner', 'executor', 'mechanical'], safeDataClasses: ['public-oss', 'private-repo'], adOrTrainingFunded: false, offlineCapable: false, maxContextBytes: 262_144, capabilityScore: 0.94, marginalUsdPerMtok: 0, cliHint: 'claude' }),
  target({ id: TARGET_LABEL_KEY.CODEX_CLI_SUBSCRIPTION, label: resolveTargetLabel(TARGET_LABEL_KEY.CODEX_CLI_SUBSCRIPTION), costClass: 'C2_SUBSCRIPTION_INCLUDED', freedomTier: 'F1_MANAGED_COMMERCIAL', freedomScore: 0.50, quotaPoolId: 'codex-cli', supportedRoles: ['planner', 'executor', 'mechanical'], safeDataClasses: ['public-oss', 'private-repo'], adOrTrainingFunded: false, offlineCapable: false, maxContextBytes: 262_144, capabilityScore: 0.92, marginalUsdPerMtok: 0, cliHint: 'codex' }),
  target({ id: TARGET_LABEL_KEY.CURSOR_AGENT_POOL, label: resolveTargetLabel(TARGET_LABEL_KEY.CURSOR_AGENT_POOL), costClass: 'C2_SUBSCRIPTION_INCLUDED', freedomTier: 'F1_MANAGED_COMMERCIAL', freedomScore: 0.48, quotaPoolId: 'cursor-pool', supportedRoles: ['planner', 'executor', 'mechanical'], safeDataClasses: ['public-oss', 'private-repo'], adOrTrainingFunded: false, offlineCapable: false, maxContextBytes: 262_144, capabilityScore: 0.90, marginalUsdPerMtok: 0, cliHint: 'cursor-agent' }),
  target({ id: TARGET_LABEL_KEY.BYOK_OPEN_ROUTED_PAYG, label: resolveTargetLabel(TARGET_LABEL_KEY.BYOK_OPEN_ROUTED_PAYG), costClass: 'C3_PAYG_METERED', freedomTier: 'F2_OPEN_ROUTED_API', freedomScore: 0.80, quotaPoolId: 'byok-payg', supportedRoles: ['planner', 'executor', 'mechanical'], safeDataClasses: ['public-oss', 'private-repo'], adOrTrainingFunded: false, offlineCapable: false, maxContextBytes: 262_144, capabilityScore: 0.92, marginalUsdPerMtok: 3.0, cliHint: 'opencode --provider openrouter' }),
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
