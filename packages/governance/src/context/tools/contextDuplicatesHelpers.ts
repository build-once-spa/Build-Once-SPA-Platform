import fs from 'node:fs';
import path from 'node:path';
import type { AiContextSettings } from '../types.ts';

/** Resolved optional duplicate-gate configuration (`aiContext.duplicates`). */
export type ContextDuplicatesSettings = NonNullable<AiContextSettings['duplicates']>;
/** One normalized candidate line scanned by the duplicate-content gate. */
export interface ContextDuplicateItem { readonly file: string; readonly line: number; readonly text: string }
/** Internal tokenized candidate line used during Jaccard comparison. */
interface TokenizedDuplicateItem extends ContextDuplicateItem { readonly tokens: ReadonlySet<string>; readonly key: string }

const codepoint = (a: { name: string }, b: { name: string }): number => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
const normalize = (text: string): string => text.toLowerCase().replace(/[*`_#>|]/g, ' ').replace(/[^a-z0-9§]+/g, ' ').replace(/\s+/g, ' ').trim();
const relativePath = (rootDir: string, fullPath: string): string => path.relative(rootDir, fullPath).replace(/\\/g, '/');
const resolveDuplicatePath = (rootDir: string, configured: string): string =>
  (path.isAbsolute(configured) ? configured : path.resolve(rootDir, configured));

/** Recursively collects matching files under `dir`, skipping symlinks unless `followSymlinks` is enabled. */
export const walkDuplicateFiles = (rootDir: string, dir: string, extensions: readonly string[], followSymlinks: boolean, visited: Set<string>, files: string[]): void => {
  if (!fs.existsSync(dir)) return;
  const stat = fs.lstatSync(dir);
  if (stat.isSymbolicLink()) {
    if (!followSymlinks) return;
    if (visited.has(fs.realpathSync(dir))) return;
  } else if (visited.has(fs.realpathSync(dir))) return;
  visited.add(fs.realpathSync(dir));
  if (!fs.statSync(dir).isDirectory()) return;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort(codepoint)) {
    const full = path.join(dir, entry.name);
    const info = followSymlinks ? fs.statSync(full) : fs.lstatSync(full);
    if (info.isSymbolicLink()) continue;
    if (info.isDirectory()) walkDuplicateFiles(rootDir, full, extensions, followSymlinks, visited, files);
    else if (info.isFile() && extensions.some((ext) => entry.name.endsWith(ext))) files.push(relativePath(rootDir, full));
  }
};

/** Extracts normalized non-heading, non-fenced candidate lines from Markdown/text content. */
export const extractDuplicateItems = (file: string, content: string, minWords: number): TokenizedDuplicateItem[] => {
  const items: TokenizedDuplicateItem[] = [];
  let inFrontMatter = false;
  let inFence = false;

  content.split('\n').forEach((raw, index) => {
    if (raw.trim() === '---' && (index === 0 || inFrontMatter)) {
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
    if (words.length >= minWords) items.push({
      file,
      line: index + 1,
      text,
      tokens: new Set(words),
      key,
    });
  });
  return items;
};

/** Computes Jaccard token similarity in `[0, 1]`. */
export const jaccardSimilarity = (a: ReadonlySet<string>, b: ReadonlySet<string>): number => {
  let shared = 0;
  for (const token of a) if (b.has(token)) shared += 1;
  const union = a.size + b.size - shared;
  return union === 0 ? 0 : shared / union;
};

/** Normalizes a pair of paths into a symmetric comparison key. */
export const normalizeDuplicatePair = (rootDir: string, a: string, b: string): string =>
  [relativePath(rootDir, resolveDuplicatePath(rootDir, a)), relativePath(rootDir, resolveDuplicatePath(rootDir, b))].sort().join('<->');
