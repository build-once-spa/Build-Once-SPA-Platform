import fs from 'node:fs';
import path from 'node:path';
import {
  extractDuplicateItems,
  jaccardSimilarity,
  normalizeDuplicatePair,
  walkDuplicateFiles,
  type ContextDuplicateItem,
  type ContextDuplicatesSettings,
} from './contextDuplicatesHelpers.ts';

const resolveDuplicatePath = (rootDir: string, configured: string): string =>
  (path.isAbsolute(configured) ? configured : path.resolve(rootDir, configured));

export type { ContextDuplicateItem, ContextDuplicatesSettings };

/** One duplicate pair (exact or near) with an ignored marker for configured exceptions. */
export interface ContextDuplicatePair { readonly kind: 'exact' | 'near'; readonly similarity: number; readonly ignored: boolean; readonly a: ContextDuplicateItem; readonly b: ContextDuplicateItem }
/** Deterministic duplicate-content report. */
export interface ContextDuplicateReport {
  readonly ok: boolean;
  readonly scannedFiles: number;
  readonly items: number;
  readonly exact: number;
  readonly near: number;
  readonly ignored: number;
  readonly jaccardThreshold: number;
  readonly pairs: readonly ContextDuplicatePair[];
}

const validateSettings = (settings: ContextDuplicatesSettings): void => {
  if (!Number.isInteger(settings.minWords) || settings.minWords < 1) throw new RangeError('aiContext.duplicates.minWords must be an integer >= 1.');
  if (!Number.isFinite(settings.jaccardThreshold) || settings.jaccardThreshold < 0 || settings.jaccardThreshold > 1) {
    throw new RangeError('aiContext.duplicates.jaccardThreshold must be between 0 and 1.');
  }
};

/** Analyzes configured roots for exact and near duplicate content lines without mutating files. */
export const analyzeContextDuplicates = (rootDir: string, settings: ContextDuplicatesSettings): ContextDuplicateReport => {
  validateSettings(settings);
  const files: string[] = [];
  const visited = new Set<string>();
  for (const root of settings.roots) walkDuplicateFiles(rootDir, resolveDuplicatePath(rootDir, root), settings.extensions, settings.followSymlinks, visited, files);

  const uniqueFiles = [...new Set(files)].sort();
  const ignoredPairs = new Set(settings.ignorePairs.map((pair) => normalizeDuplicatePair(rootDir, pair.a, pair.b)));
  const items = uniqueFiles.flatMap((file) => extractDuplicateItems(file, fs.readFileSync(resolveDuplicatePath(rootDir, file), 'utf8'), settings.minWords));

  let activeExact = 0;
  let activeNear = 0;
  let ignored = 0;
  const pairs: ContextDuplicatePair[] = [];

  for (let i = 0; i < items.length; i += 1) {
    const a = items[i];
    if (a === undefined) continue;
    for (let j = i + 1; j < items.length; j += 1) {
      const b = items[j];
      if (b === undefined) continue;
      const isExact = a.key === b.key;
      const similarity = isExact ? 1 : jaccardSimilarity(a.tokens, b.tokens);
      if (!isExact && similarity < settings.jaccardThreshold) continue;

      const pairIgnored = ignoredPairs.has(normalizeDuplicatePair(rootDir, a.file, b.file));
      if (pairIgnored) ignored += 1;
      else if (isExact) activeExact += 1;
      else activeNear += 1;

      pairs.push({
        kind: isExact ? 'exact' : 'near',
        similarity: Number(similarity.toFixed(4)),
        ignored: pairIgnored,
        a: { file: a.file, line: a.line, text: a.text },
        b: { file: b.file, line: b.line, text: b.text },
      });
    }
  }
  return {
    ok: activeExact + activeNear === 0,
    scannedFiles: uniqueFiles.length,
    items: items.length,
    exact: activeExact,
    near: activeNear,
    ignored,
    jaccardThreshold: settings.jaccardThreshold,
    pairs,
  };
};

/** Formats a duplicate-content report as deterministic plain text (`--verbose` lists pairs). */
export const formatContextDuplicateReport = (report: ContextDuplicateReport, options: { readonly verbose?: boolean } = {}): string => {
  const lines = [`duplicates: files=${report.scannedFiles} items=${report.items} exact=${report.exact} near(>=${report.jaccardThreshold})=${report.near} ignored=${report.ignored}`];
  if (!options.verbose) return lines[0] ?? '';
  for (const pair of report.pairs) {
    lines.push(
      `${pair.ignored ? 'IGNORED' : pair.kind.toUpperCase()} similarity=${pair.similarity} ${pair.a.file}:${pair.a.line} <-> ${pair.b.file}:${pair.b.line}`,
      `   ${pair.a.text.slice(0, 110)}`,
      `   ${pair.b.text.slice(0, 110)}`,
    );
  }
  return lines.join('\n');
};
