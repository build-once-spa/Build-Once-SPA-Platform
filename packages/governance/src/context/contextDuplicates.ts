import fs from 'node:fs';
import path from 'node:path';
import type { AiContextSettings } from './contextTypes.ts';

/** Resolved optional duplicate-gate configuration (`aiContext.duplicates`). */
export type ContextDuplicatesSettings = NonNullable<AiContextSettings['duplicates']>;

/** One normalized candidate line scanned by the duplicate-content gate. */
export interface ContextDuplicateItem {
  readonly file: string;
  readonly line: number;
  readonly text: string;
}

/** One duplicate pair (exact or near) with an ignored marker for configured exceptions. */
export interface ContextDuplicatePair {
  readonly kind: 'exact' | 'near';
  readonly similarity: number;
  readonly ignored: boolean;
  readonly a: ContextDuplicateItem;
  readonly b: ContextDuplicateItem;
}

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

interface Item extends ContextDuplicateItem {
  readonly tokens: ReadonlySet<string>;
  readonly key: string;
}

const FRONT_MATTER_DELIMITER = '---';

function normalize(text: string): string {
  return text.toLowerCase().replace(/[*`_#>|]/g, ' ').replace(/[^a-z0-9§]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function relativePath(rootDir: string, fullPath: string): string {
  return path.relative(rootDir, fullPath).replace(/\\/g, '/');
}

function resolvePath(rootDir: string, configured: string): string {
  return path.isAbsolute(configured) ? configured : path.resolve(rootDir, configured);
}

function walk(
  rootDir: string,
  dir: string,
  extensions: readonly string[],
  followSymlinks: boolean,
  visited: Set<string>,
  files: string[],
): void {
  if (!fs.existsSync(dir)) return;
  const stat = fs.lstatSync(dir);
  if (stat.isSymbolicLink()) {
    if (!followSymlinks) return;
    const real = fs.realpathSync(dir);
    if (visited.has(real)) return;
    visited.add(real);
    if (!fs.statSync(dir).isDirectory()) return;
  } else if (visited.has(fs.realpathSync(dir))) {
    return;
  } else {
    visited.add(fs.realpathSync(dir));
  }

  if (!fs.statSync(dir).isDirectory()) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    const info = followSymlinks ? fs.statSync(full) : fs.lstatSync(full);
    if (info.isSymbolicLink()) continue;
    if (info.isDirectory()) {
      walk(rootDir, full, extensions, followSymlinks, visited, files);
    } else if (info.isFile() && extensions.some((ext) => entry.name.endsWith(ext))) {
      files.push(relativePath(rootDir, full));
    }
  }
}

function extractItems(file: string, content: string, minWords: number): Item[] {
  const items: Item[] = [];
  let inFrontMatter = false;
  let inFence = false;

  content.split('\n').forEach((raw, index) => {
    if (raw.trim() === FRONT_MATTER_DELIMITER && (index === 0 || inFrontMatter)) {
      inFrontMatter = !inFrontMatter;
      return;
    }
    if (inFrontMatter) return;
    if (raw.trim().startsWith('```')) {
      inFence = !inFence;
      return;
    }
    if (inFence || /^\s*#/.test(raw)) return;

    const text = raw.replace(/^\s*(?:[-*]|\d+\.)\s+/, '');
    const key = normalize(text);
    const words = key.length === 0 ? [] : key.split(' ');
    if (words.length < minWords) return;

    items.push({ file, line: index + 1, text, tokens: new Set(words), key });
  });
  return items;
}

function jaccard(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  let shared = 0;
  for (const token of a) if (b.has(token)) shared += 1;
  const union = a.size + b.size - shared;
  return union === 0 ? 0 : shared / union;
}

function normalizePair(rootDir: string, a: string, b: string): string {
  return [relativePath(rootDir, resolvePath(rootDir, a)), relativePath(rootDir, resolvePath(rootDir, b))].sort().join('<->');
}

function validateSettings(settings: ContextDuplicatesSettings): void {
  if (!Number.isInteger(settings.minWords) || settings.minWords < 1) {
    throw new RangeError('aiContext.duplicates.minWords must be an integer >= 1.');
  }
  if (!Number.isFinite(settings.jaccardThreshold) || settings.jaccardThreshold < 0 || settings.jaccardThreshold > 1) {
    throw new RangeError('aiContext.duplicates.jaccardThreshold must be between 0 and 1.');
  }
}

/** Analyzes configured roots for exact and near duplicate content lines without mutating files. */
export function analyzeContextDuplicates(rootDir: string, settings: ContextDuplicatesSettings): ContextDuplicateReport {
  validateSettings(settings);

  const files: string[] = [];
  const visited = new Set<string>();
  for (const root of settings.roots) {
    walk(rootDir, resolvePath(rootDir, root), settings.extensions, settings.followSymlinks, visited, files);
  }

  const uniqueFiles = [...new Set(files)].sort();
  const ignoredPairs = new Set(settings.ignorePairs.map((pair) => normalizePair(rootDir, pair.a, pair.b)));
  const items = uniqueFiles.flatMap((file) => extractItems(file, fs.readFileSync(resolvePath(rootDir, file), 'utf8'), settings.minWords));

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
      const similarity = isExact ? 1 : jaccard(a.tokens, b.tokens);
      if (!isExact && similarity < settings.jaccardThreshold) continue;

      const pairIgnored = ignoredPairs.has(normalizePair(rootDir, a.file, b.file));
      if (pairIgnored) ignored += 1;
      if (!pairIgnored && isExact) activeExact += 1;
      if (!pairIgnored && !isExact) activeNear += 1;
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
}

/** Formats a duplicate-content report as deterministic plain text (`--verbose` lists pairs). */
export function formatContextDuplicateReport(report: ContextDuplicateReport, options: { readonly verbose?: boolean } = {}): string {
  const lines = [
    `duplicates: files=${report.scannedFiles} items=${report.items} exact=${report.exact} near(>=${report.jaccardThreshold})=${report.near} ignored=${report.ignored}`,
  ];
  if (options.verbose) {
    for (const pair of report.pairs) {
      lines.push(
        `${pair.ignored ? 'IGNORED' : pair.kind.toUpperCase()} similarity=${pair.similarity} ${pair.a.file}:${pair.a.line} <-> ${pair.b.file}:${pair.b.line}`,
        `   ${pair.a.text.slice(0, 110)}`,
        `   ${pair.b.text.slice(0, 110)}`,
      );
    }
  }
  return lines.join('\n');
}
