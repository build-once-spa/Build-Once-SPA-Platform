/** Default reusable PR merge gate workflow reference for scaffolded repositories. */
export const DEFAULT_REUSABLE_GATE_REF =
  // rfc-allow RFC-004-COMPOSITION-ROOT-DEFAULTS: canonical reusable-pr-merge-gate default for scaffolded SPAs
  'build-once-spa/Build-Once-SPA-Platform/.github/workflows/reusable-pr-merge-gate.yml@main';

/** Canonical framework presets supported by `create-app`. */
export const SPA_FRAMEWORK = /*#__PURE__*/ Object.freeze({
  REACT: 'react',
  VUE: 'vue',
  ZERO_DEP: 'zero-dep',
} as const);

/** Canonical bundler identifiers supported by `create-app` templates. */
export const SPA_BUNDLER = /*#__PURE__*/ Object.freeze({
  VITE: 'vite',
  WEBPACK: 'webpack',
  TSC_ESM: 'tsc-esm',
} as const);

/** Canonical deployment target presets supported by `create-app`. */
export const DEPLOY_TARGET = /*#__PURE__*/ Object.freeze({
  FIREBASE: 'firebase',
  GITHUB_PAGES: 'github-pages',
  CLOUDFLARE: 'cloudflare',
  AWS_CDK: 'aws-cdk',
  NONE: 'none',
} as const);

/** Canonical governance configuration modes supported by `create-app`. */
export const GOVERNANCE_MODE = /*#__PURE__*/ Object.freeze({
  MINIMAL: 'minimal',
  STRICT: 'strict',
} as const);

/** Canonical agentic context integration modes supported by `create-app`. */
export const AGENTIC_MODE = /*#__PURE__*/ Object.freeze({
  NONE: 'none',
  BASE: 'base',
} as const);

/** Canonical living template repository preset identifiers. */
export const LIVING_TEMPLATE_PRESET_ID = /*#__PURE__*/ Object.freeze({
  REACT: 'template-spa-react',
  VUE: 'template-spa-vue',
  ZERO_DEP: 'template-spa-zero-dep',
} as const);

/** Canonical shared scaffold file paths emitted across framework templates. */
export const SCAFFOLD_FILE_PATHS = Object.freeze({
  APP_TEST: 'src/__tests__/app.test.ts',
  STYLES_CSS: 'src/styles.css',
} as const);
