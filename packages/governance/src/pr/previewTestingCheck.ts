import type { ResolvedGovernanceConfig } from '../config/types.ts';
import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';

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

/** Result returned by `injectPreviewUrlIntoBody`. */
export interface InjectPreviewUrlResult {
  readonly body: string;
  readonly updated: boolean;
}

/** Default client-side path globs triggering deployed sandbox preview testing instructions. */
export const DEFAULT_PREVIEW_CLIENT_GLOBS: readonly string[] = Object.freeze([
  'src/**',
  'public/**',
  '**/*.css',
  '**/*.html',
  'packages/ui-*/**',
  'packages/platform/**',
  'packages/runtime-base-path/**',
  'packages/vite-adapter/**',
  'packages/react-adapter/**',
  'packages/vue-adapter/**',
  'workbench/**',
  'examples/*/src/**',
  'examples/*/public/**',
  'examples/*/index.html',
  'examples/shared/**',
  'apps/*/src/**',
  'apps/*/public/**',
  'apps/*/index.html',
]);

/** Default non-client, test, docs, and package-metadata exclusions for preview testing checks. */
export const DEFAULT_PREVIEW_EXCLUDE_GLOBS: readonly string[] = Object.freeze([
  '**/*.test.ts',
  '**/*.spec.ts',
  '**/__tests__/**',
  '**/__fixtures__/**',
  'tests/**',
  '**/*.md',
  '**/package.json',
  '**/package-lock.json',
  'packages/governance/**',
  'packages/agentic/**',
  'packages/npm-publisher/**',
  'packages/cdk-*/**',
  'packages/deploy-cli/**',
]);

const TESTING_HEADING_RE = /^##\s+Testing\s+Instructions\b.*$/mi;
const NO_PREVIEW_RE = /^\s*(?:[-*]\s*)?(?:\*\*)?No deployed preview(?:\*\*)?\s*:\s*\S.+$/mi;
const PLACEHOLDER_URL_RE = /https?:\/\/[^\s)`]*<[^>]+>[^\s)`]*/i;
const HTTPS_URL_RE = /https:\/\/[a-z0-9.-]+(?::\d+)?(?:\/[^\s)`<>]*)?/gi;
const HAPPY_PATH_RE = /\bhappy\s+paths?\b/i;
const SAD_PATH_RE = /\b(?:sad\s+paths?|edge\s+cases?|negative\s+paths?|failure\s+modes?)\b/i;
const PREVIEW_LINE_RE = /^(\*\*Deployed(?: Ephemeral)? Preview URL:\*\*)\s*.+$/mi;
const MANIFEST_LINE_RE = /^(\*\*Build Provenance Manifest:\*\*)\s*.+$/mi;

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

function extractTestingSection(body: string): { readonly start: number; readonly end: number; readonly headingEnd: number; readonly content: string } | null {
  const match = TESTING_HEADING_RE.exec(body);
  if (!match || match.index === undefined) return null;

  const headingEnd = match.index + match[0].length;
  const rest = body.slice(headingEnd);
  const nextHeading = /\n##\s+/.exec(rest);
  const end = nextHeading ? headingEnd + nextHeading.index : body.length;

  return { start: match.index, end, headingEnd, content: body.slice(headingEnd, end) };
}

function findLivePreviewUrls(section: string): readonly string[] {
  const matches = section.match(HTTPS_URL_RE) ?? [];
  return matches.filter((rawUrl) => {
    try {
      const host = new URL(rawUrl).hostname.toLowerCase();
      return !NON_PREVIEW_HOSTS.has(host) && !host.endsWith('.local');
    } catch {
      return false;
    }
  });
}

/**
 * Enforces diff-scoped RFC-001 §10.4 deployed sandbox/preview verification instructions
 * inside `## Testing Instructions` whenever client-side files change.
 */
export function evaluatePreviewTesting(
  input: PreviewTestingInput,
  policy: ResolvedGovernanceConfig['prPolicy']['previewTesting'],
): PreviewTestingFinding[] {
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
}

/** Idempotently injects or replaces the deployed ephemeral preview URL inside `## Testing Instructions`. */
export function injectPreviewUrlIntoBody(
  body: string,
  previewUrl: string,
  manifestUrl?: string,
): InjectPreviewUrlResult {
  const section = extractTestingSection(body);
  if (!section) return { body, updated: false };

  let nextContent = section.content;
  const trimmedPreview = previewUrl.trim();
  const trimmedManifest = manifestUrl?.trim();

  if (PREVIEW_LINE_RE.test(nextContent)) {
    nextContent = nextContent.replace(PREVIEW_LINE_RE, `$1 ${trimmedPreview}`);
  } else if (PLACEHOLDER_URL_RE.test(nextContent)) {
    nextContent = nextContent.replace(PLACEHOLDER_URL_RE, trimmedPreview);
  } else if (!nextContent.includes(trimmedPreview)) {
    const manifestLine = trimmedManifest ? `\n**Build Provenance Manifest:** ${trimmedManifest}` : '';
    nextContent = `\n\n**Deployed Ephemeral Preview URL:** ${trimmedPreview}${manifestLine}\n${nextContent.replace(/^\n+/, '\n')}`;
  }

  if (trimmedManifest && MANIFEST_LINE_RE.test(nextContent)) {
    nextContent = nextContent.replace(MANIFEST_LINE_RE, `$1 ${trimmedManifest}`);
  }

  const nextBody = `${body.slice(0, section.headingEnd)}${nextContent}${body.slice(section.end)}`;
  return { body: nextBody, updated: nextBody !== body };
}
