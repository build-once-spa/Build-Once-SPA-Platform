import { defineGovernanceConfig } from './packages/governance/src/index.ts';

export default defineGovernanceConfig({
  presets: ['rfc-001', 'spa-app'],
  lint: {
    allowedCastFiles: ['playwrightRunner.ts', 'getSafeRuntimeGlobal.ts'],
  },
  coverage: {
    minLines: 80,
    minBranches: 75,
    minFuncs: 80,
    includes: ['packages/*/src/**'],
    excludes: ['**/__tests__/**'],
    tests: [
      'packages/runtime-base-path/src/__tests__/*.test.ts',
      'packages/vite-adapter/src/__tests__/*.test.ts',
      'packages/cdk-spa-preview/src/__tests__/*.test.ts',
      'packages/governance/src/__tests__/*.test.ts',
      'packages/agentic/src/__tests__/*.test.ts',
      'packages/deploy-cli/src/__tests__/*.test.ts',
      'packages/npm-publisher/src/__tests__/*.test.ts',
      'examples/cdk-app/test/parseStackConfig.test.ts',
      'tests/integration/*.test.ts',
    ],
  },
  rfcScore: {
    rfcRepo: 'bbcawodu/engineering-rfcs',
    rfcRef: 'v2.38',
    baseRef: 'origin/main',
    failUnder: 85,
    warnUnder: 95,
  },
  prPolicy: {
    requiredTemplateSections: [
      'PR Checklist',
      'Overview',
      'Description',
      'Reviewer Roles',
      'Testing Instructions',
      'Before & After Visual Evidence',
      'Merge Queue',
      'Commands/Method',
      'Progress/Checkpoints',
      'Operational Readiness Checklist',
    ],
    requiredPrBodySections: [
      'Overview',
      'Description',
      'Testing Instructions',
      'Operational Readiness Checklist',
      'Merge Queue',
      'Commands/Method',
      'Progress/Checkpoints',
    ],
    operationalChecklist: {
      mode: 'error',
    },
    visualEvidence: {
      sharedUiGlobs: ['examples/shared/**'],
      surfaces: [
        {
          id: 'clinical-portal',
          label: 'Clinical Portal',
          endpoint: '/',
          globs: ['examples/clinical-portal/src/**', 'examples/clinical-portal/index.html'],
        },
        {
          id: 'mission-console',
          label: 'Defense FMV',
          endpoint: '/defense/',
          globs: ['examples/mission-console/src/**', 'examples/mission-console/index.html'],
        },
        {
          id: 'pnl-explorer',
          label: 'Finance PnL',
          endpoint: '/finance/',
          globs: ['examples/pnl-explorer/src/**', 'examples/pnl-explorer/index.html'],
        },
        {
          id: 'bio-imaging',
          label: 'Bio-Imaging',
          endpoint: '/bio/',
          globs: ['examples/bio-imaging/src/**', 'examples/bio-imaging/index.html'],
        },
      ],
    },
  },
  ticketSync: {
    projectBoard: {
      projectIds: [
        'PVT_kwHOAPuoJM4BwLXn',
        'PVT_kwDOFg34Xs4BwLwu',
        'PVT_kwDOFg35Hc4BwLwt',
      ],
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
    targets: [
      { kind: 'agents-md', path: 'AGENTS.md' },
      { kind: 'claude-md', path: 'CLAUDE.md' },
      { kind: 'gemini-md', path: 'GEMINI.md' },
    ],
  },
});
