import type { TitleBodyMismatchFinding } from './types/drift.ts';
import type { BacklogIssueInput } from './types/audit.ts';

const STOPWORDS = new Set([
  'add', 'and', 'all', 'are', 'but', 'chore', 'create', 'docs', 'feat', 'fix', 'for', 'from',
  'implement', 'into', 'new', 'not', 'only', 'refactor', 'support', 'test', 'that', 'the',
  'this', 'update', 'use', 'using', 'wire', 'with',
]);

const extractConventionalScope = (title: string): readonly string[] => {
  const match = /^[a-z]+\(([^)]+)\)\s*:/.exec(title.trim().toLowerCase());
  if (!match?.[1]) return [];
  return match[1].split(/[/,\s-]+/).map((t) => t.trim()).filter((t) => t.length >= 2);
};

/** Normalizes and tokenizes issue title/body text into domain keywords. */
export const tokenizeBacklogText = (text: string): string[] => {
  const raw = text
    .replace(/^[a-z]+(?:\([^)]+\))?\s*:/i, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
  return [...new Set(raw)];
};

const extractBodyFocusText = (body: string): string => {
  const summaryMatch = /##\s+(?:Summary|Intent|Roadmap|Overview)\s*\r?\n([\s\S]*?)(?:\r?\n##\s+|$)/i.exec(body);
  return summaryMatch?.[1]?.trim() ? summaryMatch[1] : body;
};

/** Detects issues whose title scope or domain tokens mismatch their body summary/roadmap text. */
export const detectTitleBodyMismatches = (
  items: readonly BacklogIssueInput[],
  minOverlap = 0.25,
): readonly TitleBodyMismatchFinding[] => {
  const findings: TitleBodyMismatchFinding[] = [];
  const sorted = [...items].sort((a, b) => a.repo.localeCompare(b.repo) || a.number - b.number);

  for (const item of sorted) {
    const bodyText = extractBodyFocusText(item.body).trim();
    if (!bodyText) continue;

    const scopes = extractConventionalScope(item.title);
    const titleTokens = [...new Set([...scopes, ...tokenizeBacklogText(item.title)])];
    if (titleTokens.length === 0) continue;

    const bodyTokens = new Set([...tokenizeBacklogText(bodyText), ...tokenizeBacklogText(item.body)]);
    const matched = titleTokens.filter((t) => bodyTokens.has(t));
    const overlapRatio = Math.round((matched.length / titleTokens.length) * 100) / 100;
    const missingScope = scopes.find((s) => !bodyTokens.has(s));

    if (missingScope || overlapRatio < minOverlap) {
      findings.push({
        repo: item.repo,
        number: item.number,
        title: item.title,
        titleDomains: titleTokens,
        matchedDomains: matched,
        overlapRatio,
        detail: missingScope
          ? `Title scope "${missingScope}" is absent from issue body summary/roadmap (overlap ${overlapRatio}).`
          : `Title domain tokens [${titleTokens.join(', ')}] have low overlap (${overlapRatio}) with issue body.`,
      });
    }
  }

  return findings;
};
