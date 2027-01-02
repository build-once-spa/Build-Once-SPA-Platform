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
