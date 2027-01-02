import { HANDOFF_TOOL_SPECS } from '../handoff/toolSpecs.ts';
import { isAgenticTaskClass } from '../profiles/constants.ts';
import { resolveToolFloorProfile } from '../toolFloor/toolFloorPolicy.ts';
import {
  detectSubagentParentCycles,
  resolveSubagentPromptText,
  validateDelegationPolicy,
} from './delegation/subagentConfigHelpers.ts';
import { resolveHarnessToolsForTaskClass, validateExplicitSubagentTools } from './toolMapping.ts';
import type {
  DelegationPolicyConfig,
  ResolvedSubagentSpec,
  SubagentConfigEntry,
  SubagentHarnessId,
  SubagentValidationIssue,
  SubagentValidationResult,
} from './types/config.ts';

/** Canonical 5-harness adapter identifiers for subagent generation. */
export const SUBAGENT_HARNESS_IDS: readonly SubagentHarnessId[] = [
  'agy',
  HANDOFF_TOOL_SPECS.opencode.alias,
  'claude',
  'codex',
  'copilot',
];

/** Normalizes harness aliases (e.g. `antigravity` -> `agy`, `claude-code` -> `claude`). */
export const normalizeSubagentHarnessId = (raw: string): SubagentHarnessId | null => {
  const n = raw.trim().toLowerCase();
  if (n === 'agy' || n === 'antigravity') return 'agy';
  if (n === HANDOFF_TOOL_SPECS.opencode.alias) return HANDOFF_TOOL_SPECS.opencode.alias;

  if (n === 'claude' || n === 'claude-code') return 'claude';
  if (n === 'codex') return 'codex';
  if (n === 'copilot' || n === 'github-copilot') return 'copilot';
  return null;
};

const KEBAB_CASE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VALID_ROLES = new Set(['planner', 'executor', 'mechanical']);

/** Validates `subagents` and `delegation` configuration against RFC-007 and Slice 1 invariants. */
export const validateSubagentsConfig = (
  rawSubagents: Readonly<Record<string, SubagentConfigEntry>> | undefined,
  rawDelegation?: DelegationPolicyConfig,
  options: { readonly rootDir?: string; readonly knownSkills?: ReadonlySet<string> } = {},
): SubagentValidationResult => {
  const issues: SubagentValidationIssue[] = [];
  const delegation = validateDelegationPolicy(rawDelegation, issues, SUBAGENT_HARNESS_IDS, normalizeSubagentHarnessId);
  const subagents: ResolvedSubagentSpec[] = [];
  const graphEdges: Array<readonly [string, readonly string[]]> = [];

  for (const [id, entry] of Object.entries(rawSubagents ?? {})) {
    if (!KEBAB_CASE_RE.test(id)) {
      issues.push({
        code: 'INVALID_SUBAGENT_ID',
        subagentId: id,
        message: `Subagent ID "${id}" must be lowercase kebab-case.`,
      });
    }
    if (typeof entry.description !== 'string' || entry.description.trim().length === 0) {
      issues.push({
        code: 'EMPTY_DESCRIPTION',
        subagentId: id,
        message: `Subagent "${id}" requires a non-empty description.`,
      });
    }
    if (!isAgenticTaskClass(entry.taskClass)) {
      issues.push({
        code: 'INVALID_TASK_CLASS',
        subagentId: id,
        message: `Subagent "${id}" has invalid taskClass "${String(entry.taskClass)}".`,
      });
    }

    const role = entry.role ?? 'executor';
    if (!VALID_ROLES.has(role)) {
      issues.push({
        code: 'INVALID_ROLE',
        subagentId: id,
        message: `Subagent "${id}" has invalid role "${String(role)}".`,
      });
    }
    if (entry.canDelegate === true) {
      issues.push({
        code: 'CAN_DELEGATE_FORBIDDEN',
        subagentId: id,
        message: `Subagent "${id}" must set canDelegate: false at maxDepth 1.`,
      });
    }

    const maxSteps = entry.maxSteps ?? 12;
    if (!Number.isInteger(maxSteps) || maxSteps < 1) {
      issues.push({
        code: 'INVALID_MAX_STEPS',
        subagentId: id,
        message: `Subagent "${id}" maxSteps must be an integer >= 1.`,
      });
    }

    const skills = entry.skills ?? [];
    for (const skill of skills) {
      if (!KEBAB_CASE_RE.test(skill)) {
        issues.push({
          code: 'INVALID_SKILL_ID',
          subagentId: id,
          message: `Subagent "${id}" skill "${skill}" must be lowercase kebab-case.`,
        });
      } else if (options.knownSkills && !options.knownSkills.has(skill)) {
        issues.push({
          code: 'UNKNOWN_SKILL',
          subagentId: id,
          message: `Subagent "${id}" references unknown skill "${skill}".`,
        });
      }
    }

    if (isAgenticTaskClass(entry.taskClass)) {
      if (entry.tools !== undefined) {
        const tc = validateExplicitSubagentTools(entry.tools, entry.taskClass);
        if (!tc.ok && tc.code && tc.error) {
          issues.push({
            code: tc.code,
            subagentId: id,
            message: tc.error,
          });
        }
      }

      for (const adapter of delegation.adapters) {
        if (resolveHarnessToolsForTaskClass(adapter, entry.taskClass).length === 0) {
          issues.push({
            code: 'EMPTY_TOOL_RESOLUTION',
            subagentId: id,
            message: `Subagent "${id}" resolved zero tools for harness "${adapter}".`,
          });
        }
      }

      subagents.push({
        id,
        description: entry.description?.trim() ?? '',
        taskClass: entry.taskClass,
        role: VALID_ROLES.has(role) ? role : 'executor',
        systemPrompt: resolveSubagentPromptText(id, entry, options.rootDir, issues),
        skills,
        explicitTools: entry.tools ?? null,
        maxSteps: Number.isInteger(maxSteps) && maxSteps >= 1 ? maxSteps : 12,
        canDelegate: false,
        parentAllowlist: entry.parentAllowlist ?? [],
        triggers: entry.triggers ?? [],
        handoff: entry.handoff ?? null,
        toolFloorProfile: resolveToolFloorProfile(entry.taskClass),
      });
    }
    graphEdges.push([id, entry.parentAllowlist ?? []]);
  }

  detectSubagentParentCycles(graphEdges, issues);
  return {
    ok: issues.length === 0,
    subagents,
    delegation,
    issues,
  };
};
