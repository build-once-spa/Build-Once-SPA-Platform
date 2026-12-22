import type { AgenticTaskClass } from '../profiles/index.ts';
import { matchesSimpleGlob } from '../router/policyResolver.ts';
import type {
  FilteredMcpToolsResult,
  McpToolDescriptor,
  ToolAccessDecision,
  ToolCapability,
  ToolFloorOverrides,
  ToolFloorProfile,
} from './toolFloorTypes.ts';

const READ_CAPABILITIES: readonly ToolCapability[] = ['file-read', 'code-search', 'git-read'];
const READ_GLOBS: readonly string[] = ['read*', 'grep*', 'find*', 'search*', 'list*', '*_view', '*_list', '*_status', '*_diff'];
const ZONE_1_GLOBS: readonly string[] = ['*merge_pr*', '*publish_package*', '*push_main*', '*force_push*', '*delete_repo*', '*delete_ruleset*'];
const KILL_SWITCH_CAPABILITIES: readonly ToolCapability[] = ['zone-2-pr-and-ticket', 'origin-rollback', 'cloud-prod-deploy'];
const KILL_SWITCH_GLOBS: readonly string[] = ['*push*', '*pr_create*', '*rollback*', '*ticket_write*', '*gist*'];

/** Built-in RFC-007 §3 least-privilege tool floor profiles for all six canonical task classes. */
export const DEFAULT_TOOL_FLOOR_PROFILES: Readonly<Record<AgenticTaskClass, ToolFloorProfile>> = {
  'read-only-audit': {
    taskClass: 'read-only-audit',
    allowedCapabilities: [...READ_CAPABILITIES, 'origin-read-probe'],
    deniedCapabilities: ['markdown-write', 'source-write', 'sandbox-build-test', 'zone-2-pr-and-ticket', 'origin-rollback', 'cloud-prod-deploy', 'zone-1-canonical-mutation'],
    allowedToolGlobs: [...READ_GLOBS, 'probe*', 'curl_read*'],
    deniedToolGlobs: ['write*', 'edit*', '*push*', '*merge*', '*deploy*', '*publish*', '*delete*', '*rollback*'],
    parkedSkillPacks: ['aws-cli-pack', 'gcp-deploy-pack', 'ui-capture-pack', 'npm-publish-pack'],
    zone1HumanApprovalRequired: true,
  },
  'docs-only': {
    taskClass: 'docs-only',
    allowedCapabilities: [...READ_CAPABILITIES, 'markdown-write', 'doc-audit'],
    deniedCapabilities: ['source-write', 'origin-rollback', 'cloud-prod-deploy', 'zone-1-canonical-mutation'],
    allowedToolGlobs: [...READ_GLOBS, 'write_doc*', 'edit_doc*', 'audit_doc*', 'audit_link*'],
    deniedToolGlobs: ['aws*', 'gcloud*', 'firebase*', '*deploy*', '*publish*', '*merge*', '*rollback*'],
    parkedSkillPacks: ['aws-cli-pack', 'gcp-deploy-pack', 'npm-publish-pack'],
    zone1HumanApprovalRequired: true,
  },
  'code-and-unit-test': {
    taskClass: 'code-and-unit-test',
    allowedCapabilities: [...READ_CAPABILITIES, 'markdown-write', 'doc-audit', 'source-write', 'sandbox-build-test'],
    deniedCapabilities: ['origin-rollback', 'cloud-prod-deploy', 'zone-1-canonical-mutation'],
    allowedToolGlobs: [...READ_GLOBS, 'write*', 'edit*', 'run_test*', 'run_lint*', 'run_build*'],
    deniedToolGlobs: ['*deploy*', '*publish*', '*merge*', '*rollback*', '*force_push*'],
    parkedSkillPacks: ['aws-cli-pack', 'gcp-deploy-pack', 'ui-capture-pack'],
    zone1HumanApprovalRequired: true,
  },
  'ui-surface': {
    taskClass: 'ui-surface',
    allowedCapabilities: [...READ_CAPABILITIES, 'markdown-write', 'doc-audit', 'source-write', 'sandbox-build-test', 'headless-browser-capture'],
    deniedCapabilities: ['origin-rollback', 'cloud-prod-deploy', 'zone-1-canonical-mutation'],
    allowedToolGlobs: [...READ_GLOBS, 'write*', 'edit*', 'run_*', 'browser*', 'chromium*', 'screenshot*'],
    deniedToolGlobs: ['*deploy*', '*publish*', '*merge*', '*rollback*', '*force_push*'],
    parkedSkillPacks: ['aws-cli-pack', 'gcp-deploy-pack', 'npm-publish-pack'],
    zone1HumanApprovalRequired: true,
  },
  'cloud-iam-or-ci': {
    taskClass: 'cloud-iam-or-ci',
    allowedCapabilities: [...READ_CAPABILITIES, 'markdown-write', 'doc-audit', 'source-write', 'sandbox-build-test', 'iac-dry-run', 'zone-2-pr-and-ticket'],
    deniedCapabilities: ['cloud-prod-deploy', 'zone-1-canonical-mutation'],
    allowedToolGlobs: [...READ_GLOBS, 'write*', 'edit*', 'run_*', 'cdk_synth*', 'gh_pr_*', 'ticket_*'],
    deniedToolGlobs: ['*merge*', '*force_push*', '*publish*', '*prod_deploy*', '*iam_apply*'],
    parkedSkillPacks: ['ui-capture-pack'],
    zone1HumanApprovalRequired: true,
  },
  'release-or-incident': {
    taskClass: 'release-or-incident',
    allowedCapabilities: [...READ_CAPABILITIES, 'origin-read-probe', 'origin-rollback', 'zone-2-pr-and-ticket'],
    deniedCapabilities: ['cloud-prod-deploy', 'zone-1-canonical-mutation'],
    allowedToolGlobs: [...READ_GLOBS, 'probe*', 'rollback*', 'origin_*', 'gh_pr_*', 'ticket_*'],
    deniedToolGlobs: ['*merge*', '*force_push*', '*publish*', '*delete_repo*'],
    parkedSkillPacks: ['ui-capture-pack'],
    zone1HumanApprovalRequired: true,
  },
};

function matchesAnyGlob(name: string, globs: readonly string[]): boolean {
  const lower = name.toLowerCase();
  return globs.some((pattern) => matchesSimpleGlob(lower, pattern.toLowerCase()));
}

/** Resolves the effective least-privilege tool floor profile for a task class. */
export function resolveToolFloorProfile(
  taskClass: AgenticTaskClass,
  overrides?: ToolFloorOverrides,
): ToolFloorProfile {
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
}

/** Evaluates whether a single MCP or harness tool is permitted under the active floor and kill switch. */
export function evaluateMcpToolAccess(
  tool: McpToolDescriptor,
  taskClass: AgenticTaskClass,
  options: { readonly overrides?: ToolFloorOverrides; readonly killSwitchActive?: boolean } = {},
): ToolAccessDecision {
  const profile = resolveToolFloorProfile(taskClass, options.overrides);
  const killSwitch = options.killSwitchActive ?? process.env['AGENTIC_KILL_SWITCH'] === '1';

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
}

/** Filters an MCP tool catalog down to only tools allowed by the active RFC-007 §3 task-class floor. */
export function filterMcpToolsForTaskClass(
  tools: readonly McpToolDescriptor[],
  taskClass: AgenticTaskClass,
  options: { readonly overrides?: ToolFloorOverrides; readonly killSwitchActive?: boolean } = {},
): FilteredMcpToolsResult {
  const profile = resolveToolFloorProfile(taskClass, options.overrides);
  const killSwitchActive = options.killSwitchActive ?? process.env['AGENTIC_KILL_SWITCH'] === '1';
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

  return { taskClass, killSwitchActive, exposedTools, blockedTools, parkedSkillPacks: profile.parkedSkillPacks };
}
