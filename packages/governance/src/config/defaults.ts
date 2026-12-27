import { DEFAULT_EMPTY_DIRS_CONFIG } from './emptyDirsPolicyTypes.ts';
import { DEFAULT_SIBLING_PATHS_CONFIG } from './lintPolicyTypes.ts';
import { DEFAULT_STRICT_HYGIENE_CONFIG } from './strictLintPolicyTypes.ts';
import { DEFAULT_STRUCTURE_CONFIG } from './structurePolicyTypes.ts';
import { DEFAULT_PREVIEW_CLIENT_GLOBS, DEFAULT_PREVIEW_EXCLUDE_GLOBS } from './changesetPolicyTypes.ts';
import { DEFAULT_DOC_BUDGET_CONFIG } from '../scaffolds/defaults.ts';
import type { ResolvedGovernanceConfig } from './types.ts';

export { DEFAULT_DOC_BUDGET_CONFIG };

/** Default injectable RFC manifest coordinates and GitHub Models advisory endpoint. */
export const DEFAULT_RFC_SOURCE_CONFIG = {
  repo: 'bbcawodu/engineering-rfcs',
  ref: 'v2.45',
  rawBaseUrl: 'https://raw.githubusercontent.com',
  manifestPath: 'rules/rfc-manifest.json',
  aiEndpoint: 'https://models.github.ai/inference/chat/completions',
  aiModel: 'openai/gpt-4o-mini',
} as const;

/** Default RFC-001 §10.4 coverage floor percentages applied when no config overrides are provided. */
export const DEFAULT_COVERAGE_THRESHOLDS = {
  minLines: 80,
  minBranches: 75,
  minFuncs: 80,
} as const;

/** Default directory exclusions, readability thresholds, and architectural boundary folders for AST lint. */
export const DEFAULT_LINT_CONFIG: ResolvedGovernanceConfig['lint'] = {
  skipDirs: ['node_modules', 'dist', 'dist-lib', 'dist-legacy', 'dist-packages', 'dist-workbench', '.git', 'cdk.out', 'coverage'],
  allowedCastFiles: [],
  forbiddenImports: [],
  boundaryDirs: {
    platform: ['platform'],
    selectors: ['selectors', 'store'],
    controllers: ['controllers'],
  },
  readability: {
    maxBlockStatements: 7,
    minStatementsForSpanCheck: 4,
    maxBlockLines: 12,
    requireExportedJsDoc: true,
  },
  emptyDirs: DEFAULT_EMPTY_DIRS_CONFIG,
  siblingPaths: DEFAULT_SIBLING_PATHS_CONFIG,
  strictHygiene: DEFAULT_STRICT_HYGIENE_CONFIG,
  structure: DEFAULT_STRUCTURE_CONFIG,
};

/** Default changeset template, body section, conventional title, size budget, safety, and ticket-link policy. */
export const DEFAULT_CHANGESET_POLICY: ResolvedGovernanceConfig['changesetPolicy'] = {
  templatePaths: [
    '.github/PULL_REQUEST_TEMPLATE.md',
    '.github/pull_request_template.md',
    '.gitlab/merge_request_templates/Default.md',
    '.gitlab/merge_request_templates/default.md',
    'PULL_REQUEST_TEMPLATE.md',
  ],
  requiredTemplateSections: [
    'PR Checklist',
    'Overview',
    'Description',
    'Reviewer Roles',
    'Testing Instructions',
    'Operational Readiness Checklist',
  ],
  requiredPrBodySections: [
    'Overview',
    'Description',
    'Testing Instructions',
    'Operational Readiness Checklist',
  ],
  previewCommentMarker: '<!-- build-once-spa-preview-comment -->',
  previewRetentionDays: 14,
  conventionalTitle: {
    enabled: true,
    types: ['feat', 'fix', 'refactor', 'docs', 'chore', 'ci', 'test', 'perf', 'build', 'revert'],
    requireScope: false,
  },
  diffSizeBudget: {
    warnLines: 300,
    maxLines: 750,
    exemptLabels: ['chore:large-diff-approved'],
    excludeGlobs: [
      '**/package-lock.json',
      '**/pnpm-lock.yaml',
      '**/yarn.lock',
      '**/Cargo.lock',
      '**/__baselines__/**',
      '**/dist/**',
      '**/dist-lib/**',
      '**/dist-packages/**',
    ],
  },
  visualEvidence: {
    enabled: true,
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
    uiDependencyPatterns: ['shared-browser-client-components', '@openwebclient/*'],
    uiWorkflowGlobs: [],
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
    closingKeywords: ['close', 'closes', 'closed', 'fix', 'fixes', 'fixed', 'resolve', 'resolves', 'resolved'],
    exemptLabels: ['chore:no-ticket', 'hotfix'],
    exemptActors: ['dependabot[bot]', 'renovate[bot]', 'github-actions[bot]'],
    exemptBranches: ['release/*'],
    allowCrossRepo: true,
  },
};

/** @deprecated Use `DEFAULT_CHANGESET_POLICY` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
export const DEFAULT_PR_POLICY = DEFAULT_CHANGESET_POLICY;

/** Default optional GitHub About metadata hygiene checks (`audit-repo-hygiene`). */
export const DEFAULT_REPO_HYGIENE_CONFIG: ResolvedGovernanceConfig['repoHygiene'] = {
  expectedHomepages: {},
  forbiddenDescriptionTerms: [],
};

/** Default issue-tracker API coordinates, parent rollup behavior, and drift audit policy. */
export const DEFAULT_TICKET_SYNC_POLICY: ResolvedGovernanceConfig['ticketSync'] = {
  apiBaseUrl: 'https://api.github.com',
  graphqlUrl: 'https://api.github.com/graphql',
  timeoutMs: 10000,
  autoCloseParent: true,
  idempotentProgressComment: true,
  progressCommentMarker: '<!-- bos-parent-issue-sync -->',
  driftAudit: {
    lookbackDays: 7,
    maxOpenHoursAfterMerge: 24,
    ignoreRepos: [],
    ignoreLabels: [],
    repeatExemptionThreshold: 2,
  },
};

/** Default tiered verification floor policy (`agentic` default for 100% backwards compatibility). */
export const DEFAULT_DELIVERY_CONFIG: ResolvedGovernanceConfig['delivery'] = {
  verification: {
    floor: 'agentic',
    preProdFloor: 'agentic',
    postProdFloor: 'agentic',
    ledgerCommentMarker: '<!-- bos-verification-ledger -->',
  },
};

/** Default portable AI context layout (RFC-006): 16,384-byte always-loaded budget, AGENTS.md as canonical adapter. */
export const DEFAULT_AI_CONTEXT_CONFIG: ResolvedGovernanceConfig['aiContext'] = {
  extends: [],
  sourceDir: '.ai',
  coreFile: 'core.md',
  modulesDir: 'modules',
  environmentFile: 'modules/environment.md',
  targets: [{ kind: 'agents-md', path: 'AGENTS.md' }],
  budgets: { alwaysLoadedBytes: 16384 },
  rfc: {},
  handoff: { path: '.ai/handoff.md', repos: [], staleEnvDays: 30 },
  rules: { scope: 'global', digest: { enabled: false, verbatimIds: [] } },
  bundle: null,
  duplicates: null,
  coverage: null,
  hooks: null,
  install: null,
};

/** Default visible work-log baseline: true/default detailed template with `---` separators and script-link summaries. */
export const DEFAULT_WORK_LOG_CONFIG: ResolvedGovernanceConfig['workLog'] = {
  enabled: true,
  verbosity: 'detailed',
  delimiter: '---',
  requireScriptLinks: true,
};

/** Fully populated baseline governance configuration merged under user presets and overrides. */
export const DEFAULT_GOVERNANCE_CONFIG: ResolvedGovernanceConfig = {
  presets: ['rfc-001'],
  target: { language: 'typescript', runtime: 'browser-modern' },
  typingStrictness: 1,
  lint: DEFAULT_LINT_CONFIG,
  coverage: {
    minLines: DEFAULT_COVERAGE_THRESHOLDS.minLines,
    minBranches: DEFAULT_COVERAGE_THRESHOLDS.minBranches,
    minFuncs: DEFAULT_COVERAGE_THRESHOLDS.minFuncs,
    includes: [],
    excludes: ['**/__tests__/**'],
    tests: [],
  },
  rfcScore: {
    rfcRepo: DEFAULT_RFC_SOURCE_CONFIG.repo,
    rfcRef: DEFAULT_RFC_SOURCE_CONFIG.ref,
    rawBaseUrl: DEFAULT_RFC_SOURCE_CONFIG.rawBaseUrl,
    manifestPath: DEFAULT_RFC_SOURCE_CONFIG.manifestPath,
    baseRef: 'origin/main',
    allFiles: false,
    failUnder: 85,
    warnUnder: 95,
    failOnMust: true,
    floatingRefs: ['main', 'master', 'head', 'develop'],
    fetchTimeoutMs: 5000,
    aiEndpoint: DEFAULT_RFC_SOURCE_CONFIG.aiEndpoint,
    aiModel: DEFAULT_RFC_SOURCE_CONFIG.aiModel,
  },
  prPolicy: DEFAULT_CHANGESET_POLICY,
  changesetPolicy: DEFAULT_CHANGESET_POLICY,
  repoHygiene: DEFAULT_REPO_HYGIENE_CONFIG,
  ticketSync: DEFAULT_TICKET_SYNC_POLICY,
  delivery: DEFAULT_DELIVERY_CONFIG,
  aiContext: DEFAULT_AI_CONTEXT_CONFIG,
  workLog: DEFAULT_WORK_LOG_CONFIG,
  docBudget: DEFAULT_DOC_BUDGET_CONFIG,
};
