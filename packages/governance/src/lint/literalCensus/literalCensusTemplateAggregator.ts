import { TEMPLATE_CENSUS_CLASS, type TemplateCensusClass } from './literalCensusEnums.ts';
import type {
  ClassifiedTemplateRecord,
  LiteralOccurrenceSample,
  RepeatedTemplateEntry,
  RepeatedTemplateHeadEntry,
} from './types.ts';

const SIMPLE_GLUE_SKELETON_RE = /^(?:[\s.,:;!?/\\|@#%^&*~`'"()[\]{}<>+-]?\$\{\.\.\.\})+[\s.,:;!?/\\|@#%^&*~`'"()[\]{}<>+-]?$/;

interface SkeletonAggregate {
  templateClass: TemplateCensusClass;
  readonly skeleton: string;
  readonly headPrefix: string;
  occurrences: number;
  readonly files: Set<string>;
  readonly sample: LiteralOccurrenceSample;
}

interface HeadAggregate {
  readonly headPrefix: string;
  occurrences: number;
  readonly files: Set<string>;
  readonly sample: LiteralOccurrenceSample;
}

/** Aggregated repository template census summary with `>= 2` file repetition promotion. */
interface RepoTemplateAggregation {
  readonly structuredTemplateCount: number;
  readonly templateProseOrGlueCount: number;
  readonly topRepeatedTemplates: readonly RepeatedTemplateEntry[];
  readonly topRepeatedTemplateHeads: readonly RepeatedTemplateHeadEntry[];
  readonly perFileCounts: ReadonlyMap<string, { readonly structured: number; readonly proseOrGlue: number }>;
}

/**
 * Aggregates `ClassifiedTemplateRecord` entries across a repository, promotes
 * static skeletons appearing in `>= 2` files to `STRUCTURED_TEMPLATE_CANDIDATE`,
 * and returns top repeated skeletons and `TemplateHead` prefixes across `>= 2` files.
 */
export const aggregateRepoTemplates = (
  records: readonly ClassifiedTemplateRecord[],
  topLimit: number,
): RepoTemplateAggregation => {
  const skeletonMap = new Map<string, SkeletonAggregate>();
  const headMap = new Map<string, HeadAggregate>();

  for (const rec of records) {
    const existingSkel = skeletonMap.get(rec.skeleton);
    if (existingSkel) {
      existingSkel.occurrences += 1;
      existingSkel.files.add(rec.file);
      if (rec.templateClass === TEMPLATE_CENSUS_CLASS.STRUCTURED_TEMPLATE_CANDIDATE) {
        existingSkel.templateClass = TEMPLATE_CENSUS_CLASS.STRUCTURED_TEMPLATE_CANDIDATE;
      }
    } else {
      skeletonMap.set(rec.skeleton, {
        templateClass: rec.templateClass,
        skeleton: rec.skeleton,
        headPrefix: rec.headPrefix,
        occurrences: 1,
        files: new Set([rec.file]),
        sample: { file: rec.file, line: rec.line },
      });
    }

    if (rec.headPrefix.length > 0) {
      const existingHead = headMap.get(rec.headPrefix);
      if (existingHead) {
        existingHead.occurrences += 1;
        existingHead.files.add(rec.file);
      } else {
        headMap.set(rec.headPrefix, {
          headPrefix: rec.headPrefix,
          occurrences: 1,
          files: new Set([rec.file]),
          sample: { file: rec.file, line: rec.line },
        });
      }
    }
  }

  const perFileMutable = new Map<string, { structured: number; proseOrGlue: number }>();
  let structuredTemplateCount = 0;
  let templateProseOrGlueCount = 0;

  for (const rec of records) {
    const skelEntry = skeletonMap.get(rec.skeleton);
    const isSimpleGlue = SIMPLE_GLUE_SKELETON_RE.test(rec.skeleton);
    const isRepeatedAcrossFiles = !isSimpleGlue && skelEntry !== undefined && skelEntry.files.size >= 2;
    const effectiveClass = isRepeatedAcrossFiles
      ? TEMPLATE_CENSUS_CLASS.STRUCTURED_TEMPLATE_CANDIDATE
      : rec.templateClass;

    if (isRepeatedAcrossFiles && skelEntry) {
      skelEntry.templateClass = TEMPLATE_CENSUS_CLASS.STRUCTURED_TEMPLATE_CANDIDATE;
    }

    const fileCounts = perFileMutable.get(rec.file) ?? { structured: 0, proseOrGlue: 0 };
    if (effectiveClass === TEMPLATE_CENSUS_CLASS.STRUCTURED_TEMPLATE_CANDIDATE) {
      structuredTemplateCount += 1;
      fileCounts.structured += 1;
    } else {
      templateProseOrGlueCount += 1;
      fileCounts.proseOrGlue += 1;
    }
    perFileMutable.set(rec.file, fileCounts);
  }

  const topRepeatedTemplates: RepeatedTemplateEntry[] = [...skeletonMap.values()]
    .filter((entry) => entry.files.size >= 2)
    .sort((a, b) => b.files.size - a.files.size || b.occurrences - a.occurrences || a.skeleton.localeCompare(b.skeleton))
    .slice(0, topLimit)
    .map((entry) => ({
      templateClass: entry.templateClass,
      skeleton: entry.skeleton,
      headPrefix: entry.headPrefix,
      occurrences: entry.occurrences,
      fileCount: entry.files.size,
      sample: entry.sample,
    }));

  const topRepeatedTemplateHeads: RepeatedTemplateHeadEntry[] = [...headMap.values()]
    .filter((entry) => entry.files.size >= 2)
    .sort((a, b) => b.files.size - a.files.size || b.occurrences - a.occurrences || a.headPrefix.localeCompare(b.headPrefix))
    .slice(0, topLimit)
    .map((entry) => ({
      headPrefix: entry.headPrefix,
      occurrences: entry.occurrences,
      fileCount: entry.files.size,
      sample: entry.sample,
    }));

  return {
    structuredTemplateCount,
    templateProseOrGlueCount,
    topRepeatedTemplates,
    topRepeatedTemplateHeads,
    perFileCounts: perFileMutable,
  };
};
