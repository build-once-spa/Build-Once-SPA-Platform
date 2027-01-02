/**
 * Externalized personal/org defaults applied only by opt-in presets such as `author-strict`.
 */
export const AUTHOR_SIBLING_REPOS: readonly string[] = Object.freeze([
  'build-once-spa-platform',
  'Build-Once-SPA-Platform',
  'shared-browser-client-components',
  'best-media-software-system-ever',
  'openclient-security-plane',
  'engineering-rfcs',
  'ComputerScienceGuide',
  'ai-context',
  'portfolio',
]);

/** Externalized UI dependency patterns for visual-evidence dependency bump gates. */
export const AUTHOR_UI_DEPENDENCY_PATTERNS: readonly string[] = Object.freeze([
  'shared-browser-client-components',
  '@openwebclient/*',
]);

/** Externalized RFC manifest source coordinates for the author's RFC hub. */
export const AUTHOR_RFC_SOURCE_CONFIG = /*#__PURE__*/ Object.freeze({
  repo: 'bbcawodu/engineering-rfcs',
  ref: 'v2.92',
  rawBaseUrl: 'https://raw.githubusercontent.com',
  manifestPath: 'rules/rfc-manifest.json',
  aiEndpoint: 'https://models.github.ai/inference/chat/completions',
  aiModel: 'openai/gpt-4o-mini',
} as const);
