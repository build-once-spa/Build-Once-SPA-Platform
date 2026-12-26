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
    operationalChecklist: {
      mode: 'error',
    },
    conditionalPrBodySections: [
      {
        section: 'Merge Queue',
        mode: 'error',
        changedFileGlobs: [
          '.github/workflows/**',
          'packages/governance/src/config/**',
          'packages/governance/src/handoff/**',
          'packages/agentic/**',
        ],
        guidance: 'Multi-target or dependency-ordered fan-outs: persist the numbered linked queue (ordered linked targets, dependency rationale, prerequisites, stop conditions, post-step verification, plan-only fresh per-action approval reminder). Single-step/independent work: write "No ordered merge queue required — <reason>". Validate with: npx build-once-agentic context handoff --check HANDOFF.md --require merge-queue',
      },
      {
        section: 'Commands/Method',
        mode: 'error',
        changedFileGlobs: [
          '.github/workflows/**',
          'packages/governance/src/handoff/**',
          'packages/governance/src/tracker/**',
          'packages/agentic/**',
          'scripts/**',
        ],
        guidance: 'For derived calculations/rankings/audits/verification claims/handoffs: observable commands/queries/scripts run, data source/selection criteria, and how the conclusion was computed.',
      },
      {
        section: 'Progress/Checkpoints',
        mode: 'error',
        changedFileGlobs: [
          '.github/workflows/**',
          'packages/governance/src/handoff/**',
          'packages/governance/src/tracker/**',
          'packages/agentic/**',
          'scripts/**',
        ],
        guidance: '1–3 line checkpoint updates at start, significant phase transitions, blockers, and completion.',
      },
    ],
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
