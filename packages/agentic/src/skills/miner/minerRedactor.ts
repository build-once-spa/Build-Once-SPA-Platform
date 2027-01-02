import type { RedactionCounts } from './types.ts';

const PROTECTED_PATTERNS: ReadonlyArray<RegExp> = [
  /(?:^|\/)\.gemini\/(?:antigravity(?:-cli)?\/)?settings\.json$/i,
  /(?:^|\/)\.gemini\/config\/config\.json$/i,
  /(?:^|\/)\.config\/opencode\/opencode\.json$/i,
  /(?:^|\/)(?:gemini|antigravity|opencode)\/(?:settings|opencode)\.json$/i,
];

const TOKEN_PATTERNS: ReadonlyArray<RegExp> = [
  new RegExp(`\\b(?:${[
    'ghp',
    'gho',
    'ghu',
    'ghs',
    'ghr',
    'github_pat',
    'npm',
    'AIza',
    'sk-proj',
    'sk',
  ].join('|')})-[A-Za-z0-9_-]{8,}\\b`, 'g'),
  new RegExp(`\\b(?:${[
    'ghp',
    'gho',
    'ghu',
    'ghs',
    'ghr',
    'github_pat',
    'npm',
  ].join('|')})_[A-Za-z0-9_]{8,}\\b`, 'g'),
  new RegExp(`\\b${['AK', 'IA'].join('')}[0-9A-Z]{16}\\b`, 'g'),
  /\bBearer\s+[A-Za-z0-9._-]{10,}\b/gi,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}\b/g,
];

const EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PATH_PATTERN = new RegExp(`(?:${['/Us', 'ers/'].join('')}[^\\s"'\`]+|${['/ho', 'me/'].join('')}[^\\s"'\`]+|${['[A-Za-z]:\\\\Us', 'ers\\\\'].join('')}[^\\s"'\`]+)`, 'g');

/**
 * Returns `true` when `filePath` targets protected Gemini/Antigravity/OpenCode settings files
 * that MUST never be read or modified (`RFC-004 §3.2`).
 */
export const isProtectedSettingsPath = (filePath: string): boolean => {
  const normalized = filePath.replace(/\\/g, '/').trim();
  return PROTECTED_PATTERNS.some((pattern) => pattern.test(normalized));
};

const replaceCount = (input: string, pattern: RegExp, replacement: string): { readonly next: string; readonly hits: number } => {
  let hits = 0;
  const next = input.replace(pattern, () => {
    hits += 1;
    return replacement;
  });
  return { next, hits };
};

/** Redacts credentials/tokens, email addresses, and workstation paths from arbitrary text. */
export const redactText = (raw: string): { readonly text: string; readonly counts: RedactionCounts } => {
  let text = raw;
  let tokens = 0;

  for (const pattern of TOKEN_PATTERNS) {
    const res = replaceCount(text, pattern, '[REDACTED_TOKEN]');
    text = res.next;
    tokens += res.hits;
  }

  const emailRes = replaceCount(text, EMAIL_PATTERN, '[REDACTED_EMAIL]');
  const pathRes = replaceCount(emailRes.next, PATH_PATTERN, '[REDACTED_PATH]');

  return {
    text: pathRes.next,
    counts: { tokens, emails: emailRes.hits, paths: pathRes.hits },
  };
};

/** Combines multiple redaction counters into one aggregate summary. */
export const mergeRedactionCounts = (a: RedactionCounts, b: RedactionCounts): RedactionCounts => {
  return {
    tokens: a.tokens + b.tokens,
    emails: a.emails + b.emails,
    paths: a.paths + b.paths,
  };
};
