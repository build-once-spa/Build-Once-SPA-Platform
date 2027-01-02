import { defineGovernanceConfig } from './packages/governance/src/index.ts';

const FANOUT_GLOBS = ['.github/workflows/**', 'packages/governance/src/config/**', 'packages/governance/src/handoff/**', 'packages/agentic/src/**'];
const PROVENANCE_GLOBS = ['.github/workflows/**', 'packages/governance/src/handoff/**', 'packages/governance/src/tracker/**', 'packages/agentic/src/**', 'scripts/**'];

const COVERAGE_INCLUDES = ['packages/*/src/**', 'examples/*/src/**', 'examples/shared/**', 'examples/cdk-app/lib/**', 'examples/cloudflare-terraform/src/**'];
const ISOLATED_UNIT_TESTS = [
  'packages/agentic/src/skills/__tests__/skillRegistry.test.ts',
  'packages/client-router/src/__tests__/browserRuntime.test.ts',
  'packages/client-router/src/__tests__/browserWindow.test.ts',
  'packages/client-router/src/__tests__/createClientRouter.test.ts',
  'packages/deploy-cli/src/__tests__/chromeStartup.test.ts',
  'packages/deploy-cli/src/__tests__/deployCli.test.ts',
  'packages/deploy-cli/src/__tests__/verifyDeployment.test.ts',
  'packages/deploy-cli/src/browser/__tests__/chromeCdpRunner.test.ts',
  'packages/deploy-cli/src/verify/__tests__/manifestRetry.test.ts',
  'packages/deploy-cli/src/verify/__tests__/probes.test.ts',
  'packages/governance/src/__tests__/deliveryParity.test.ts',
  'packages/governance/src/__tests__/priorityScore.test.ts',
  'packages/governance/src/config/defaults/__tests__/envDefaults.test.ts',
  'packages/governance/src/lint/__tests__/astRuleChecks.test.ts',
  'packages/governance/src/lint/v249/__tests__/compositionRootConfigCheck.test.ts',
  'packages/runtime-base-path/src/__tests__/runtimeEdgeCases.test.ts',
  'packages/runtime-base-path/src/utils/__tests__/getSafeRuntimeGlobal.test.ts',
  'examples/bio-imaging/src/app/__tests__/bioAppHelpers.test.ts',
  'examples/bio-imaging/src/shared/api/__tests__/bioNetworkProof.test.ts',
  'examples/clinical-portal/src/app/__tests__/portalAppHelpers.test.ts',
  'examples/clinical-portal/src/shared/api/__tests__/liveNetworkProof.test.ts',
  'examples/mission-console/src/app/__tests__/missionAppHelpers.test.ts',
  'examples/mission-console/src/shared/api/__tests__/liveNetworkProof.test.ts',
  'examples/pnl-explorer/src/app/__tests__/pnlAppHelpers.test.ts',
  'examples/pnl-explorer/src/shared/api/__tests__/pnlNetworkProof.test.ts',
  'examples/shared/layout-dogfood/__tests__/bindDrawer.test.ts',
  'examples/shared/persona-lens/__tests__/heroLens.test.ts',
];
const NODE_INTEGRATION_TESTS = [
  'baseContext', 'bioImaging', 'clinicalPortal', 'cloudflareEdgeParity',
  'consumerTypesBoundary', 'demoTintTokens', 'displayMatrix', 'localEdgeInstance',
  'missionConsole', 'pnlExplorer', 'sharedBuildArtifactWorkflow',
  'wave3DemoInvariants', 'zeroFlashBootShell',
].map((name) => `tests/integration/${name}.test.ts`);

export default defineGovernanceConfig({
  presets: ['rfc-001', 'spa-app'],
  lint: {
    skipDirs: ['node_modules', 'dist', 'dist-lib', 'dist-legacy', 'dist-packages', 'dist-workbench', '.git', 'cdk.out', 'coverage', 'base-context'],
    allowedCastFiles: ['playwrightRunner.ts', 'getSafeRuntimeGlobal.ts'],
    strictHygiene: { mode: 'enforce', themeFilePatterns: ['theme', 'token', 'palette', 'styles'] },
    functions: { mode: 'enforce', strictness: 1.0, newFilesStrictness: 1.0, baseRef: 'origin/main' },
    structure: {
      mode: 'enforce',
      sourceRoots: ['packages', 'examples'],
      allowedDirs: ['packages/governance/src/lint'],
      allowedFiles: ['examples/shared/main.ts', 'examples/shared/package.json'],
      requireBarrels: false,
      requireTypeBarrelReExport: false,
      requireMirroredUnitTests: true,
      coverageScopeAudit: true,
      spaSrcTopology: {
        mode: 'enforce',
        roots: ['examples/clinical-portal/src', 'examples/bio-imaging/src', 'examples/mission-console/src', 'examples/pnl-explorer/src', 'examples/shared'],
        allowedRootDirs: ['action-feedback', 'config', 'display-matrix', 'glossary', 'guided-tour', 'in-page-nav', 'layout-dogfood', 'persona-lens', 'platform', 'presets', 'theme'],
      },
      dependencyDepth: { mode: 'error', warnDepth: 2, maxDepth: 3 },
      upwardImportDepth: { mode: 'error', maxDepth: 2, scope: 'new-files', baseRef: 'origin/main' },
      moduleExports: { mode: 'error', maxValueExports: 4, scope: 'new-files', baseRef: 'origin/main' },
      unusedSymbols: { mode: 'error', scope: 'new-files', baseRef: 'origin/main', checkUnusedImports: true, checkUnusedExports: true },
      granularImports: {
        mode: 'error', scope: 'all', baseRef: 'origin/main',
        allowNamespaceFor: ['node:*', 'typescript', 'aws-cdk-lib', 'aws-cdk-lib/*'],
        checkNoWildcardReexport: true, checkNoLocalWildcardReexport: true,
        checkNoUndeclaredBarrelFile: true, checkNoInternalBarrelImport: true,
        allowlist: ['examples/**', 'tools/config/**', 'tools/local-edge-server/**'],
      },
      coverageIncludes: COVERAGE_INCLUDES,
      coverageDocumentedExclusions: ['examples/*', 'examples/cdk-app/bin', 'examples/cdk-app/test', 'examples/cloudflare-terraform/worker', 'examples/vue-webpack'],
      subpathAbsoluteImports: true, compositionRootDefaults: true, livingDocsSync: true, workflowStageDag: true,
      handoffFreshness: false, assignAtStart: true, clickableReferences: true, explicitMergeQueues: true, livingVisualDocs: true,
      explicitPackageBoundaries: true, cleanNpmTarball: true, packageMetadataHygiene: true, runtimeEngines: true, noUnnecessaryJsFiles: true,
      // Retained .js/.mjs exceptions (RFC-001-NO-UNNECESSARY-JS-FILES); see CODEBASE_TOUR.md for per-entry rationale
      jsFileAllowlist: ['eslint.config.mjs', 'examples/*/webpack.config.js', 'packages/*/bin/cli.mjs', 'tools/local-edge-server/fixture/**'],
    },
  },
  coverage: {
    minLines: 80, minBranches: 75, minFuncs: 80,
    includes: COVERAGE_INCLUDES,
    excludes: ['**/__tests__/**', '**/__fixtures__/**'],
    tests: [
      'packages/*/src/**/__tests__/*.test.ts', 'examples/*/src/**/__tests__/*.test.ts',
      'examples/shared/**/__tests__/*.test.ts', 'examples/cdk-app/lib/__tests__/*.test.ts',
      'examples/cdk-app/test/*.test.ts', 'tools/**/__tests__/*.test.ts', ...NODE_INTEGRATION_TESTS,
    ],
    isolatedTests: [...ISOLATED_UNIT_TESTS, ...NODE_INTEGRATION_TESTS],
  },
  rfcScore: {
    rfcRepo: 'bbcawodu/engineering-rfcs',
    rfcRef: 'v2.91',
    baseRef: 'origin/main',
    failUnder: 85,
    warnUnder: 95,
  },
  prPolicy: {
    operationalChecklist: {
      mode: 'warn',
    },
    conditionalPrBodySections: [
      { section: 'Merge Queue', mode: 'warn', changedFileGlobs: FANOUT_GLOBS,
        guidance: 'Multi-target or dependency-ordered fan-outs: persist the numbered linked queue (ordered linked targets, dependency rationale, prerequisites, stop conditions, post-step verification, plan-only fresh per-action approval reminder) and surface the queue or explicit exemption plus gate result in the user-visible ready report. Technical independence alone does not exempt a multi-PR batch with overlapping files, shared ticket closure, batched approvals, or post-merge tails. Truly single-target/order-insensitive work: write "No ordered merge queue required — <concrete rationale>". Validate with: npx build-once-agentic context handoff --check HANDOFF.md --require merge-queue' },
      { section: 'Commands/Method', mode: 'warn', changedFileGlobs: PROVENANCE_GLOBS,
        guidance: 'For derived calculations/rankings/audits/verification claims/handoffs: observable commands/queries/scripts run, data source/selection criteria, and how the conclusion was computed.' },
      { section: 'Progress/Checkpoints', mode: 'warn', changedFileGlobs: PROVENANCE_GLOBS,
        guidance: 'Visible work-log baseline: at each meaningful checkpoint state checkpoint/phase, Running commands + Why + linked script summary, Result/evidence, Next; separate completed checkpoints with a clear --- delimiter; publish candidate PR links immediately after creation + repeat while waiting; detailed end-state report with PR links/evidence/scripts/queue/approvals/gaps; at completion show end-state summary (changes, verification evidence, remaining approval-gated steps, gaps).' },
    ],
    visualEvidence: {
      sharedUiGlobs: ['examples/shared/**'],
      surfaces: [
        { id: 'clinical-portal', label: 'Clinical Portal', endpoint: '/', globs: ['examples/clinical-portal/src/**', 'examples/clinical-portal/index.html'] },
        { id: 'mission-console', label: 'Defense FMV', endpoint: '/defense/', globs: ['examples/mission-console/src/**', 'examples/mission-console/index.html'] },
        { id: 'pnl-explorer', label: 'Finance PnL', endpoint: '/finance/', globs: ['examples/pnl-explorer/src/**', 'examples/pnl-explorer/index.html'] },
        { id: 'bio-imaging', label: 'Bio-Imaging', endpoint: '/bio/', globs: ['examples/bio-imaging/src/**', 'examples/bio-imaging/index.html'] },
      ],
    },
  },
  ticketSync: {
    projectBoard: {
      projectIds: ['PVT_kwHOAPuoJM4BwLXn', 'PVT_kwDOFg34Xs4BwLwu', 'PVT_kwDOFg35Hc4BwLwt'],
      ownerLogins: ['bbcawodu', 'build-once-spa', 'openwebclient'],
      parityMode: 'enforce',
    },
    priorityScore: {
      mode: 'enforce',
      fieldName: 'Priority Score',
      roiFieldName: 'ROI',
      effortFieldName: 'Effort Points',
      legacyFieldNames: ['Score'],
      decimals: 2,
      reportRankAdvisory: true,
    },
  },
  aiContext: {
    extends: ['packages/agentic/base-context'],
    targets: [
      { kind: 'agents-md', path: 'AGENTS.md' },
      { kind: 'claude-md', path: 'CLAUDE.md' },
      { kind: 'gemini-md', path: 'GEMINI.md' },
    ],
  },
});
