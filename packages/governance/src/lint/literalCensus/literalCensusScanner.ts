import { createEmptyClassCounts, sumClassCounts } from './literalCensusClassifier.ts';
import { scanSingleRepo, toClassSummaries } from './literalCensusRepoScanner.ts';
import type { LiteralCensusOptions, LiteralCensusReport } from './types.ts';

/** Runs the 100% AST literal census across one or more repositories. */
export const runLiteralCensus = async (options: LiteralCensusOptions): Promise<LiteralCensusReport> => {
  const ts = await import('typescript');
  const topLimit = options.topLimit ?? 15;
  const repos = options.repos.map((repo) => scanSingleRepo(ts, repo, topLimit, options.classFilter));

  const aggCounts = createEmptyClassCounts();
  let fileCount = 0;
  let totalLiterals = 0;
  let templateExpressionCount = 0;
  let structuredTemplateCount = 0;
  let templateProseOrGlueCount = 0;

  for (const repo of repos) {
    fileCount += repo.fileCount;
    totalLiterals += repo.totalLiterals;
    templateExpressionCount += repo.templateExpressionCount;
    structuredTemplateCount += repo.structuredTemplateCount;
    templateProseOrGlueCount += repo.templateProseOrGlueCount;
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
      structuredTemplateCount,
      templateProseOrGlueCount,
      templateAccountingComplete:
        repos.every((r) => r.templateAccountingComplete) &&
        structuredTemplateCount + templateProseOrGlueCount === templateExpressionCount,
      classes: toClassSummaries(aggCounts, totalLiterals, options.classFilter),
    },
    repos,
  };
};
