import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_EMPTY_DIRS_CONFIG } from '../config/defaults/lintDefaults.ts';
import type { LintEmptyDirsConfig, ResolvedLintEmptyDirsConfig } from '../config/types/lintPolicy.ts';
import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';

export { DEFAULT_EMPTY_DIRS_CONFIG };
export type { LintEmptyDirsConfig, ResolvedLintEmptyDirsConfig };

/** Single empty authored directory finding. */
export interface EmptyDirectoryViolation {
  readonly dir: string;
}

const isAllowlisted = (relDir: string, allowlist: readonly string[]): boolean => {
  if (allowlist.length === 0) return false;
  if (allowlist.includes(relDir)) return true;
  return matchesGlobPatterns(relDir, allowlist);
};

const scanSubtree = (
  fullDir: string,
  relDir: string,
  excluded: ReadonlySet<string>,
  allowlist: readonly string[],
  violations: EmptyDirectoryViolation[],
): boolean => {
  const entries = fs.readdirSync(fullDir, { withFileTypes: true });
  let hasContent = false;

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (excluded.has(entry.name)) continue;

      const childRel = relDir ? `${relDir}/${entry.name}` : entry.name;
      const childHasContent = scanSubtree(
        path.join(fullDir, entry.name),
        childRel,
        excluded,
        allowlist,
        violations,
      );
      if (childHasContent) hasContent = true;
      continue;
    }

    hasContent = true;
  }

  if (relDir && !hasContent && !isAllowlisted(relDir, allowlist)) {
    violations.push({ dir: relDir });
  }

  return hasContent;
};

/** Scans authored directories for empty folders that carry no files or non-empty children. */
export const checkEmptyDirectories = (
  rootDir: string,
  config: ResolvedLintEmptyDirsConfig = DEFAULT_EMPTY_DIRS_CONFIG,
  skipDirs: ReadonlySet<string> = new Set(),
): EmptyDirectoryViolation[] => {
  if (!config.enabled) return [];

  const excluded = new Set([...skipDirs, ...config.excludeDirs]);
  const violations: EmptyDirectoryViolation[] = [];

  scanSubtree(rootDir, '', excluded, config.allowlist, violations);

  return violations.sort((a, b) => a.dir.localeCompare(b.dir));
};
