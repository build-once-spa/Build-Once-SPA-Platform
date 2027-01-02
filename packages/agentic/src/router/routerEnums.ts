/** Closed-world model-agnostic agent execution role tiers (`model-guide.md`). */
export const AGENT_ROLE_TIER = /*#__PURE__*/ Object.freeze({
  PLANNER: 'planner',
  EXECUTOR: 'executor',
  MECHANICAL: 'mechanical',
} as const);

/** Model-agnostic agent execution role tier (`model-guide.md`). */
export type AgentRoleTier = (typeof AGENT_ROLE_TIER)[keyof typeof AGENT_ROLE_TIER];

const AGENT_ROLE_TIER_VALUES: ReadonlySet<string> = new Set(Object.values(AGENT_ROLE_TIER));

/** Runtime type guard for `AgentRoleTier`. */
export const isAgentRoleTier = (value: unknown): value is AgentRoleTier =>
  typeof value === 'string' && AGENT_ROLE_TIER_VALUES.has(value);

/** Closed-world data classifications enforced by the `RFC-004 §3.2` privacy egress guard. */
export const DATA_CLASSIFICATION = /*#__PURE__*/ Object.freeze({
  PUBLIC_OSS: 'public-oss',
  PRIVATE_REPO: 'private-repo',
  RESTRICTED_LOCAL: 'restricted-local',
} as const);

/** Data classification enforced by the `RFC-004 §3.2` privacy egress guard. */
export type DataClassification = (typeof DATA_CLASSIFICATION)[keyof typeof DATA_CLASSIFICATION];

const DATA_CLASSIFICATION_VALUES: ReadonlySet<string> = new Set(Object.values(DATA_CLASSIFICATION));

/** Runtime type guard for `DataClassification`. */
export const isDataClassification = (value: unknown): value is DataClassification =>
  typeof value === 'string' && DATA_CLASSIFICATION_VALUES.has(value);
