import type { AgenticTaskClass } from '../profiles/types.ts';
import { evaluateMcpToolAccess, resolveToolFloorProfile } from '../toolFloor/toolFloorPolicy.ts';
import type { ToolCapability } from '../toolFloor/types.ts';
import type { SubagentHarnessId } from './types/config.ts';

const ZONE_1_TOOL_PATTERN = /(merge_pr|publish_package|push_main|force_push|delete_repo|delete_ruleset|zone[-_]?1)/i;

/** Returns true when a tool name references a forbidden Zone 1 canonical mutation. */
export const isZone1ToolName = (toolName: string): boolean => {
  return ZONE_1_TOOL_PATTERN.test(toolName.trim());
};

/** Validates an explicit tool list against RFC-007 `resolveToolFloorProfile` and Zone 1 safety. */
export const validateExplicitSubagentTools = (
  tools: readonly string[],
  taskClass: AgenticTaskClass,
): { readonly ok: boolean; readonly error?: string; readonly code?: 'ZONE_1_TOOL_FORBIDDEN' | 'TOOL_DENIED_BY_FLOOR' | 'EMPTY_TOOL_RESOLUTION' } => {
  if (tools.length === 0) {
    return {
      ok: false,
      code: 'EMPTY_TOOL_RESOLUTION',
      error: 'Explicit tools list must not be empty.',
    };
  }

  for (const rawTool of tools) {
    const tool = rawTool.trim();
    if (!tool) {
      return {
        ok: false,
        code: 'EMPTY_TOOL_RESOLUTION',
        error: 'Tool entry must be a non-empty string.',
      };
    }
    if (isZone1ToolName(tool)) {
      return {
        ok: false,
        code: 'ZONE_1_TOOL_FORBIDDEN',
        error: `Tool "${tool}" is a Zone 1 canonical mutation and is forbidden for subagents.`,
      };
    }

    const decision = evaluateMcpToolAccess({ name: tool }, taskClass, { killSwitchActive: false });
    if (!decision.allowed) {
      const code = decision.reason === 'ZONE_1_HUMAN_APPROVAL_REQUIRED' ? 'ZONE_1_TOOL_FORBIDDEN' : 'TOOL_DENIED_BY_FLOOR';
      return {
        ok: false,
        code,
        error: `Tool "${tool}" denied for taskClass "${taskClass}" (${decision.reason}).`,
      };
    }
  }

  return { ok: true };
};

const hasAnyCap = (allowed: readonly ToolCapability[], candidates: readonly ToolCapability[]): boolean => {
  return candidates.some((cap) => allowed.includes(cap));
};

const resolveWriteExecFlags = (taskClass: AgenticTaskClass): { readonly canWrite: boolean; readonly canExec: boolean } => {
  const profile = resolveToolFloorProfile(taskClass);
  return {
    canWrite: hasAnyCap(profile.allowedCapabilities, ['markdown-write', 'source-write']),
    canExec: hasAnyCap(profile.allowedCapabilities, [
      'sandbox-build-test',
      'iac-dry-run',
      'origin-read-probe',
      'origin-rollback',
    ]),
  };
};

/** Resolves validated tool or permission tokens for a given harness and task class. */
export const resolveHarnessToolsForTaskClass = (
  harness: SubagentHarnessId,
  taskClass: AgenticTaskClass,
): readonly string[] => {
  const { canWrite, canExec } = resolveWriteExecFlags(taskClass);

  if (harness === 'claude') {
    const tools = ['Read', 'Grep', 'Glob'];
    if (canWrite) tools.push('Edit', 'Write');
    if (canExec) tools.push('Bash');
    return tools;
  }

  if (harness === 'copilot') {
    const tools = ['read', 'search'];
    if (canWrite) tools.push('edit');
    if (canExec) tools.push('execute');
    return tools;
  }

  if (harness === 'opencode') {
    const permissions = ['read:allow', 'glob:allow', 'grep:allow', 'list:allow'];
    permissions.push(canWrite ? 'edit:allow' : 'edit:deny', canWrite ? 'write:allow' : 'write:deny');
    permissions.push(canExec ? 'bash:allow' : 'bash:deny', 'task:deny');
    return permissions;
  }

  const tools = ['read_file', 'grep_search', 'find_by_name', 'list_dir'];
  if (canWrite) tools.push('write_file', 'edit_file');
  if (canExec) tools.push('run_command');
  return tools;
};
