import { DEFAULT_PREVIEW_CLIENT_GLOBS, DEFAULT_PREVIEW_EXCLUDE_GLOBS } from '../config/defaults/changesetDefaults.ts';
import type { ResolvedGovernanceConfig } from '../config/types/resolved.ts';
import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';
import {
  extractTestingSection,
  injectPreviewUrlIntoBody,
  PLACEHOLDER_URL_RE,
  type InjectPreviewUrlResult,
} from './preview/previewBodyInjector.ts';

export {
  DEFAULT_PREVIEW_CLIENT_GLOBS,
  DEFAULT_PREVIEW_EXCLUDE_GLOBS,
  injectPreviewUrlIntoBody,
};
export type { InjectPreviewUrlResult };

/** Finding emitted by the diff-scoped RFC-001 §10.4 deployed sandbox preview testing check. */
export interface PreviewTestingFinding {
  readonly code: 'PREVIEW_TESTING_WARN' | 'PREVIEW_TESTING_ERROR';
  readonly severity: 'warn' | 'error';
  readonly message: string;
}

/** Input evaluated by `evaluatePreviewTesting`. */
export interface PreviewTestingInput {
  readonly body: string;
  readonly author?: string;
  readonly labels?: readonly string[];
  readonly changedPaths: readonly string[];
}

const NO_PREVIEW_RE = /^\s*(?:[-*]\s*)?(?:\*\*)?No deployed preview(?:\*\*)?\s*:\s*\S.+$/mi;
const HTTPS_URL_RE = /https:\/\/[a-z0-9.-]+(?::\d+)?(?:\/[^\s)`<>]*)?/gi;
const HAPPY_PATH_RE = /\bhappy\s+paths?\b/i;
const SAD_PATH_RE = /\b(?:sad\s+paths?|edge\s+cases?|negative\s+paths?|failure\s+modes?)\b/i;

const BOT_ACTORS = new Set(['dependabot[bot]', 'renovate[bot]', 'github-actions[bot]']);
const NON_PREVIEW_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  'github.com',
  'www.github.com',
  'api.github.com',
  'gist.github.com',
  'gist.githubusercontent.com',
  'raw.githubusercontent.com',
  'gitlab.com',
  'img.shields.io',
]);

const findLivePreviewUrls = (section: string): readonly string[] => {
  const matches = section.match(HTTPS_URL_RE) ?? [];
  return matches.filter((rawUrl) => {
    try {
      const host = new URL(rawUrl).hostname.toLowerCase();
      return !NON_PREVIEW_HOSTS.has(host) && !host.endsWith('.local');
    } catch {
      return false;
    }
  });
};

/**
 * Enforces diff-scoped RFC-001 §10.4 deployed sandbox/preview verification instructions
 * inside `## Testing Instructions` whenever client-side files change.
 */
export const evaluatePreviewTesting = (
  input: PreviewTestingInput,
  policy: ResolvedGovernanceConfig['prPolicy']['previewTesting'],
): PreviewTestingFinding[] => {
  if (!policy.enabled) return [];

  const matchedClientFiles = input.changedPaths.filter((filePath) =>
    matchesGlobPatterns(filePath, policy.clientGlobs, policy.excludeGlobs),
  );
  if (matchedClientFiles.length === 0) return [];

  const labels = (input.labels ?? []).map((l) => l.toLowerCase());
  const isExemptLabel = policy.exemptLabels.some((ex) => labels.includes(ex.toLowerCase()));
  const isBot = BOT_ACTORS.has((input.author ?? '').toLowerCase());
  if (isExemptLabel || isBot || NO_PREVIEW_RE.test(input.body)) return [];

  const section = extractTestingSection(input.body);
  if (!section) return [];

  const missing: string[] = [];

  if (policy.requirePreviewUrl) {
    const hasPlaceholder = PLACEHOLDER_URL_RE.test(section.content);
    const liveUrls = findLivePreviewUrls(section.content);
    if (hasPlaceholder) {
      missing.push('replace the unreplaced preview URL placeholder with the live deployed sandbox https:// URL');
    } else if (liveUrls.length === 0) {
      missing.push('a live deployed sandbox/ephemeral preview https:// URL (not localhost or github.com)');
    }
  }

  if (policy.requireHappyPath && !HAPPY_PATH_RE.test(section.content)) {
    missing.push('Happy Path verification steps on the deployed preview');
  }

  if (policy.requireSadPath && !SAD_PATH_RE.test(section.content)) {
    missing.push('Sad Path / Edge Case verification steps on the deployed preview');
  }

  if (missing.length === 0) return [];

  const code = policy.mode === 'error' ? 'PREVIEW_TESTING_ERROR' : 'PREVIEW_TESTING_WARN';
  const exemptLabel = policy.exemptLabels[0] ?? 'chore:no-preview-required';

  return [
    {
      code,
      severity: policy.mode,
      message: `Client-side files changed (${matchedClientFiles.slice(0, 3).join(', ')}); "## Testing Instructions" must include ${missing.join('; ')} (RFC-001 §10.4), a "No deployed preview: <reason>" line, or label "${exemptLabel}".`,
    },
  ];
};
