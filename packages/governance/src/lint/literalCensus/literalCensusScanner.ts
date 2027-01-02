import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { collectFileLiterals, createEmptyClassCounts, sumClassCounts } from './literalCensusClassifier.ts';
import { LITERAL_CENSUS_CLASS, LITERAL_CENSUS_CLASSES, type LiteralCensusClass } from './literalCensusEnums.ts';
import type { ClassCountSummary, HighDensityFileEntry, LiteralCensusOptions, LiteralCensusReport, RepeatedLiteralEntry, RepoLiteralCensusReport } from './types.ts';

const SKIP_DIRS = new Set(['node_modules', 'build', '.git', 'cdk.out', 'coverage', '__tests__', '__fixtures__', '__mocks__', 'fixtures']);
const SOURCE_EXTS = new Set(['.ts', '.tsx', '.mts', '.cts', '.js', '.mjs', '.jsx']);

const shouldSkipDir = (name: string, relDir: string): boolean =>
  SKIP_DIRS.has(name) ||
  name.startsWith('dist') ||
  relDir === 'tests/helpers' ||
  relDir.startsWith('tests/helpers/') ||
  relDir.includes('/tests/helpers/');

const shouldIncludeFile = (name: string): boolean => {
  if (name.endsWith('.d.ts') || name.includes('.test.') || name.includes('.spec.')) return false;
  return SOURCE_EXTS.has(path.extname(name));
};

const collectRepoSourceFiles = (dir: string, rootDir: string, out: string[] = []): string[] => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const relDir = path.relative(rootDir, fullPath).replace(/\\/g, '/');
      if (!shouldSkipDir(entry.name, relDir)) collectRepoSourceFiles(fullPath, rootDir, out);
    } else if (entry.isFile() && shouldIncludeFile(entry.name)) {
      out.push(fullPath);
    }
  }
  return out;
};

const toClassSummaries = (
  counts: Readonly<Record<LiteralCensusClass, number>>,
  total: number,
  filter?: readonly LiteralCensusClass[],
): ClassCountSummary[] => {
  const active = filter?.length ? filter : LITERAL_CENSUS_CLASSES;
  return active.map((literalClass) => ({
    literalClass,
    count: counts[literalClass],
    percentage: total === 0 ? 0 : Number(((counts[literalClass] / total) * 100).toFixed(2)),
  }));
};

const scanSingleRepo = (
  ts: typeof TsModule,
  target: { readonly name?: string; readonly rootDir: string; readonly commitSha?: string },
  topLimit: number,
  classFilter?: readonly LiteralCensusClass[],
): RepoLiteralCensusReport => {
  const rootDir = path.resolve(target.rootDir);
  const repoName = target.name ?? path.basename(rootDir);
  const files = collectRepoSourceFiles(rootDir, rootDir).sort();

  const totals = createEmptyClassCounts();
  const repeatedMap = new Map<string, { literalClass: LiteralCensusClass; value: string; occurrences: number; files: Set<string>; sample: { file: string; line: number } }>();
  const fileEntries: HighDensityFileEntry[] = [];
  let totalLiterals = 0;
  let templateExpressionCount = 0;

  for (const filePath of files) {
    const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
    const sf = ts.createSourceFile(filePath, fs.readFileSync(filePath, 'utf8'), ts.ScriptTarget.Latest, true);
    const res = collectFileLiterals(ts, sf, relPath);

    totalLiterals += res.totalLiterals;
    templateExpressionCount += res.templateExpressionCount;
    for (const cls of LITERAL_CENSUS_CLASSES) totals[cls] += res.classCounts[cls];

    const scatteredLiterals = res.totalLiterals - res.classCounts[LITERAL_CENSUS_CLASS.STRUCTURAL_OR_SSOT] - res.classCounts[LITERAL_CENSUS_CLASS.LANGUAGE_PRIMITIVE];
    fileEntries.push({ file: relPath, totalLiterals: res.totalLiterals, scatteredLiterals, templateExpressionCount: res.templateExpressionCount });

    for (const rec of res.records) {
      if (classFilter?.length && !classFilter.includes(rec.literalClass)) continue;
      const key = `${rec.literalClass}\0${rec.value}`;
      const existing = repeatedMap.get(key);
      if (existing) {
        existing.occurrences += 1;
        existing.files.add(rec.file);
      } else {
        repeatedMap.set(key, { literalClass: rec.literalClass, value: rec.value, occurrences: 1, files: new Set([rec.file]), sample: { file: rec.file, line: rec.line } });
      }
    }
  }

  const topRepeated: RepeatedLiteralEntry[] = [...repeatedMap.values()]
    .sort((a, b) => b.occurrences - a.occurrences || b.files.size - a.files.size || a.value.localeCompare(b.value))
    .slice(0, topLimit)
    .map((e) => ({ literalClass: e.literalClass, value: e.value, occurrences: e.occurrences, fileCount: e.files.size, sample: e.sample }));

  const topDensityFiles = fileEntries
    .sort((a, b) => b.scatteredLiterals - a.scatteredLiterals || b.totalLiterals - a.totalLiterals || a.file.localeCompare(b.file))
    .slice(0, topLimit);

  const classSum = sumClassCounts(totals);
  return {
    repoName, rootDir, commitSha: target.commitSha ?? 'unknown', fileCount: files.length,
    totalLiterals, classSum, accountingComplete: classSum === totalLiterals, templateExpressionCount,
    classes: toClassSummaries(totals, totalLiterals, classFilter), topRepeated, topDensityFiles,
  };
};

/** Runs the 100% AST literal census across one or more repositories. */
export const runLiteralCensus = async (options: LiteralCensusOptions): Promise<LiteralCensusReport> => {
  const ts = await import('typescript');
  const topLimit = options.topLimit ?? 15;
  const repos = options.repos.map((repo) => scanSingleRepo(ts, repo, topLimit, options.classFilter));

  const aggCounts = createEmptyClassCounts();
  let fileCount = 0;
  let totalLiterals = 0;
  let templateExpressionCount = 0;

  for (const repo of repos) {
    fileCount += repo.fileCount;
    totalLiterals += repo.totalLiterals;
    templateExpressionCount += repo.templateExpressionCount;
    for (const c of repo.classes) aggCounts[c.literalClass] += c.count;
  }

  const classSum = options.classFilter?.length ? totalLiterals : sumClassCounts(aggCounts);
  return {
    generatedAt: new Date().toISOString(),
    topLimit,
    classFilter: options.classFilter,
    totals: {
      repoCount: repos.length, fileCount, totalLiterals, classSum,
      accountingComplete: repos.every((r) => r.accountingComplete),
      templateExpressionCount,
      classes: toClassSummaries(aggCounts, totalLiterals, options.classFilter),
    },
    repos,
  };
};
