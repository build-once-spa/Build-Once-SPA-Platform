import fs from 'node:fs';
import path from 'node:path';
import type {
  DelegationPolicyConfig,
  ResolvedDelegationPolicy,
  SubagentConfigEntry,
  SubagentHarnessId,
  SubagentValidationIssue,
} from '../types/config.ts';

/** Resolves inline or file-backed subagent system prompt text. */
export const resolveSubagentPromptText = (
  id: string,
  entry: SubagentConfigEntry,
  rootDir: string | undefined,
  issues: SubagentValidationIssue[],
): string => {
  if (!entry.systemPromptPath) {
    return entry.systemPrompt?.trim() || `You are the ${id} subagent.\n\nRole: ${entry.description.trim()}`;
  }

  const absPath = rootDir ? path.resolve(rootDir, entry.systemPromptPath) : path.resolve(entry.systemPromptPath);
  if (!fs.existsSync(absPath)) {
    issues.push({
      code: 'MISSING_SYSTEM_PROMPT_FILE',
      subagentId: id,
      message: `Subagent "${id}" systemPromptPath not found: ${entry.systemPromptPath}`,
    });
    return entry.systemPrompt?.trim() || entry.description.trim();
  }

  const raw = fs.readFileSync(absPath, 'utf8').trim();
  return (raw.startsWith('---') ? raw.replace(/^---\s*\n[\s\S]*?\n---\s*\n?/, '').trim() : raw) || entry.description.trim();
};

/** Detects cycles in `parentAllowlist` relationships across configured subagents. */
export const detectSubagentParentCycles = (
  entries: ReadonlyArray<readonly [string, readonly string[]]>,
  issues: SubagentValidationIssue[],
): void => {
  const graph = new Map<string, readonly string[]>(entries);
  const state = new Map<string, 'visiting' | 'visited'>();

  const visit = (node: string, trail: readonly string[]): void => {
    const cur = state.get(node);
    if (cur === 'visited') return;
    if (cur === 'visiting') {
      issues.push({
        code: 'SUBAGENT_CYCLE_DETECTED',
        subagentId: node,
        message: `Cycle detected in subagent parentAllowlist graph: ${[...trail.slice(Math.max(0, trail.indexOf(node))), node].join(' -> ')}`,
      });
      return;
    }

    state.set(node, 'visiting');
    for (const parent of graph.get(node) ?? []) if (graph.has(parent)) visit(parent, [...trail, node]);
    state.set(node, 'visited');
  };

  for (const [id] of entries) if (!state.has(id)) visit(id, []);
};

/** Validates and normalizes `delegation` policy configuration. */
export const validateDelegationPolicy = (
  raw: DelegationPolicyConfig | undefined,
  issues: SubagentValidationIssue[],
  harnessIds: readonly SubagentHarnessId[],
  normalizeHarness: (rawId: string) => SubagentHarnessId | null,
): ResolvedDelegationPolicy => {
  const maxDepth = raw?.maxDepth ?? 1;
  if (maxDepth !== 1) {
    issues.push({
      code: 'INVALID_MAX_DEPTH',
      message: `delegation.maxDepth must be 1 in Slice 1 (received ${String(maxDepth)}).`,
    });
  }

  const maxParallel = raw?.maxParallel ?? 2;
  if (!Number.isInteger(maxParallel) || maxParallel < 1) {
    issues.push({
      code: 'INVALID_MAX_PARALLEL',
      message: `delegation.maxParallel must be an integer >= 1 (received ${String(maxParallel)}).`,
    });
  }

  const adapters: SubagentHarnessId[] = [];
  if (raw?.adapters === undefined) adapters.push(...harnessIds);
  else {
    for (const item of raw.adapters) {
      const norm = normalizeHarness(item);
      if (!norm) {
        issues.push({
          code: 'INVALID_ADAPTER',
          message: `Unknown subagent adapter "${item}". Supported: ${harnessIds.join(', ')}.`,
        });
      } else if (!adapters.includes(norm)) adapters.push(norm);
    }
  }

  return {
    maxDepth: 1,
    maxParallel: Number.isInteger(maxParallel) && maxParallel >= 1 ? maxParallel : 2,
    adapters,
  };
};
