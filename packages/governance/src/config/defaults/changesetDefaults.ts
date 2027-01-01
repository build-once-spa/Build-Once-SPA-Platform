import { AUTHOR_UI_DEPENDENCY_PATTERNS } from './authorOrgDefaults.ts';
import { STALE_BASE_MODE } from './staleBaseDefaults.ts';
import type { ResolvedGovernanceConfig } from '../types/resolved.ts';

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

/** Default changeset template, body section, conventional title, size budget, safety, and ticket-link policy. */
export const DEFAULT_CHANGESET_POLICY: ResolvedGovernanceConfig['changesetPolicy'] = {
  templatePaths: ['.github/PULL_REQUEST_TEMPLATE.md', '.github/pull_request_template.md', '.gitlab/merge_request_templates/Default.md', '.gitlab/merge_request_templates/default.md', 'PULL_REQUEST_TEMPLATE.md'],
  requiredTemplateSections: [
    'Linked Issue / Ticket',
    'Overview',
    'Description',
    'Reviewer Roles',
    'Testing Instructions',
    'PR Checklist',
    'Operational Readiness Checklist',
  ],
  requiredPrBodySections: [
    'Overview',
    'Description',
    'Testing Instructions',
    'Operational Readiness Checklist',
  ],
  requiredBodySectionsMode: 'warn',
  previewCommentMarker: '<!-- build-once-spa-preview-comment -->',
  previewRetentionDays: 14,
  conventionalTitle: {
    enabled: true,
    mode: 'warn',
    types: ['feat', 'fix', 'refactor', 'docs', 'chore', 'ci', 'test', 'perf', 'build', 'revert'],
    requireScope: false,
  },
  diffSizeBudget: {
    mode: 'warn',
    warnLines: 300,
    maxLines: 750,
    exemptLabels: ['chore:large-diff-approved'],
    excludeGlobs: [
      '**/package-lock.json',
      '**/pnpm-lock.yaml',
      '**/yarn.lock',
      '**/Cargo.lock',
      '**/__baselines__/**',
      '**/__tests__/**',
      '**/__fixtures__/**',
      'examples/**',
      '**/dist/**',
      '**/dist-lib/**',
      '**/dist-packages/**',
    ],
  },
  visualEvidence: {
    enabled: true,
    mode: 'warn',
    uiGlobs: [
      '**/*.css',
      '**/index.html',
      '**/*Styles.ts',
      '**/*Render*.ts',
      'src/views/**',
      'src/components/**',
      'packages/ui-*/**',
      'workbench/**',
      'examples/*/src/**',
    ],
    excludeGlobs: ['**/*.test.ts', '**/__tests__/**', 'tests/**', '**/*.md'],
    exemptLabels: ['chore:no-ui-visual-change'],
    surfaces: [],
    sharedUiGlobs: [],
    dependencyManifestGlobs: ['**/package.json', '**/package-lock.json', '**/npm-shrinkwrap.json'],
    uiDependencyPatterns: AUTHOR_UI_DEPENDENCY_PATTERNS,
    uiWorkflowGlobs: [],
    requireVerifiedNoVisualChange: false,
  },
  previewTesting: {
    enabled: true,
    mode: 'warn',
    clientGlobs: DEFAULT_PREVIEW_CLIENT_GLOBS,
    excludeGlobs: DEFAULT_PREVIEW_EXCLUDE_GLOBS,
    exemptLabels: ['chore:no-preview-required'],
    requirePreviewUrl: true,
    requireHappyPath: true,
    requireSadPath: true,
  },
  operationalChecklist: {
    enabled: true,
    mode: 'warn',
  },
  publishSafety: {
    enabled: true,
    forbiddenFiles: ['**/.env', '**/.env.*', '**/.DS_Store', '**/*.pem', '**/*.key'],
    forbiddenContentPatterns: ['AKIA[0-9A-Z]{16}', '-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----'],
  },
  ticketPolicy: {
    required: true,
    mode: 'warn',
    closingKeywords: ['close', 'closes', 'closed', 'fix', 'fixes', 'fixed', 'resolve', 'resolves', 'resolved'],
    exemptLabels: ['chore:no-ticket', 'hotfix'],
    exemptActors: ['dependabot[bot]', 'renovate[bot]', 'github-actions[bot]'],
    exemptBranches: ['release/*'],
    allowCrossRepo: true,
  },
  staleBaseBranch: /*#__PURE__*/ Object.freeze({ enabled: true, mode: STALE_BASE_MODE.ERROR, maxCommitsBehind: 15, maxMergeBaseAgeHours: 72, failOnConflict: true }),
};

/** @deprecated Use `DEFAULT_CHANGESET_POLICY` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
export const DEFAULT_PR_POLICY = DEFAULT_CHANGESET_POLICY;
