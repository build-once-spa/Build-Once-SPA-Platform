import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { RULE_MODE } from '#config/ruleModeEnums.ts';
import { collectNonTrivialRegexLiterals, isRegexDisciplineTargetFile, scanStatefulRegexHazards } from './regexScanner.ts';
import type { RegexDisciplineCheckResult, RegexDisciplineMode, ResolvedLintRegexDisciplineConfig } from './types.ts';

const DEFAULT_SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'dist-lib',
  'dist-legacy',
  'dist-packages',
  'dist-workbench',
  '.git',
  'cdk.out',
  'coverage',
]);

interface RegexOccurrence {
  readonly relPath: string;
  readonly line: number;
}

const collectFiles = (rootDir: string, skipDirs: ReadonlySet<string>): string[] => {
  const results: string[] = [];

  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) walk(path.join(dir, entry.name));
        continue;
      }

      if (!entry.isFile()) continue;
      const fullPath = path.join(dir, entry.name);
      if (isRegexDisciplineTargetFile(path.relative(rootDir, fullPath))) results.push(fullPath);
    }
  };

  walk(rootDir);
  return results;
};

const pushByMode = (mode: RegexDisciplineMode, items: readonly string[], warnings: string[], violations: string[]): void => {
  if (mode === RULE_MODE.WARN) warnings.push(...items);
  else if (mode === RULE_MODE.ERROR) violations.push(...items);
};

/** Checks for stateful `/g`/`/y` regex `.test()`/`.exec()` hazards and repeated cross-file non-trivial regex literals (`regex-discipline`). */
export const checkRegexDiscipline = (
  ts: typeof TsModule,
  rootDir: string,
  config: ResolvedLintRegexDisciplineConfig,
  skipDirs: ReadonlySet<string> = DEFAULT_SKIP_DIRS,
): RegexDisciplineCheckResult => {
  if (config.statefulMode === RULE_MODE.OFF && config.repeatedMode === RULE_MODE.OFF) {
    return { warnings: [], violations: [], filesChecked: 0 };
  }

  const allowed = new Set(config.allowedFiles.map((f) => f.replace(/\\/g, '/')));
  const files = collectFiles(rootDir, skipDirs).filter((f) => !allowed.has(path.relative(rootDir, f).replace(/\\/g, '/')));
  const warnings: string[] = [];
  const violations: string[] = [];
  const repeatedMap = new Map<string, Map<string, RegexOccurrence>>();

  for (const filePath of files) {
    const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
    const sf = ts.createSourceFile(filePath, fs.readFileSync(filePath, 'utf8'), ts.ScriptTarget.Latest, true);

    if (config.statefulMode !== RULE_MODE.OFF) {
      pushByMode(config.statefulMode, scanStatefulRegexHazards(ts, sf, relPath), warnings, violations);
    }

    if (config.repeatedMode !== RULE_MODE.OFF) {
      for (const occ of collectNonTrivialRegexLiterals(ts, sf)) {
        let byFile = repeatedMap.get(occ.literal);
        if (!byFile) {
          byFile = new Map();
          repeatedMap.set(occ.literal, byFile);
        }
        if (!byFile.has(relPath)) byFile.set(relPath, { relPath, line: occ.line });
      }
    }
  }

  if (config.repeatedMode !== RULE_MODE.OFF) {
    const repeatedHits: string[] = [];
    for (const [literal, byFile] of repeatedMap.entries()) {
      if (byFile.size < 2) continue;
      const records = [...byFile.values()];
      const first = records[0];
      if (!first) continue;
      const fileList = records.map((r) => `${r.relPath}:${r.line}`).join(', ');
      repeatedHits.push(`${first.relPath}:${first.line}: [regex-discipline] Repeated non-trivial regex literal ${literal} across ${records.length} files (${fileList}); extract to a shared *Patterns.ts or *Constants.ts module.`);
    }
    pushByMode(config.repeatedMode, repeatedHits, warnings, violations);
  }

  return { warnings, violations, filesChecked: files.length };
};
