import fs from 'node:fs';
import path from 'node:path';
import type { AiContextSettings } from '../types.ts';
import {
  extractCoverageLeads,
  firstCoverageWords,
  normalizeCoverageText,
  readCoverageEquivalence,
  readCoverageFile,
  resolveCoveragePath,
  walkCoverageSources,
} from './contextCoverageHelpers.ts';

/** Resolved optional archive/coverage settings (`aiContext.coverage`). */
export type ContextCoverageSettings = NonNullable<AiContextSettings['coverage']>;

/** Deterministic archive-coverage report. */
export interface ContextCoverageReport {
  readonly ok: boolean;
  readonly checked: number;
  readonly missing: number;
  readonly problems: readonly string[];
}

/** Evaluates lossless archive coverage, TASKS headings, and provenance rows offline. */
export const evaluateContextCoverage = (rootDir: string, settings: ContextCoverageSettings): ContextCoverageReport => {
  const problems: string[] = [];
  let checked = 0;
  const corpus = normalizeCoverageText(
    settings.sourceDirs.flatMap((dir) => walkCoverageSources(rootDir, dir, settings.sourceExtensions)).join('\n'),
  );
  const equivalence = readCoverageEquivalence(rootDir, settings.equivalencePath, problems);

  for (const archive of settings.archives) {
    const markdown = readCoverageFile(rootDir, archive.file);
    if (markdown === null) {
      checked += 1;
      problems.push(`MISSING archive file ${archive.file}`);
      continue;
    }

    let core: string | null = null;
    if (archive.coreFile !== undefined) {
      const coreParts: string[] = [];
      for (const file of [archive.coreFile, ...(archive.catalogFile === undefined ? [] : [archive.catalogFile])]) {
        const text = readCoverageFile(rootDir, file);
        if (text === null) problems.push(`MISSING core file ${file}`);
        else coreParts.push(text);
      }
      core = coreParts.length === 0 ? null : normalizeCoverageText(coreParts.join('\n'));
    }

    for (const lead of extractCoverageLeads(markdown)) {
      checked += 1;
      const key = normalizeCoverageText(lead.text);
      const mapped = equivalence[key];
      const targetPhrase = mapped !== undefined ? normalizeCoverageText(mapped) : key;
      if (!corpus.includes(targetPhrase)) problems.push(`MISSING [${archive.name}:${lead.line}] ${lead.text}${mapped !== undefined ? ` (mapped -> ${mapped})` : ''}`);

      if (core !== null && lead.indent === 0 && !core.includes(firstCoverageWords(lead.text, 4))) {
        problems.push(`NOT INDEXED IN CORE${lead.must ? ' (MUST)' : ''} [${archive.name}:${lead.line}] ${lead.text}`);
      }
    }
  }

  if (settings.tasks !== undefined) {
    const tasks = readCoverageFile(rootDir, settings.tasks.file);
    const headings = readCoverageFile(rootDir, settings.tasks.headingsFile);
    if (tasks === null) problems.push(`MISSING TASKS file ${settings.tasks.file}`);
    if (headings === null) problems.push(`MISSING TASKS headings ${settings.tasks.headingsFile}`);
    if (tasks !== null && headings !== null) {
      const tasksText = normalizeCoverageText(tasks);
      for (const heading of headings.split('\n').filter(Boolean)) {
        checked += 1;
        if (!tasksText.includes(normalizeCoverageText(heading.replace(/^#+\s*/, '')))) problems.push(`MISSING TASKS heading ${heading}`);
      }
    }
  }

  if (settings.provenance !== undefined) {
    const { file, externalPrefixes, externalRoot } = settings.provenance;
    const provenance = readCoverageFile(rootDir, file);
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
          : resolveCoveragePath(rootDir, pathPart ?? '');

        if (isExternal && !fs.existsSync(target)) continue;

        if (!fs.existsSync(target)) problems.push(`MISSING provenance target ${spec}`);
        else if (fragment !== undefined && !normalizeCoverageText(fs.readFileSync(target, 'utf8')).includes(normalizeCoverageText(fragment))) {
          problems.push(`MISSING provenance fragment ${spec}`);
        }
      }
    }
  }

  return {
    ok: problems.length === 0,
    checked,
    missing: problems.length,
    problems,
  };
};

/** Formats a coverage report deterministically (problems then summary). */
export const formatContextCoverageReport = (report: ContextCoverageReport): string => {
  return [...report.problems, `coverage: ${report.checked} items checked, missing=${report.missing}`].join('\n');
};
