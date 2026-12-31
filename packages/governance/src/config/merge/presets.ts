import {
  AUTHOR_RFC_SOURCE_CONFIG,
  AUTHOR_SIBLING_REPOS,
  AUTHOR_UI_DEPENDENCY_PATTERNS,
} from '../defaults/authorOrgDefaults.ts';
import type { GovernanceConfig, GovernancePresetName } from '../types/governance.ts';
import { mergeGovernanceConfig } from './mergeConfig.ts';

export { mergeGovernanceConfig };

/** Canonical list of all built-in `GovernancePresetName` keys. */
export const GOVERNANCE_PRESET_NAMES: readonly GovernancePresetName[] = [
  'rfc-001',
  'zero-framework',
  'spa-app',
  'backend-service',
  'docs-only',
  'brownfield',
  'org-recommended',
  'author-strict',
];

/** Built-in composable presets selectable via `presets: [...]` in `build-once-spa.config.ts`. */
export const GOVERNANCE_PRESETS: Readonly<Record<GovernancePresetName, GovernanceConfig>> = {
  'rfc-001': {
    coverage: { minLines: 80, minBranches: 75, minFuncs: 80 },
    rfcScore: { failUnder: 85, warnUnder: 95, failOnMust: true },
  },
  'zero-framework': {
    lint: { forbiddenImports: ['react', 'vue', '@angular/core', 'svelte'] },
  },
  'spa-app': {
    lint: { skipDirs: ['dist', 'dist-lib', 'dist-legacy', 'dist-workbench'] },
    prPolicy: {
      // Rounded ~25% reduction from 750 (750 * 0.75 = 562.5 -> 560).
      diffSizeBudget: { warnLines: 560 },
      previewTesting: { enabled: true, mode: 'warn' },
    },
  },
  'backend-service': {
    lint: { boundaryDirs: { controllers: ['controllers', 'handlers'] } },
    coverage: { minLines: 80, minBranches: 75, minFuncs: 80 },
    prPolicy: { previewTesting: { enabled: false } },
  },
  'docs-only': {
    coverage: { minLines: 0, minBranches: 0, minFuncs: 0 },
    delivery: { deliveryMode: 'merge-terminal' },
    prPolicy: {
      conventionalTitle: true,
      ticketPolicy: { required: true },
      publishSafety: { enabled: true },
      previewTesting: { enabled: false },
    },
  },
  brownfield: {
    lint: {
      functions: { mode: 'audit' },
      placement: { mode: 'warn', genericBuckets: false },
      structure: {
        mode: 'audit',
        directoryLandingReadmes: { enabled: false, mode: 'off' },
        spaSrcTopology: { mode: 'off' },
      },
    },
  },
  'org-recommended': {
    coverage: { minLines: 80, minBranches: 75, minFuncs: 80 },
    rfcScore: { failUnder: 85, warnUnder: 95, failOnMust: true },
    lint: {
      emptyDirs: { enabled: true, mode: 'enforce' },
      strictHygiene: { mode: 'audit' },
      functions: { mode: 'off' },
      placement: { mode: 'warn', genericBuckets: false },
      structure: {
        mode: 'audit',
        directoryLandingReadmes: { enabled: false, mode: 'off' },
        spaSrcTopology: { mode: 'off' },
      },
    },
    prPolicy: {
      conventionalTitle: { enabled: true, mode: 'warn' },
      ticketPolicy: { required: true, mode: 'warn' },
      publishSafety: { enabled: true },
      operationalChecklist: { enabled: true, mode: 'warn' },
    },
  },
  'author-strict': {
    coverage: { minLines: 80, minBranches: 75, minFuncs: 80 },
    rfcScore: { rfcRepo: AUTHOR_RFC_SOURCE_CONFIG.repo, failUnder: 85, warnUnder: 95, failOnMust: true },
    lint: {
      emptyDirs: { enabled: true, mode: 'enforce' },
      siblingPaths: { enabled: true, mode: 'enforce', siblingRepos: AUTHOR_SIBLING_REPOS },
      strictHygiene: { mode: 'enforce' },
      functions: { mode: 'enforce', strictness: 1.0 },
      placement: { mode: 'enforce', genericBuckets: true },
      structure: {
        mode: 'enforce',
        directoryLandingReadmes: { enabled: true, mode: 'enforce' },
        spaSrcTopology: { mode: 'enforce' },
      },
    },
    prPolicy: {
      conventionalTitle: { enabled: true, mode: 'warn' },
      ticketPolicy: { required: true, mode: 'warn' },
      publishSafety: { enabled: true },
      operationalChecklist: { enabled: true, mode: 'warn' },
      visualEvidence: { enabled: true, mode: 'warn', uiDependencyPatterns: AUTHOR_UI_DEPENDENCY_PATTERNS },
    },
    workLog: { verbosity: 'detailed', requireScriptLinks: true },
  },
};
