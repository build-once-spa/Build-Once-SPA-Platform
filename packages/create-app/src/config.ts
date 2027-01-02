/** Default reusable PR merge gate workflow reference for scaffolded repositories. */
export const DEFAULT_REUSABLE_GATE_REF =
  // rfc-allow RFC-004-COMPOSITION-ROOT-DEFAULTS: canonical reusable-pr-merge-gate default for scaffolded SPAs
  'build-once-spa/Build-Once-SPA-Platform/.github/workflows/reusable-pr-merge-gate.yml@main';

/** Canonical bundler identifiers supported by `create-app` templates. */
export const SPA_BUNDLER = Object.freeze({
  VITE: 'vite',
  WEBPACK: 'webpack',
  TSC_ESM: 'tsc-esm',
} as const);

/** Canonical shared scaffold file paths emitted across framework templates. */
export const SCAFFOLD_FILE_PATHS = Object.freeze({
  APP_TEST: 'src/__tests__/app.test.ts',
  STYLES_CSS: 'src/styles.css',
} as const);
