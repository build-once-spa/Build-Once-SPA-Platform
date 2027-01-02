import fs from 'node:fs';
import path from 'node:path';

/** Extracted bullet lead from an archive document. */
export interface CoverageLead {
  readonly text: string;
  readonly indent: number;
  readonly must: boolean;
  readonly line: number;
}

const codepoint = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Resolves a configured path relative to `rootDir` when not absolute. */
export const resolveCoveragePath = (rootDir: string, configured: string): string =>
  path.isAbsolute(configured) ? configured : path.resolve(rootDir, configured);

const stripPins = (text: string): string =>
  text
    .replace(/(RFC-\d{3}`?\*{0,2})(\s+)(\(?)v\d+\.\d+\+?,?\s*/g, (_m, id: string, sp: string, paren: string) => (paren ? `${id}${sp}(` : `${id} `))
    .replace(/engineering-rfcs@v\d+\.\d+/g, 'engineering-rfcs@<pinned-tag>');

/** Normalizes Markdown text for pin-insensitive phrase matching. */
export const normalizeCoverageText = (text: string): string =>
  stripPins(text).toLowerCase().replace(/[*`_]/g, '').replace(/[^a-z0-9§]+/g, ' ').trim();

/** Returns the first `count` normalized words of a string. */
export const firstCoverageWords = (text: string, count: number): string =>
  normalizeCoverageText(text).split(' ').slice(0, count).join(' ');

/** Reads a file if it exists as a regular file, or returns `null`. */
export const readCoverageFile = (rootDir: string, configured: string): string | null => {
  const full = resolveCoveragePath(rootDir, configured);
  return fs.existsSync(full) && fs.statSync(full).isFile() ? fs.readFileSync(full, 'utf8') : null;
};

/** Recursively collects matching source file contents under `configuredDir`. */
export const walkCoverageSources = (rootDir: string, configuredDir: string, extensions: readonly string[]): string[] => {
  const dir = resolveCoveragePath(rootDir, configuredDir);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => codepoint(a.name, b.name));
  return entries.flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walkCoverageSources(rootDir, full, extensions);
    return entry.isFile() && extensions.some((ext) => entry.name.endsWith(ext)) ? [fs.readFileSync(full, 'utf8')] : [];
  });
};

/** Extracts top-level and sub-bullet lead phrases from an archive Markdown file. */
export const extractCoverageLeads = (markdown: string): CoverageLead[] => {
  const leads: CoverageLead[] = [];
  markdown.split('\n').forEach((raw, index) => {
    const match = /^(\s*)(?:[-*]|\d+\.)\s+(.*)$/.exec(raw);
    if (match === null) return;
    const indent = (match[1] ?? '').length;
    const body = match[2] ?? '';
    const bold = /^\*\*(.+?)\*\*/.exec(body);
    const text = bold !== null ? bold[1] ?? '' : body.split(/\s+/).slice(0, 6).join(' ');

    if (normalizeCoverageText(text).split(' ').length < 2 && indent > 0) return;
    leads.push({
      text,
      indent,
      must: /MUST/.test(body.slice(0, 220)),
      line: index + 1,
    });
  });
  return leads;
};

/** Reads an optional JSON phrase equivalence map. */
export const readCoverageEquivalence = (
  rootDir: string,
  equivalencePath: string | undefined,
  problems: string[],
): Record<string, string> => {
  if (equivalencePath === undefined) return {};
  const raw = readCoverageFile(rootDir, equivalencePath);
  if (raw === null) {
    problems.push(`MISSING equivalence map ${equivalencePath}`);
    return {};
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      problems.push(`INVALID equivalence map ${equivalencePath}`);
      return {};
    }

    return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
  } catch {
    problems.push(`INVALID equivalence map ${equivalencePath}`);
    return {};
  }
};
