import { readRawSubagentsConfig } from '#agentic/subagents/readSubagentConfig';
import { checkSubagents } from '#agentic/subagents/syncEngine';
import type { SubagentSyncReport } from '#agentic/subagents/types/config';

/** Runs subagent adapter drift and validation checks for `context check` when configured. */
export const checkContextSubagents = async (
  rootDir: string,
  sourcePath: string | null,
): Promise<{ readonly report: SubagentSyncReport | null; readonly errors: readonly string[] }> => {
  const raw = await readRawSubagentsConfig(sourcePath);
  if (!raw.subagents && !raw.delegation) {
    return { report: null, errors: [] };
  }

  const report = checkSubagents({
    rootDir,
    subagents: raw.subagents,
    ...(raw.delegation ? { delegation: raw.delegation } : {}),
  });

  if (report.ok) {
    return { report, errors: [] };
  }

  const errors = [
    ...report.issues.map((i) => `FAIL ${i.code}${i.subagentId ? ` (${i.subagentId})` : ''}: ${i.message}`),
    ...report.targets
      .filter((t) => t.status === 'drifted' || t.status === 'missing')
      .map((t) => `FAIL subagent-${t.status} ${t.relativePath}: ${t.harness} adapter ${t.status}`),
  ];

  return { report, errors };
};
