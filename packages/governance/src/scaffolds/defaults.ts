import type { DocBudgetConfig } from './types/scaffold.ts';

const PLATFORM_WORKFLOWS_BASE = 'build-once-spa/Build-Once-SPA-Platform/.github/workflows';

/** Default reusable workflow references emitted by scaffold generators. */
export const DEFAULT_SCAFFOLD_REFS = {
  firebaseDeploy: `${PLATFORM_WORKFLOWS_BASE}/reusable-firebase-hosting-deploy.yml@main`,
  staticDeploy: `${PLATFORM_WORKFLOWS_BASE}/reusable-static-deploy.yml@main`,
  mergeGate: `${PLATFORM_WORKFLOWS_BASE}/reusable-pr-merge-gate.yml@main`,
  ticketSync: `${PLATFORM_WORKFLOWS_BASE}/reusable-ticket-sync.yml@main`,
  s3Preview: `${PLATFORM_WORKFLOWS_BASE}/spa-preview-release.yml@main`,
  rfcCompliance: `${PLATFORM_WORKFLOWS_BASE}/reusable-rfc-compliance.yml@main`,
  npmPublish: `${PLATFORM_WORKFLOWS_BASE}/reusable-npm-publish.yml@main`,
} as const;

/** Default CLI command strings emitted when scaffold configs omit pinned versions. */
export const DEFAULT_SCAFFOLD_CLI = {
  deployCli: 'npx --yes @build-once-spa/deploy-cli@0.5.10',
  deployCliLegacy: 'npx --yes @build-once-spa/deploy-cli@0.4.2',
  govCli: 'npx --yes @build-once-spa/governance@0.34.0',
  govCliLegacy: 'npx --yes @build-once-spa/governance@0.15.0',
  localGovCli: 'npm exec --no -- build-once-gov',
} as const;

/** Default atomic Markdown word-budget policy (`check-doc-budget`). */
export const DEFAULT_DOC_BUDGET_CONFIG: Required<DocBudgetConfig> = {
  maxWords: 2500,
  includeGlobs: [
    'README.md',
    'DEMO.md',
    'CONTRIBUTING.md',
    'CODEBASE_TOUR.md',
    'docs/**/*.md',
    'runbooks/**/*.md',
    'provenance/**/*.md',
  ],
  excludeGlobs: ['node_modules/**', 'dist*/**', 'archive/**'],
};
