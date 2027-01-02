import fs from 'node:fs';
import path from 'node:path';
import type { VisualDocsCheckOptions, VisualManifestEntry } from './visualDocsCheck.ts';

const MS_PER_DAY = 86_400_000;
const REQUIRED_FIELDS: readonly (keyof VisualManifestEntry)[] = [
  'asset',
  'surface',
  'route',
  'viewport',
  'owner',
  'capturedAt',
  'sourceCommit',
];
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

const extractEntries = (parsed: unknown): readonly unknown[] | null => {
  if (Array.isArray(parsed)) return parsed;
  if (typeof parsed !== 'object' || parsed === null) return null;
  const nested = Reflect.get(parsed, 'entries');
  return Array.isArray(nested) ? nested : null;
};

const validateManifestEntry = (rootDir: string, manifestDir: string, rel: string, index: number, entry: unknown, options: VisualDocsCheckOptions, hits: string[]): void => {
  if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
    hits.push(`${rel}:1: entry[${index}] must be a JSON object (RFC-005-LIVING-VISUAL-DOCS)`);
    return;
  }

  for (const field of REQUIRED_FIELDS) {
    const value = Reflect.get(entry, field);
    if (typeof value !== 'string' || value.trim().length === 0) {
      hits.push(`${rel}:1: entry[${index}] missing required non-empty field "${field}" (RFC-005-LIVING-VISUAL-DOCS)`);
    }
  }

  const asset = Reflect.get(entry, 'asset');
  if (typeof asset === 'string' && asset.trim().length > 0 && ![rootDir, path.join(rootDir, 'public'), manifestDir].some((b) => fs.existsSync(path.resolve(b, asset)))) {
    hits.push(`${rel}:1: entry[${index}] asset "${asset}" does not exist on disk (RFC-005-LIVING-VISUAL-DOCS)`);
  }

  const capturedAt = Reflect.get(entry, 'capturedAt');
  if (typeof capturedAt !== 'string' || capturedAt.trim().length === 0) return;
  const millis = ISO_DATE_RE.test(capturedAt.trim()) ? Date.parse(capturedAt.trim()) : Number.NaN;
  if (!Number.isFinite(millis)) {
    hits.push(`${rel}:1: entry[${index}] capturedAt "${capturedAt}" is not a valid ISO date (RFC-005-LIVING-VISUAL-DOCS)`);
    return;
  }

  if (options.maxAgeDays !== undefined) {
    const ageDays = ((options.now ?? new Date()).getTime() - millis) / MS_PER_DAY;
    if (ageDays > options.maxAgeDays) hits.push(`${rel}:1: entry[${index}] capturedAt "${capturedAt}" is stale (${ageDays.toFixed(1)}d > ${options.maxAgeDays}d) (RFC-005-LIVING-VISUAL-DOCS)`);
  }
};

/** Validates one optional `visual-manifest.json` file against required fields and staleness policy. */
export const validateManifestFile = (rootDir: string, rel: string, options: VisualDocsCheckOptions, hits: string[]): void => {
  const fullPath = path.resolve(rootDir, rel);
  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) return;
  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  } catch (err) {
    hits.push(`${rel}:1: invalid JSON in visual manifest (${err instanceof Error ? err.message : String(err)}) (RFC-005-LIVING-VISUAL-DOCS)`);
    return;
  }

  const entries = extractEntries(parsed);
  if (!entries) {
    hits.push(`${rel}:1: visual manifest must be an array or { entries: [...] } (RFC-005-LIVING-VISUAL-DOCS)`);
    return;
  }
  const manifestDir = path.dirname(fullPath);
  for (let i = 0; i < entries.length; i += 1) validateManifestEntry(rootDir, manifestDir, rel, i, entries[i], options, hits);
};
