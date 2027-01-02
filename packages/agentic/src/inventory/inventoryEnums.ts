/** Closed-world artifact kinds tracked by the agent tooling inventory. */
export const AGENT_TOOLING_KIND = /*#__PURE__*/ Object.freeze({
  SKILL: 'skill',
  TOOL: 'tool',
  TASK: 'task',
  WORKFLOW: 'workflow',
} as const);

/** Kind of normalized artifact tracked by the agent tooling inventory. */
export type AgentToolingKind = (typeof AGENT_TOOLING_KIND)[keyof typeof AGENT_TOOLING_KIND];

/** Closed-world lifecycle statuses of an inventoried skill, tool, task, or workflow. */
export const AGENT_TOOLING_STATUS = /*#__PURE__*/ Object.freeze({
  ACTIVE: 'active',
  DEPRECATED: 'deprecated',
  EXEMPT: 'exempt',
} as const);

/** Lifecycle status of an inventoried skill, tool, task, or workflow. */
export type AgentToolingStatus = (typeof AGENT_TOOLING_STATUS)[keyof typeof AGENT_TOOLING_STATUS];

const AGENT_TOOLING_STATUS_VALUES: ReadonlySet<string> = new Set(Object.values(AGENT_TOOLING_STATUS));

/** Runtime type guard for `AgentToolingStatus`. */
export const isAgentToolingStatus = (value: unknown): value is AgentToolingStatus =>
  typeof value === 'string' && AGENT_TOOLING_STATUS_VALUES.has(value);
