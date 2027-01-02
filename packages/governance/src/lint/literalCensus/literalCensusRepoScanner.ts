import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { collectFileLiterals, createEmptyClassCounts, sumClassCounts } from './literalCensusClassifier.ts';
import { LITERAL_CENSUS_CLASS, LITERAL_CENSUS_CLASSES, type LiteralCensusClass } from './literalCensusEnums.ts';
import { collectRepoSourceFiles } from './literalCensusFileCollector.ts';
import { clusterDelimitedStems } from './literalCensusSignalAnalyzer.ts';
import { aggregateRepoTemplates } from './literalCensusTemplateAggregator.ts';
import type {
  ClassCountSummary,
  ClassifiedLiteralRecord,
  ClassifiedTemplateRecord,
  HighDensityFileEntry,
  PredicateFramedHit,
  RepeatedLiteralEntry,
  RepoLiteralCensusReport,
} from './types.ts';

/** Converts class count totals into percentage-annotated summaries. */
export const toClassSummaries = (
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

/** Scans a single repository's source files and computes literal census metrics. */
export const scanSingleRepo = (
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
  const allLiteralRecords: ClassifiedLiteralRecord[] = [];
  const allTemplateRecords: ClassifiedTemplateRecord[] = [];
  const allPredicateHits: PredicateFramedHit[] = [];
  const rawFiles: { file: string; totalLiterals: number; scatteredLiterals: number; templateExpressionCount: number }[] = [];

  let totalLiterals = 0;
  let templateExpressionCount = 0;

  for (const filePath of files) {
    const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
    const sf = ts.createSourceFile(filePath, fs.readFileSync(filePath, 'utf8'), ts.ScriptTarget.Latest, true);
    const res = collectFileLiterals(ts, sf, relPath);

    totalLiterals += res.totalLiterals;
    templateExpressionCount += res.templateExpressionCount;
    allLiteralRecords.push(...res.records);
    allTemplateRecords.push(...res.templateRecords);
    allPredicateHits.push(...res.predicateFramedHits);
    for (const cls of LITERAL_CENSUS_CLASSES) totals[cls] += res.classCounts[cls];

    const scatteredLiterals = res.totalLiterals - res.classCounts[LITERAL_CENSUS_CLASS.STRUCTURAL_OR_SSOT] - res.classCounts[LITERAL_CENSUS_CLASS.LANGUAGE_PRIMITIVE];
    rawFiles.push({
      file: relPath,
      totalLiterals: res.totalLiterals,
      scatteredLiterals,
      templateExpressionCount: res.templateExpressionCount,
    });

    for (const rec of res.records) {
      if (classFilter?.length && !classFilter.includes(rec.literalClass)) continue;
      const key = `${rec.literalClass}\0${rec.value}`;
      const existing = repeatedMap.get(key);

      if (existing) {
        existing.occurrences += 1;
        existing.files.add(rec.file);
      } else {
        repeatedMap.set(key, {
          literalClass: rec.literalClass,
          value: rec.value,
          occurrences: 1,
          files: new Set([rec.file]),
          sample: { file: rec.file, line: rec.line },
        });
      }
    }
  }

  const templateAgg = aggregateRepoTemplates(allTemplateRecords, topLimit);
  const fileEntries: HighDensityFileEntry[] = rawFiles.map((f) => {
    const counts = templateAgg.perFileCounts.get(f.file);
    return {
      ...f,
      structuredTemplateCount: counts?.structured ?? 0,
      templateProseOrGlueCount: counts?.proseOrGlue ?? 0,
    };
  });

  const topRepeated: RepeatedLiteralEntry[] = [...repeatedMap.values()]
    .sort((a, b) => b.occurrences - a.occurrences || b.files.size - a.files.size || a.value.localeCompare(b.value))
    .slice(0, topLimit)
    .map((e) => ({
      literalClass: e.literalClass,
      value: e.value,
      occurrences: e.occurrences,
      fileCount: e.files.size,
      sample: e.sample,
    }));

  const topDensityFiles = fileEntries
    .sort((a, b) => b.scatteredLiterals - a.scatteredLiterals || b.totalLiterals - a.totalLiterals || a.file.localeCompare(b.file))
    .slice(0, topLimit);

  const classSum = sumClassCounts(totals);
  const templateSum = templateAgg.structuredTemplateCount + templateAgg.templateProseOrGlueCount;
  return {
    repoName, rootDir, commitSha: target.commitSha ?? 'unknown', fileCount: files.length,
    totalLiterals, classSum, accountingComplete: classSum === totalLiterals, templateExpressionCount,
    structuredTemplateCount: templateAgg.structuredTemplateCount,
    templateProseOrGlueCount: templateAgg.templateProseOrGlueCount,
    templateAccountingComplete: templateSum === templateExpressionCount,
    classes: toClassSummaries(totals, totalLiterals, classFilter), topRepeated,
    topRepeatedTemplates: templateAgg.topRepeatedTemplates,
    topRepeatedTemplateHeads: templateAgg.topRepeatedTemplateHeads,
    delimitedStemClusters: clusterDelimitedStems(allLiteralRecords, topLimit),
    predicateFramedHits: allPredicateHits.slice(0, topLimit),
    topDensityFiles,
  };
};
