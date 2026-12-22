import type { TargetSpec, TypingStrictnessInput } from '../polyglot/types.ts';
import type { DeliveryConfig, DeliveryVerificationConfig, VerificationFloor, VerificationTier } from '../tracker/verificationLedger.ts';

export type { ResolvedGovernanceConfig } from './resolvedTypes.ts';
export type { DeliveryConfig, DeliveryVerificationConfig, VerificationFloor, VerificationTier };

/** Named built-in governance preset identifiers composable via `presets`. */
export type GovernancePresetName =
  | 'rfc-001'
  | 'zero-framework'
  | 'spa-app'
  | 'backend-service'
  | 'docs-only';

/** Readability thresholds enforced by the RFC-001 §7.5 semantic readability pass. */
export interface ReadabilityConfig {
  readonly maxBlockStatements?: number;
  readonly minStatementsForSpanCheck?: number;
  readonly maxBlockLines?: number;
  readonly requireExportedJsDoc?: boolean;
}

/** Architectural boundary folder names checked by the RFC-001 AST linter. */
export interface LintBoundaryDirsConfig {
  readonly platform?: readonly string[];
  readonly selectors?: readonly string[];
  readonly controllers?: readonly string[];
}

/** Parameterized AST lint configuration replacing repo-specific hardcoded constants. */
export interface LintConfig {
  readonly skipDirs?: readonly string[];
  readonly allowedCastFiles?: readonly string[];
  readonly forbiddenImports?: readonly string[];
  readonly boundaryDirs?: LintBoundaryDirsConfig;
  readonly readability?: ReadabilityConfig;
}

/** Parameterized coverage floor and glob policy for Node's native coverage runner. */
export interface CoverageConfig {
  readonly minLines?: number;
  readonly minBranches?: number;
  readonly minFuncs?: number;
  readonly includes?: readonly string[];
  readonly excludes?: readonly string[];
  readonly tests?: readonly string[];
}

/** Parameterized executable RFC source and scoring configuration. */
export interface RfcScoreConfig {
  readonly rfcRepo?: string;
  readonly rfcRef?: string;
  readonly rawBaseUrl?: string;
  readonly manifestPath?: string;
  readonly baseRef?: string;
  readonly failUnder?: number;
  readonly warnUnder?: number;
  readonly failOnMust?: boolean;
  readonly floatingRefs?: readonly string[];
  readonly fetchTimeoutMs?: number;
  readonly aiEndpoint?: string;
  readonly aiModel?: string;
}

/** Conventional PR title validation parameters for squash-and-merge repositories. */
export interface ConventionalTitleConfig {
  readonly enabled?: boolean;
  readonly types?: readonly string[];
  readonly requireScope?: boolean;
}

/** Non-blocking or hard-ceiling PR diff size budget settings. */
export interface DiffSizeBudgetConfig {
  readonly warnLines?: number;
  readonly maxLines?: number;
  readonly exemptLabels?: readonly string[];
  readonly excludeGlobs?: readonly string[];
}

/** Named UI surface or deployed endpoint tracked for per-surface Before & After visual evidence (`RFC-005 §2.6`, `PM-003`). */
export interface VisualEvidenceSurfaceConfig {
  readonly id: string;
  readonly label?: string;
  readonly endpoint?: string;
  readonly globs: readonly string[];
}

/** Diff-scoped RFC-005 §2.6 Before & After Visual Evidence policy for UI pull requests. */
export interface VisualEvidencePolicyConfig {
  readonly enabled?: boolean;
  readonly uiGlobs?: readonly string[];
  readonly excludeGlobs?: readonly string[];
  readonly exemptLabels?: readonly string[];
  readonly surfaces?: readonly VisualEvidenceSurfaceConfig[];
  readonly sharedUiGlobs?: readonly string[];
}

/** Diff-scoped context domain identifiers for the Operational Readiness Checklist. */
export type OperationalChecklistDomain =
  | 'ui-surface'
  | 'edge-or-routing'
  | 'smart-tv-or-player'
  | 'cloud-iam-or-backend'
  | 'published-package-or-config';

/** Universal floor plus context-driven Operational Readiness Checklist policy. */
export interface OperationalChecklistPolicyConfig {
  readonly enabled?: boolean;
  readonly mode?: 'warn' | 'error';
}

/** Pre-publish hygiene rules guarding against secrets, local paths, and OS junk files. */
export interface PublishSafetyConfig {
  readonly enabled?: boolean;
  readonly forbiddenFiles?: readonly string[];
  readonly forbiddenContentPatterns?: readonly string[];
}

/** Ticket linkage and zero-friction escape-hatch policy enforced on PRs. */
export interface TicketLinkPolicyConfig {
  readonly required?: boolean;
  readonly closingKeywords?: readonly string[];
  readonly exemptLabels?: readonly string[];
  readonly exemptActors?: readonly string[];
  readonly exemptBranches?: readonly string[];
  readonly allowCrossRepo?: boolean;
}

/** Unified changeset template, body, title, ticket-link, size, visual evidence, checklist, and safety policy. */
export interface ChangesetPolicyConfig {
  readonly templatePaths?: readonly string[];
  readonly requiredTemplateSections?: readonly string[];
  readonly requiredPrBodySections?: readonly string[];
  readonly previewCommentMarker?: string;
  readonly previewRetentionDays?: number;
  readonly conventionalTitle?: boolean | ConventionalTitleConfig;
  readonly diffSizeBudget?: DiffSizeBudgetConfig;
  readonly visualEvidence?: VisualEvidencePolicyConfig;
  readonly operationalChecklist?: OperationalChecklistPolicyConfig;
  readonly publishSafety?: PublishSafetyConfig;
  readonly ticketPolicy?: TicketLinkPolicyConfig;
}

/** @deprecated Use `ChangesetPolicyConfig` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
export type PrPolicyConfig = ChangesetPolicyConfig;

/** Optional GitHub Projects v2 field coordinates for automated status transitions. */
export interface ProjectBoardSyncConfig {
  readonly projectId?: string;
  readonly statusFieldId?: string;
  readonly inProgressOptionId?: string;
  readonly inReviewOptionId?: string;
  readonly doneOptionId?: string;
}

/** Drift audit thresholds for detecting stale tickets and unlinked merged PRs. */
export interface DriftAuditPolicyConfig {
  readonly lookbackDays?: number;
  readonly maxOpenHoursAfterMerge?: number;
  readonly ignoreRepos?: readonly string[];
  readonly ignoreLabels?: readonly string[];
}

/** Parent Epic rollup and drift audit configuration for issue trackers. */
export interface TicketSyncConfig {
  readonly apiBaseUrl?: string;
  readonly graphqlUrl?: string;
  readonly timeoutMs?: number;
  readonly autoCloseParent?: boolean;
  readonly idempotentProgressComment?: boolean;
  readonly progressCommentMarker?: string;
  readonly projectBoard?: ProjectBoardSyncConfig;
  readonly driftAudit?: DriftAuditPolicyConfig;
}

/** Vendor adapter kinds that `context sync` can generate from the single `.ai/` source. */
export type AiContextTargetKind =
  | 'agents-md'
  | 'gemini-md'
  | 'claude-md'
  | 'copilot-instructions'
  | 'cursor-rules'
  | 'portable-profile'
  | 'custom';

/** One generated adapter output; absolute paths are allowed for outside-the-repo profiles. */
export interface AiContextTarget {
  readonly kind: AiContextTargetKind;
  readonly path: string;
}

/** RFC pin source for generated adapters (reuses rfcScore repo and ref resolution). */
export interface AiContextRfcConfig {
  readonly manifestPath?: string;
  readonly ref?: string;
}

/** Handoff ledger settings (volatile layer L4, never part of the always-loaded core). */
export interface AiContextHandoffConfig {
  readonly path?: string;
  readonly repos?: readonly string[];
  readonly staleEnvDays?: number;
}

/** Portable AI context pack configuration (RFC-006): one source, generated vendor adapters. */
export interface AiContextConfig {
  readonly sourceDir?: string;
  readonly coreFile?: string;
  readonly modulesDir?: string;
  readonly environmentFile?: string;
  readonly targets?: readonly AiContextTarget[];
  readonly budgets?: { readonly alwaysLoadedBytes?: number };
  readonly rfc?: AiContextRfcConfig;
  readonly handoff?: AiContextHandoffConfig;
}

/** User-authored governance configuration loaded from `.ts`, `.json`, or `package.json`. */
export interface GovernanceConfig {
  readonly extends?: string;
  readonly presets?: readonly GovernancePresetName[];
  readonly target?: TargetSpec;
  readonly typingStrictness?: TypingStrictnessInput;
  readonly lint?: LintConfig;
  readonly coverage?: CoverageConfig;
  readonly rfcScore?: RfcScoreConfig;
  readonly changesetPolicy?: ChangesetPolicyConfig;
  /** @deprecated Use `changesetPolicy` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
  readonly prPolicy?: PrPolicyConfig;
  readonly ticketSync?: TicketSyncConfig;
  readonly delivery?: DeliveryConfig;
  readonly aiContext?: AiContextConfig;
}
