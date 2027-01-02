import {
  AUTHOR_RFC_SOURCE_CONFIG,
  AUTHOR_SIBLING_REPOS,
  AUTHOR_UI_DEPENDENCY_PATTERNS,
} from '../defaults/authorOrgDefaults.ts';
import { RULE_MODE } from '../ruleModeEnums.ts';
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
      previewTesting: { enabled: true, mode: RULE_MODE.WARN },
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
      functions: { mode: RULE_MODE.AUDIT },
      placement: { mode: RULE_MODE.WARN, genericBuckets: false },
      structure: {
        mode: RULE_MODE.AUDIT,
        directoryLandingReadmes: { enabled: false, mode: RULE_MODE.OFF },
        spaSrcTopology: { mode: RULE_MODE.OFF },
      },
    },
  },
  'org-recommended': {
    coverage: { minLines: 80, minBranches: 75, minFuncs: 80 },
    rfcScore: { failUnder: 85, warnUnder: 95, failOnMust: true },
    lint: {
      emptyDirs: { enabled: true, mode: RULE_MODE.ENFORCE },
      strictHygiene: { mode: RULE_MODE.AUDIT },
      functions: { mode: RULE_MODE.OFF },
      placement: { mode: RULE_MODE.WARN, genericBuckets: false },
      structure: {
        mode: RULE_MODE.AUDIT,
        directoryLandingReadmes: { enabled: false, mode: RULE_MODE.OFF },
        spaSrcTopology: { mode: RULE_MODE.OFF },
      },
    },
    prPolicy: {
      conventionalTitle: { enabled: true, mode: RULE_MODE.WARN },
      ticketPolicy: { required: true, mode: RULE_MODE.WARN },
      publishSafety: { enabled: true },
      operationalChecklist: { enabled: true, mode: RULE_MODE.WARN },
    },
  },
  'author-strict': {
    coverage: { minLines: 80, minBranches: 75, minFuncs: 80 },
    rfcScore: {
      rfcRepo: AUTHOR_RFC_SOURCE_CONFIG.repo,
      failUnder: 85,
      warnUnder: 95,
      failOnMust: true,
    },
    lint: {
      emptyDirs: { enabled: true, mode: RULE_MODE.ENFORCE },
      siblingPaths: { enabled: true, mode: RULE_MODE.ENFORCE, siblingRepos: AUTHOR_SIBLING_REPOS },
      strictHygiene: { mode: RULE_MODE.ENFORCE },
      functions: { mode: RULE_MODE.ENFORCE, strictness: 1.0 },
      placement: { mode: RULE_MODE.ENFORCE, genericBuckets: true },
      structure: {
        mode: RULE_MODE.ENFORCE,
        directoryLandingReadmes: { enabled: true, mode: RULE_MODE.ENFORCE },
        spaSrcTopology: { mode: RULE_MODE.ENFORCE },
      },
    },
    prPolicy: {
      conventionalTitle: { enabled: true, mode: RULE_MODE.WARN },
      ticketPolicy: { required: true, mode: RULE_MODE.WARN },
      publishSafety: { enabled: true },
      operationalChecklist: { enabled: true, mode: RULE_MODE.WARN },
      visualEvidence: {
        enabled: true,
        mode: RULE_MODE.WARN,
        uiDependencyPatterns: AUTHOR_UI_DEPENDENCY_PATTERNS,
      },
    },
    workLog: { verbosity: 'detailed', requireScriptLinks: true },
  },
};
