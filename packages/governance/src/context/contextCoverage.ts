import fs from 'node:fs';
import path from 'node:path';
import type { AiContextSettings } from './contextTypes.ts';

/** Resolved optional archive/coverage settings (`aiContext.coverage`). */
export type ContextCoverageSettings = NonNullable<AiContextSettings['coverage']>;

/** Deterministic archive-coverage report. */
export interface ContextCoverageReport {
  readonly ok: boolean;
  readonly checked: number;
  readonly missing: number;
  readonly problems: readonly string[];
}

interface Lead {
  readonly text: string;
  readonly indent: number;
  readonly must: boolean;
  readonly line: number;
}

const codepoint = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const resolvePath = (rootDir: string, configured: string): string => (path.isAbsolute(configured) ? configured : path.resolve(rootDir, configured));
const stripPins = (text: string): string =>
  text
    .replace(/(RFC-\d{3}`?\*{0,2})(\s+)(\(?)v\d+\.\d+\+?,?\s*/g, (_m, id: string, sp: string, paren: string) => (paren ? `${id}${sp}(` : `${id} `))
    .replace(/engineering-rfcs@v\d+\.\d+/g, 'engineering-rfcs@<pinned-tag>');
const normalize = (text: string): string => stripPins(text).toLowerCase().replace(/[*`_]/g, '').replace(/[^a-z0-9§]+/g, ' ').trim();
const firstWords = (text: string, count: number): string => normalize(text).split(' ').slice(0, count).join(' ');

function readFileText(rootDir: string, configured: string): string | null {
  const full = resolvePath(rootDir, configured);
  return fs.existsSync(full) && fs.statSync(full).isFile() ? fs.readFileSync(full, 'utf8') : null;
}

function walk(rootDir: string, configuredDir: string, extensions: readonly string[]): string[] {
  const dir = resolvePath(rootDir, configuredDir);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => codepoint(a.name, b.name));
  return entries.flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(rootDir, full, extensions);
    return entry.isFile() && extensions.some((ext) => entry.name.endsWith(ext)) ? [fs.readFileSync(full, 'utf8')] : [];
  });
}

function extractLeads(markdown: string): Lead[] {
  const leads: Lead[] = [];
  markdown.split('\n').forEach((raw, index) => {
    const match = /^(\s*)(?:[-*]|\d+\.)\s+(.*)$/.exec(raw);
    if (match === null) return;
    const indent = (match[1] ?? '').length;
    const body = match[2] ?? '';
    const bold = /^\*\*(.+?)\*\*/.exec(body);
    const text = bold !== null ? bold[1] ?? '' : body.split(/\s+/).slice(0, 6).join(' ');

    if (normalize(text).split(' ').length < 2 && indent > 0) return;
    leads.push({ text, indent, must: /MUST/.test(body.slice(0, 220)), line: index + 1 });
  });
  return leads;
}

function readEquivalence(rootDir: string, equivalencePath: string | undefined, problems: string[]): Record<string, string> {
  if (equivalencePath === undefined) return {};
  const raw = readFileText(rootDir, equivalencePath);
  if (raw === null) {
    problems.push(`MISSING equivalence map ${equivalencePath}`);
    return {};
  }

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      problems.push(`INVALID equivalence map ${equivalencePath}`);
      return {};
    }

    return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
  } catch {
    problems.push(`INVALID equivalence map ${equivalencePath}`);
    return {};
  }
}

/** Evaluates lossless archive coverage, TASKS headings, and provenance rows offline. */
export function evaluateContextCoverage(rootDir: string, settings: ContextCoverageSettings): ContextCoverageReport {
  const problems: string[] = [];
  let checked = 0;
  const corpus = normalize(settings.sourceDirs.flatMap((dir) => walk(rootDir, dir, settings.sourceExtensions)).join('\n'));
  const equivalence = readEquivalence(rootDir, settings.equivalencePath, problems);

  for (const archive of settings.archives) {
    const markdown = readFileText(rootDir, archive.file);
    if (markdown === null) {
      checked += 1;
      problems.push(`MISSING archive file ${archive.file}`);
      continue;
    }

    let core: string | null = null;
    if (archive.coreFile !== undefined) {
      const coreParts: string[] = [];
      for (const file of [archive.coreFile, ...(archive.catalogFile === undefined ? [] : [archive.catalogFile])]) {
        const text = readFileText(rootDir, file);
        if (text === null) problems.push(`MISSING core file ${file}`);
        else coreParts.push(text);
      }
      core = coreParts.length === 0 ? null : normalize(coreParts.join('\n'));
    }

    for (const lead of extractLeads(markdown)) {
      checked += 1;
      const key = normalize(lead.text);
      const mapped = equivalence[key];
      const targetPhrase = mapped !== undefined ? normalize(mapped) : key;
      if (!corpus.includes(targetPhrase)) problems.push(`MISSING [${archive.name}:${lead.line}] ${lead.text}${mapped !== undefined ? ` (mapped -> ${mapped})` : ''}`);

      if (core !== null && lead.indent === 0 && !core.includes(firstWords(lead.text, 4))) {
        problems.push(`NOT INDEXED IN CORE${lead.must ? ' (MUST)' : ''} [${archive.name}:${lead.line}] ${lead.text}`);
      }
    }
  }

  if (settings.tasks !== undefined) {
    const tasks = readFileText(rootDir, settings.tasks.file);
    const headings = readFileText(rootDir, settings.tasks.headingsFile);
    if (tasks === null) problems.push(`MISSING TASKS file ${settings.tasks.file}`);
    if (headings === null) problems.push(`MISSING TASKS headings ${settings.tasks.headingsFile}`);
    if (tasks !== null && headings !== null) {
      const tasksText = normalize(tasks);
      for (const heading of headings.split('\n').filter(Boolean)) {
        checked += 1;
        if (!tasksText.includes(normalize(heading.replace(/^#+\s*/, '')))) problems.push(`MISSING TASKS heading ${heading}`);
      }
    }
  }

  if (settings.provenance !== undefined) {
    const { file, externalPrefixes, externalRoot } = settings.provenance;
    const provenance = readFileText(rootDir, file);
    if (provenance === null) problems.push(`MISSING provenance file ${file}`);
    else {
      for (const row of provenance.split('\n')) {
        const match = /\|\s*(covered|added)\s*→\s*([^|]+?)\s*\|?\s*$/.exec(row);
        if (match === null) continue;

        checked += 1;
        const spec = (match[2] ?? '').replace(/`/g, '');
        const [pathPart, fragment] = spec.split('#');

        const isExternal = externalPrefixes.some((prefix) => (pathPart ?? '').startsWith(prefix));
        const target = isExternal
          ? path.resolve(rootDir, externalRoot ?? '.', pathPart ?? '')
          : resolvePath(rootDir, pathPart ?? '');

        if (isExternal && !fs.existsSync(target)) continue;

        if (!fs.existsSync(target)) problems.push(`MISSING provenance target ${spec}`);
        else if (fragment !== undefined && !normalize(fs.readFileSync(target, 'utf8')).includes(normalize(fragment))) {
          problems.push(`MISSING provenance fragment ${spec}`);
        }
      }
    }
  }

  return { ok: problems.length === 0, checked, missing: problems.length, problems };
}

/** Formats a coverage report deterministically (problems then summary). */
export function formatContextCoverageReport(report: ContextCoverageReport): string {
  return [...report.problems, `coverage: ${report.checked} items checked, missing=${report.missing}`].join('\n');
}
