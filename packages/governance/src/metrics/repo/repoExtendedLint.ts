import fs from 'node:fs';
import { runRfcLint } from '#lint/index.ts';
import type { RepoLintExtendedMetrics } from './repoExtendedMetricsModel.ts';

const LIKE_INTERFACE_RE = /\b(?:export\s+)?interface\s+[A-Za-z0-9_]+Like\b/g;
const RULE_TAG_RE = /\((RFC-\d+-[A-Z0-9-]+)\)/;

export type LintRunnerFn = (
  rootDir: string,
) => Promise<{ readonly ok: boolean; readonly violations: readonly string[]; readonly warnings?: readonly string[] }>;

const classifyLintMessage = (msg: string): string => {
  const tagged = RULE_TAG_RE.exec(msg);
  if (tagged?.[1]) return tagged[1];
  if (msg.includes('double cast')) return 'RFC-001-NO-DOUBLE-CAST';
  if (msg.includes('Reflect.get')) return 'RFC-001-NO-REFLECT-ANY-ESCAPE';
  return 'other';
};

const groupMessagesByRule = (messages: readonly string[]): Readonly<Record<string, number>> => {
  const counts: Record<string, number> = {};
  for (const msg of messages) {
    const key = classifyLintMessage(msg);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
};

const countLikeInterfaces = (allTsFiles: readonly string[]): number => {
  let total = 0;
  for (const filePath of allTsFiles) {
    if (filePath.includes('__tests__') || filePath.endsWith('.test.ts') || filePath.endsWith('.spec.ts')) continue;
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      const matches = content.match(LIKE_INTERFACE_RE);
      if (matches) total += matches.length;
    } catch {
      continue;
    }
  }
  return total;
};

/** Collects RFC lint rule violation/warning counts and `*Like` interface totals. */
export const collectLintExtended = async (
  absRoot: string,
  allTsFiles: readonly string[],
  lintRunner?: LintRunnerFn,
): Promise<RepoLintExtendedMetrics> => {
  const res = lintRunner ? await lintRunner(absRoot) : await runRfcLint({ rootDir: absRoot });
  const warnings = res.warnings ?? [];
  return {
    lintOk: res.ok,
    violationCount: res.violations.length,
    warningCount: warnings.length,
    violationsByRule: groupMessagesByRule(res.violations),
    warningsByRule: groupMessagesByRule(warnings),
    likeInterfaceCount: countLikeInterfaces(allTsFiles),
  };
};
