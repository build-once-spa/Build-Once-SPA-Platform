import { isAgenticKillSwitchEnvEnabled } from '../config/defaults.ts';
import type { AgenticTaskClass } from '../profiles/types.ts';
import { matchesSimpleGlob } from '../router/policyResolver.ts';
import { DEFAULT_TOOL_FLOOR_PROFILES } from './defaultProfiles.ts';
import type {
  FilteredMcpToolsResult,
  McpToolDescriptor,
  ToolAccessDecision,
  ToolCapability,
  ToolFloorOverrides,
  ToolFloorProfile,
} from './types.ts';

export { DEFAULT_TOOL_FLOOR_PROFILES };

const ZONE_1_GLOBS: readonly string[] = [
  '*merge_pr*',
  '*publish_package*',
  '*push_main*',
  '*force_push*',
  '*delete_repo*',
  '*delete_ruleset*',
];
const KILL_SWITCH_CAPABILITIES: readonly ToolCapability[] = ['zone-2-pr-and-ticket', 'origin-rollback', 'cloud-prod-deploy'];
const KILL_SWITCH_GLOBS: readonly string[] = [
  '*push*',
  '*pr_create*',
  '*rollback*',
  '*ticket_write*',
  '*gist*',
];

const matchesAnyGlob = (name: string, globs: readonly string[]): boolean => {
  const lower = name.toLowerCase();
  return globs.some((pattern) => matchesSimpleGlob(lower, pattern.toLowerCase()));
};

/** Resolves the effective least-privilege tool floor profile for a task class. */
export const resolveToolFloorProfile = (
  taskClass: AgenticTaskClass,
  overrides?: ToolFloorOverrides,
): ToolFloorProfile => {
  const base = DEFAULT_TOOL_FLOOR_PROFILES[taskClass];
  const overlay = overrides?.[taskClass];
  if (!overlay) return base;

  return {
    taskClass,
    allowedCapabilities: overlay.allowedCapabilities ?? base.allowedCapabilities,
    deniedCapabilities: overlay.deniedCapabilities ?? base.deniedCapabilities,
    allowedToolGlobs: overlay.allowedToolGlobs ?? base.allowedToolGlobs,
    deniedToolGlobs: overlay.deniedToolGlobs ?? base.deniedToolGlobs,
    parkedSkillPacks: overlay.parkedSkillPacks ?? base.parkedSkillPacks,
    zone1HumanApprovalRequired: true,
  };
};

/** Evaluates whether a single MCP or harness tool is permitted under the active floor and kill switch. */
export const evaluateMcpToolAccess = (
  tool: McpToolDescriptor,
  taskClass: AgenticTaskClass,
  options: { readonly overrides?: ToolFloorOverrides; readonly killSwitchActive?: boolean } = {},
): ToolAccessDecision => {
  const profile = resolveToolFloorProfile(taskClass, options.overrides);
  const killSwitch = options.killSwitchActive ?? isAgenticKillSwitchEnvEnabled();

  if (tool.zone1Canonical || tool.capability === 'zone-1-canonical-mutation' || matchesAnyGlob(tool.name, ZONE_1_GLOBS)) {
    return { allowed: false, reason: 'ZONE_1_HUMAN_APPROVAL_REQUIRED' };
  }

  if (killSwitch && ((tool.capability && KILL_SWITCH_CAPABILITIES.includes(tool.capability)) || matchesAnyGlob(tool.name, KILL_SWITCH_GLOBS))) {
    return { allowed: false, reason: 'KILL_SWITCH_ACTIVE' };
  }

  if (taskClass === 'read-only-audit' && tool.mutating === true) {
    return { allowed: false, reason: 'MUTATING_TOOL_DENIED_IN_READ_ONLY_AUDIT' };
  }

  if (tool.capability && profile.deniedCapabilities.includes(tool.capability)) {
    return { allowed: false, reason: `CAPABILITY_DENIED:${tool.capability}` };
  }

  if (matchesAnyGlob(tool.name, profile.deniedToolGlobs)) {
    return { allowed: false, reason: 'TOOL_GLOB_DENIED' };
  }

  if (tool.capability) {
    return profile.allowedCapabilities.includes(tool.capability)
      ? { allowed: true, reason: `CAPABILITY_ALLOWED:${tool.capability}` }
      : { allowed: false, reason: `CAPABILITY_NOT_IN_FLOOR:${tool.capability}` };
  }

  return matchesAnyGlob(tool.name, profile.allowedToolGlobs)
    ? { allowed: true, reason: 'TOOL_GLOB_ALLOWED' }
    : { allowed: false, reason: 'TOOL_NOT_IN_FLOOR_ALLOWLIST' };
};

/** Filters an MCP tool catalog down to only tools allowed by the active RFC-007 §3 task-class floor. */
export const filterMcpToolsForTaskClass = (
  tools: readonly McpToolDescriptor[],
  taskClass: AgenticTaskClass,
  options: { readonly overrides?: ToolFloorOverrides; readonly killSwitchActive?: boolean } = {},
): FilteredMcpToolsResult => {
  const profile = resolveToolFloorProfile(taskClass, options.overrides);
  const killSwitchActive = options.killSwitchActive ?? isAgenticKillSwitchEnvEnabled();
  const exposedTools: McpToolDescriptor[] = [];
  const blockedTools: { readonly name: string; readonly reason: string }[] = [];

  for (const tool of tools) {
    const decision = evaluateMcpToolAccess(tool, taskClass, { ...options, killSwitchActive });
    if (decision.allowed) {
      exposedTools.push(tool);
    } else {
      blockedTools.push({ name: tool.name, reason: decision.reason });
    }
  }

  return {
    taskClass,
    killSwitchActive,
    exposedTools,
    blockedTools,
    parkedSkillPacks: profile.parkedSkillPacks,
  };
};
