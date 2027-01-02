import type { AgenticTaskClass } from '#agentic/profiles/types';
import type { AgentRoleTier } from '#agentic/router/types';
import type { SubagentHarnessId } from '../subagentEnums.ts';

import type { ToolFloorProfile } from '#agentic/toolFloor/types';

/** Canonical 5-harness identifiers supported for subagent adapter generation. */
export type { SubagentHarnessId };

/** Declarative auto-delegation trigger hint for a subagent. */
export interface SubagentTrigger {
  readonly taskClass?: AgenticTaskClass;
  readonly changedPaths?: readonly string[];
  readonly keywords?: readonly string[];
}

/** Structured input/output handoff contract for a subagent. */
export interface SubagentHandoffContract {
  readonly input?: readonly string[];
  readonly output?: string;
}

/** Authoring configuration for one subagent under `defineAgenticConfig({ subagents })`. */
export interface SubagentConfigEntry {
  readonly description: string;
  readonly taskClass: AgenticTaskClass | (string & {});
  readonly role?: AgentRoleTier;
  readonly systemPromptPath?: string;
  readonly systemPrompt?: string;
  readonly skills?: readonly string[];
  readonly tools?: readonly string[];
  readonly maxSteps?: number;
  readonly canDelegate?: boolean;
  readonly parentAllowlist?: readonly string[];
  readonly triggers?: readonly SubagentTrigger[];
  readonly handoff?: SubagentHandoffContract;
}

/** Top-level delegation policy configuration under `defineAgenticConfig({ delegation })`. */
export interface DelegationPolicyConfig {
  readonly maxDepth?: number;
  readonly maxParallel?: number;
  readonly adapters?: readonly string[];
}

/** Normalized, validated delegation policy. */
export interface ResolvedDelegationPolicy {
  readonly maxDepth: 1;
  readonly maxParallel: number;
  readonly adapters: readonly SubagentHarnessId[];
}

/** Normalized, validated subagent specification ready for adapter generation. */
export interface ResolvedSubagentSpec {
  readonly id: string;
  readonly description: string;
  readonly taskClass: AgenticTaskClass;
  readonly role: AgentRoleTier;
  readonly systemPrompt: string;
  readonly skills: readonly string[];
  readonly explicitTools: readonly string[] | null;
  readonly maxSteps: number;
  readonly canDelegate: false;
  readonly parentAllowlist: readonly string[];
  readonly triggers: readonly SubagentTrigger[];
  readonly handoff: SubagentHandoffContract | null;
  readonly toolFloorProfile: ToolFloorProfile;
}

/** Machine-readable validation error code for subagent & delegation configs. */
export type SubagentValidationCode =
  | 'INVALID_SUBAGENT_ID'
  | 'EMPTY_DESCRIPTION'
  | 'INVALID_TASK_CLASS'
  | 'INVALID_ROLE'
  | 'INVALID_MAX_STEPS'
  | 'INVALID_MAX_DEPTH'
  | 'INVALID_MAX_PARALLEL'
  | 'INVALID_ADAPTER'
  | 'CAN_DELEGATE_FORBIDDEN'
  | 'UNKNOWN_SKILL'
  | 'INVALID_SKILL_ID'
  | 'SUBAGENT_CYCLE_DETECTED'
  | 'ZONE_1_TOOL_FORBIDDEN'
  | 'TOOL_DENIED_BY_FLOOR'
  | 'INVALID_HARNESS_TOOL'
  | 'EMPTY_TOOL_RESOLUTION'
  | 'MISSING_SYSTEM_PROMPT_FILE';

/** Structured validation issue emitted by `validateSubagentsConfig`. */
export interface SubagentValidationIssue {
  readonly code: SubagentValidationCode;
  readonly subagentId?: string;
  readonly message: string;
}

/** Result returned by `validateSubagentsConfig`. */
export interface SubagentValidationResult {
  readonly ok: boolean;
  readonly subagents: readonly ResolvedSubagentSpec[];
  readonly delegation: ResolvedDelegationPolicy;
  readonly issues: readonly SubagentValidationIssue[];
}

/** Single generated adapter file for one subagent on one harness. */
export interface SubagentAdapterArtifact {
  readonly harness: SubagentHarnessId;
  readonly id: string;
  readonly relativePath: string;
  readonly content: string;
}

/** Per-artifact status recorded by `syncSubagents` / `checkSubagents`. */
export interface SubagentSyncTargetResult {
  readonly harness: SubagentHarnessId;
  readonly id: string;
  readonly relativePath: string;
  readonly status: 'written' | 'up-to-date' | 'drifted' | 'missing';
}

/** Aggregate report returned by `syncSubagents` and `checkSubagents`. */
export interface SubagentSyncReport {
  readonly ok: boolean;
  readonly dryRun: boolean;
  readonly check: boolean;
  readonly targets: readonly SubagentSyncTargetResult[];
  readonly issues: readonly SubagentValidationIssue[];
}
