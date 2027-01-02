import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import { DEFAULT_REUSABLE_GATE_REF, SPA_BUNDLER } from '#create-app/config';
import { buildPackageJson } from '#create-app/templates/packageJsonBuilder';
import { buildPrTemplate } from '#create-app/templates/prTemplateBuilder';
import type { PlannedFile, ResolvedScaffoldConfig } from '#create-app/types';

const buildTsConfig = (config: ResolvedScaffoldConfig): string => {
  const isTscEsm = config.bundler === SPA_BUNDLER.TSC_ESM;
  const compilerOptions: Record<string, unknown> = {
    target: 'ES2022',
    module: 'ESNext',
    moduleResolution: 'Bundler',
    strict: true,
    noUncheckedIndexedAccess: true,
    exactOptionalPropertyTypes: true,
    isolatedModules: true,
    skipLibCheck: true,
    noEmit: !isTscEsm,
    ...(isTscEsm ? { rootDir: './src', outDir: './dist' } : {}),
    ...(config.framework === 'react' ? { jsx: 'react-jsx' } : {}),
  };

  return `${JSON.stringify({ compilerOptions, include: ['src/**/*.ts', ...(config.framework === 'react' ? ['src/**/*.tsx'] : []), ...(config.framework === 'vue' ? ['src/**/*.vue'] : [])] }, null, 2)}\n`;
};

const buildGovernanceConfig = (config: ResolvedScaffoldConfig): string => {
  const mode = config.governance === 'strict' ? 'enforce' : 'warn';
  return `import { defineGovernanceConfig } from '@build-once-spa/governance/config';

export default defineGovernanceConfig({
  presets: ['rfc-001', 'spa-app'],
  lint: {
    skipDirs: ['node_modules', 'dist', '.git'],
    strictHygiene: { mode: '${mode}' },
    functions: { mode: '${mode}', strictness: 1.0 },
  },
});
`;
};

const buildCiWorkflow = (config: ResolvedScaffoldConfig): string => {
  return `name: CI

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

permissions:
  contents: read
  pull-requests: read

jobs:
  pr-gate:
    uses: ${DEFAULT_REUSABLE_GATE_REF}
    with:
      typecheck-command: npm run typecheck
      lint-command: npm run lint
      build-command: npm run build
      test-command: npm test
      run-quality-check: ${config.governance === 'strict' ? 'true' : 'false'}
      upload-artifact-name: ${config.appName}-dist
      upload-artifact-path: dist
`;
};

const buildDeployWorkflow = (): string => {
  return `name: Build-Once Delivery

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  id-token: write

jobs:
  deliver:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version-file: .nvmrc
          cache: npm
      - run: npm ci
      - run: npm run build
      - run: npm run deploy:plan
`;
};

const buildReadme = (config: ResolvedScaffoldConfig): string => {
  return `# ${config.appName}

Build-once, deploy-anywhere **${config.framework}** SPA (${config.bundler}) scaffolded by \`@build-once-spa/create-app\`.

## Scripts

- \`npm run dev\` — Start local development server
- \`npm run typecheck\` — Run strict TypeScript check
- \`npm run build\` — Produce runtime-base-path-agnostic \`dist/\` bundle
- \`npm test\` — Run unit tests via \`node --test\`
- \`npm run lint\` — Run \`@build-once-spa/governance\` RFC-001 lint
`;
};

/** Generates shared platform configuration, CI, and metadata files for any preset. */
export const buildCommonFiles = (config: ResolvedScaffoldConfig): PlannedFile[] => {
  const files: PlannedFile[] = [
    { path: '.github/PULL_REQUEST_TEMPLATE.md', content: buildPrTemplate() },
    { path: '.github/workflows/ci.yml', content: buildCiWorkflow(config) },
    { path: '.gitignore', content: 'node_modules/\ndist/\ncoverage/\n.DS_Store\n' },
    { path: '.nvmrc', content: '22.18.0\n' },
    { path: 'README.md', content: buildReadme(config) },
    { path: 'build-once-spa.config.ts', content: buildGovernanceConfig(config) },
    { path: PACKAGE_MANIFEST_FILENAME, content: buildPackageJson(config) },
    { path: 'tsconfig.json', content: buildTsConfig(config) },
    {
      path: 'version.json',
      content: `${JSON.stringify({
        app: config.appName,
        framework: config.framework,
        bundler: config.bundler,
        version: '0.1.0',
      }, null, 2)}\n`,
    },
  ];

  if (config.deploy !== 'none') {
    files.push({ path: '.github/workflows/deploy.yml', content: buildDeployWorkflow() });
  }

  if (config.agentic === 'base') {
    files.push({
      path: '.agentic/config.json',
      content: `${JSON.stringify({ extends: ['@build-once-spa/agentic/base-context'], app: config.appName }, null, 2)}\n`,
    });
  }

  return files;
};
