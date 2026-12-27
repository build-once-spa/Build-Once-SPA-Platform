import type { AgenticTaskClass } from '../profiles/index.ts';

/** Canonical capability categories enforced by RFC-007 §3 least-privilege tool floors. */
export type ToolCapability =
  | 'file-read'
  | 'code-search'
  | 'git-read'
  | 'markdown-write'
  | 'doc-audit'
  | 'source-write'
  | 'sandbox-build-test'
  | 'headless-browser-capture'
  | 'iac-dry-run'
  | 'zone-2-pr-and-ticket'
  | 'origin-read-probe'
  | 'origin-rollback'
  | 'cloud-prod-deploy'
  | 'zone-1-canonical-mutation';

/** Declarative least-privilege tool floor profile for one RFC-007 §3 task class. */
export interface ToolFloorProfile {
  readonly taskClass: AgenticTaskClass;
  readonly allowedCapabilities: readonly ToolCapability[];
  readonly deniedCapabilities: readonly ToolCapability[];
  readonly allowedToolGlobs: readonly string[];
  readonly deniedToolGlobs: readonly string[];
  readonly parkedSkillPacks: readonly string[];
  readonly zone1HumanApprovalRequired: true;
}

/** Optional per-task-class overrides for allowed/denied capabilities, globs, or parked skills. */
export type ToolFloorOverrides = Readonly<
  Partial<Record<AgenticTaskClass, Partial<Omit<ToolFloorProfile, 'taskClass' | 'zone1HumanApprovalRequired'>>>>
>;

/** Descriptor of an MCP or harness tool evaluated against the active task-class floor. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description?: string;
  readonly capability?: ToolCapability;
  readonly mutating?: boolean;
  readonly zone1Canonical?: boolean;
  readonly inputSchema?: Readonly<Record<string, unknown>>;
}

/** Deterministic access decision for one MCP tool under a task-class floor. */
export interface ToolAccessDecision {
  readonly allowed: boolean;
  readonly reason: string;
}

/** Output of filtering an MCP tool catalog for a specific task class and kill-switch state. */
export interface FilteredMcpToolsResult {
  readonly taskClass: AgenticTaskClass;
  readonly killSwitchActive: boolean;
  readonly exposedTools: readonly McpToolDescriptor[];
  readonly blockedTools: readonly { readonly name: string; readonly reason: string }[];
  readonly parkedSkillPacks: readonly string[];
}
