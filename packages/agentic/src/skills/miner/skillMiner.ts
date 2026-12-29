import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { listBundledSkills } from '#agentic/skills/bundleSkills';
import { mergeRedactionCounts, redactText } from './minerRedactor.ts';
import { readAgySessionEntries, readOpenCodeSessionEntries } from './sessionLogReader.ts';
import type {
  MinedLogEntry,
  RedactionCounts,
  SessionSourceKind,
  SkillCandidate,
  SkillMinerOptions,
  SkillMiningReport,
} from './types.ts';
import { WORKFLOW_SIGNATURES } from './workflowSignatures.ts';

const collectInstalledSkillNames = (options: SkillMinerOptions): string[] => {
  const names = new Set<string>(options.existingSkills ?? []);

  for (const skill of listBundledSkills(options.bundledSkillsDir)) {
    names.add(skill.name);
  }

  if (options.overlaySkillsDir && existsSync(options.overlaySkillsDir)) {
    for (const ent of readdirSync(options.overlaySkillsDir, { withFileTypes: true })) {
      if (ent.isDirectory() && existsSync(join(options.overlaySkillsDir, ent.name, 'SKILL.md'))) {
        names.add(ent.name);
      }
    }
  }

  return [...names].sort();
};

/**
 * Mines local Antigravity and OpenCode logs read-only into a privacy-redacted, deduplicated,
 * ROI/Effort-ranked skill promotion report (`RFC-004 §4.13`).
 */
export const mineConversationSkills = (options: SkillMinerOptions = {}): SkillMiningReport => {
  const minOccurrences = Math.max(2, options.minOccurrences ?? 2);
  const agy = options.agyDir ? readAgySessionEntries(options.agyDir) : { entries: [], skippedProtectedFiles: 0 };
  const oc = options.openCodeDir ? readOpenCodeSessionEntries(options.openCodeDir) : { entries: [], skippedProtectedFiles: 0 };
  const allEntries: readonly MinedLogEntry[] = [...agy.entries, ...oc.entries];

  let redactionCounts: RedactionCounts = { tokens: 0, emails: 0, paths: 0 };
  const redacted = allEntries.map((entry) => {
    const clean = redactText(entry.text);
    redactionCounts = mergeRedactionCounts(redactionCounts, clean.counts);
    return { ...entry, text: clean.text };
  });

  const existingSkills = collectInstalledSkillNames(options);
  const existingSet = new Set(existingSkills);
  const deduplicatedExisting: string[] = [];
  const candidates: SkillCandidate[] = [];

  for (const sig of WORKFLOW_SIGNATURES) {
    const matches = redacted.filter((e) => sig.keywords.some((kw) => kw.test(e.text)));
    if (matches.length < minOccurrences) continue;

    if (sig.coveredBySkills.some((name) => existingSet.has(name))) {
      deduplicatedExisting.push(`${sig.id} (${matches.length}x -> already covered)`);
      continue;
    }

    const sources = [...new Set<SessionSourceKind>(matches.map((m) => m.source))].sort();
    candidates.push({
      id: sig.id,
      title: sig.title,
      occurrences: matches.length,
      roi: sig.roi,
      effortDays: sig.effortDays,
      score: Number((sig.roi / sig.effortDays).toFixed(2)),
      targetHome: sig.targetHome,
      rationale: sig.rationale,
      evidenceSnippets: matches.slice(0, 3).map((m) => m.text.slice(0, 140)),
      sources,
    });
  }

  candidates.sort((a, b) => b.score - a.score || b.occurrences - a.occurrences || a.id.localeCompare(b.id));

  return {
    schemaVersion: '1.0',
    minOccurrences,
    scannedEntries: allEntries.length,
    skippedProtectedFiles: agy.skippedProtectedFiles + oc.skippedProtectedFiles,
    redactionCounts,
    existingSkills,
    deduplicatedExisting,
    candidates,
  };
};

/** Formats a `SkillMiningReport` into deterministic Markdown for review and backlog promotion. */
export const formatSkillMiningMarkdown = (report: SkillMiningReport): string => {
  const lines = [
    '# Skill Mining Report',
    '',
    `- Scanned entries: ${report.scannedEntries}`,
    `- Skipped protected settings files: ${report.skippedProtectedFiles}`,
    `- Redactions: tokens=${report.redactionCounts.tokens}, emails=${report.redactionCounts.emails}, paths=${report.redactionCounts.paths}`,
    `- Deduplicated existing skills: ${report.deduplicatedExisting.length}`,
    '',
    '## Ranked Skill Candidates',
    '',
  ];

  if (report.candidates.length === 0) {
    lines.push('No unpromoted repeatable workflow candidates met the threshold.');
    return `${lines.join('\n')}\n`;
  }

  for (const c of report.candidates) {
    lines.push(`- **${c.id}** (\`${c.targetHome}\`, score=${c.score}, roi=${c.roi}, effort=${c.effortDays}d, occurrences=${c.occurrences}, sources=${c.sources.join(',')}): ${c.title} — ${c.rationale}`);
  }

  return `${lines.join('\n')}\n`;
};
