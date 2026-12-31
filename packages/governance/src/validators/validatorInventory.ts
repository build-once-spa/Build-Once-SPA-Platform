import { ORPHAN_DEFERRED_AST_RULE_KEY } from '#config/defaults/orphanDeferredRuleDefaults.ts';
import { STALE_BASE_CLI_COMMAND, STALE_BASE_VALIDATOR_ID } from '#config/defaults/staleBaseCliDefaults.ts';
import type { DeterministicValidatorCategory, DeterministicValidatorEntry } from './types.ts';
import { GOVERNANCE_GUARD_VALIDATORS } from './validatorInventoryGovernance.ts';

/** Canonical inventory of deterministic validators consolidated in `@build-once-spa/*` (`#222`). */
export const DETERMINISTIC_VALIDATORS_INVENTORY: readonly DeterministicValidatorEntry[] = [
  {
    id: 'rfc-ast-lint',
    package: '@build-once-spa/governance',
    command: 'build-once-gov lint',
    exportName: 'runRfcLint',
    category: 'lint',
    deterministic: true,
    description: 'Strict TypeScript AST, modularity ceiling, readability §7.5, and v2.49 structure checks.',
  },
  {
    id: 'coverage-gate',
    package: '@build-once-spa/governance',
    command: 'build-once-gov coverage-gate',
    exportName: 'runCoverageGate',
    category: 'coverage',
    deterministic: true,
    description: 'Enforces minimum line, branch, and function test coverage floors.',
  },
  {
    id: 'rfc-score',
    package: '@build-once-spa/governance',
    command: 'build-once-gov rfc-score',
    exportName: 'runRfcScore',
    category: 'rfc',
    deterministic: true,
    description: 'Executable RFC manifest scoring with polyglot [0, 1] topology and SARIF ingestion.',
  },
  {
    id: 'changeset-gate',
    package: '@build-once-spa/governance',
    command: 'build-once-gov check-changeset',
    exportName: 'evaluateChangeset',
    category: 'changeset',
    deterministic: true,
    description: 'Validates PR/MR/git changeset sections, conventional title, ticket links, diff budget, and checklists.',
  },
  {
    id: STALE_BASE_VALIDATOR_ID,
    package: '@build-once-spa/governance',
    command: `build-once-gov ${STALE_BASE_CLI_COMMAND}`,
    exportName: 'evaluateStaleBaseBranch',
    category: 'changeset',
    deterministic: true,
    description: 'Detects merge-base staleness and conflict risk against base ref, failing closed with an actionable rebase prompt.',
  },
  {
    id: ORPHAN_DEFERRED_AST_RULE_KEY,
    package: '@build-once-spa/governance',
    command: 'build-once-gov lint',
    exportName: 'checkOrphanDeferredModules',
    category: 'lint',
    deterministic: true,
    description: 'Flags modules under deferred/ or #deferred/* boundaries with 0 non-test production callers in src/ or generic deferred/ buckets.',
  },
  {
    id: 'quality-contract',
    package: '@build-once-spa/governance',
    command: 'build-once-gov check-quality',
    exportName: 'checkRepoQualityContract',
    category: 'changeset',
    deterministic: true,
    description: 'Verifies PR template required sections and scaffold parity.',
  },
  {
    id: 'publish-safety-audit',
    package: '@build-once-spa/governance',
    command: 'build-once-gov audit-publish-safety',
    exportName: 'runPublishSafetyAudit',
    category: 'security-privacy',
    deterministic: true,
    description: 'Scans repository files for forbidden artifacts (.env/.DS_Store/keys), tokens, workstation paths, and forbidden terms.',
  },
  {
    id: 'ticket-creation-floor',
    package: '@build-once-spa/governance',
    command: 'build-once-gov ticket-create-validate',
    exportName: 'validateTicketCreation',
    category: 'tracker',
    deterministic: true,
    description: 'Validates ticket labels, body sections, board fields, Priority Score, unassigned rule, and ProjectV2 memberships.',
  },
  {
    id: 'board-auto-upsert',
    package: '@build-once-spa/governance',
    command: 'build-once-gov board-upsert',
    exportName: 'upsertIssuesToProjectBoards',
    category: 'tracker',
    deterministic: true,
    description: 'Discovers cross-org repositories and idempotently upserts missing issues onto ProjectV2 boards.',
  },
  {
    id: 'delivery-status-parity',
    package: '@build-once-spa/governance',
    command: 'build-once-gov reconcile-ticket-status',
    exportName: 'reconcileTicketStatus',
    category: 'tracker',
    deterministic: true,
    description: 'Enforces delivery:* label, issue state, and ProjectV2 Status parity.',
  },
  {
    id: 'priority-score-parity',
    package: '@build-once-spa/governance',
    command: 'build-once-gov reconcile-priority-score',
    exportName: 'reconcilePriorityScore',
    category: 'tracker',
    deterministic: true,
    description: 'Reconciles computed Priority Score (ROI / Effort Points) across ProjectV2 boards.',
  },
  {
    id: 'box-containment-probe',
    package: '@build-once-spa/deploy-cli',
    exportName: 'probeBoxContainment',
    category: 'browser-ui',
    deterministic: true,
    description: 'RFC-005 element-level horizontal overflow and container box-containment DOM probe.',
  },
  {
    id: 'live-origin-verifier',
    package: '@build-once-spa/deploy-cli',
    exportName: 'verifyLiveOrigin',
    category: 'live-origin',
    deterministic: true,
    description: 'Verifies live origin version.json commit SHA parity and HTML freshness headers.',
  },
  ...GOVERNANCE_GUARD_VALIDATORS,
];

/** Returns consolidated deterministic validators, optionally filtered by category. */
export const listDeterministicValidators = (
  category?: DeterministicValidatorCategory,
): readonly DeterministicValidatorEntry[] => {
  if (!category) return DETERMINISTIC_VALIDATORS_INVENTORY;
  return DETERMINISTIC_VALIDATORS_INVENTORY.filter((entry) => entry.category === category);
};
