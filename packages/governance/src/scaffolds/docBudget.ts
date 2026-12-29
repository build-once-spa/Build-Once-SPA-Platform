import fs from 'node:fs';
import path from 'node:path';
import type { ResolvedGovernanceConfig } from '../config/types/resolved.ts';
import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';
import type { DocBudgetReport, DocBudgetViolation } from './types/scaffold.ts';

const walkMarkdownFiles = (dir: string, rootDir: string, out: string[] = []): string[] => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;

    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkMarkdownFiles(full, rootDir, out);
    else if (entry.name.endsWith('.md')) out.push(path.relative(rootDir, full).replace(/\\/g, '/'));
  }

  return out;
};

/** Counts words deterministically (whitespace-delimited tokens, matching `wc -w`). */
export const countMarkdownWords = (markdown: string): number => {
  const trimmed = markdown.trim();
  return trimmed.length === 0 ? 0 : trimmed.split(/\s+/).length;
};

/** Evaluates repository Markdown files against the configured word budget (`check-doc-budget`). */
export const evaluateDocBudget = (
  rootDir: string,
  config: ResolvedGovernanceConfig['docBudget'],
  maxWordsOverride?: number,
): DocBudgetReport => {
  const resolvedRoot = path.resolve(rootDir);
  const maxWords = maxWordsOverride ?? config.maxWords;
  const candidates = walkMarkdownFiles(resolvedRoot, resolvedRoot)
    .filter((rel) => matchesGlobPatterns(rel, config.includeGlobs, config.excludeGlobs))
    .sort();

  const violations: DocBudgetViolation[] = [];
  for (const rel of candidates) {
    const words = countMarkdownWords(fs.readFileSync(path.join(resolvedRoot, rel), 'utf8'));
    if (words > maxWords) violations.push({ path: rel, words, maxWords });
  }

  return {
    ok: violations.length === 0,
    maxWords,
    filesChecked: candidates.length,
    violations,
  };
};
