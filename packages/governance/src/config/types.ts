import type { TargetSpec, TypingStrictnessInput } from '../polyglot/types.ts';
import type { DeliveryState } from '../tracker/deliveryTypes.ts';
import type { BoardParityMode } from '../tracker/boardSyncPolicy.ts';
import type { PriorityScoreMode } from '../tracker/priorityScorePolicy.ts';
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

import type { ChangesetPolicyConfig, PrPolicyConfig } from './changesetPolicyTypes.ts';
export type {
  ChangesetPolicyConfig,
  ConventionalTitleConfig,
  DiffSizeBudgetConfig,
  OperationalChecklistDomain,
  OperationalChecklistPolicyConfig,
  PreviewTestingPolicyConfig,
  PrPolicyConfig,
  PublishSafetyConfig,
  TicketLinkPolicyConfig,
  VisualEvidencePolicyConfig,
  VisualEvidenceSurfaceConfig,
} from './changesetPolicyTypes.ts';

/** Optional GitHub Projects v2 field coordinates and parity policy for automated status projection. */
export interface ProjectBoardSyncConfig {
  readonly projectId?: string;
  readonly projectIds?: readonly string[];
  readonly ownerLogins?: readonly string[];
  readonly statusMapping?: Readonly<Partial<Record<DeliveryState, string>>>;
  readonly backlogStatus?: string;
  readonly normalizeLegacyClosedIssues?: boolean;
  readonly enforceIssueState?: boolean;
  readonly parityMode?: BoardParityMode;
  readonly statusFieldId?: string;
  readonly inProgressOptionId?: string;
  readonly inReviewOptionId?: string;
  readonly doneOptionId?: string;
}

/** Optional GitHub About metadata hygiene checks for `audit-repo-hygiene`. */
export interface RepoHygieneConfig {
  readonly expectedHomepage?: string;
  readonly expectedHomepages?: Readonly<Record<string, string>>;
  readonly forbiddenDescriptionTerms?: readonly string[];
}

/** Drift audit thresholds for detecting stale tickets, unlinked merged PRs, and blanket exemptions. */
export interface DriftAuditPolicyConfig {
  readonly lookbackDays?: number;
  readonly maxOpenHoursAfterMerge?: number;
  readonly ignoreRepos?: readonly string[];
  readonly ignoreLabels?: readonly string[];
  readonly repeatExemptionThreshold?: number;
}

/** Optional computed Priority Score field policy (Projects v2 has no native formula field). */
export interface PriorityScoreConfig {
  readonly mode?: PriorityScoreMode;
  readonly fieldName?: string;
  readonly roiFieldName?: string;
  readonly effortFieldName?: string;
  readonly legacyFieldNames?: readonly string[];
  readonly decimals?: number;
  readonly reportRankAdvisory?: boolean;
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
  readonly priorityScore?: PriorityScoreConfig;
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

/** Optional rule-symbol registry + L0 digest settings for agent rules. */
export interface AiContextRuleDigestConfig {
  readonly enabled?: boolean;
  readonly verbatimIds?: readonly string[];
}

/** Optional rule registry configuration; omit to keep legacy prose-only context behavior. */
export interface AiContextRulesConfig {
  readonly registryPath?: string;
  readonly scope?: 'global' | 'workspace';
  readonly digest?: AiContextRuleDigestConfig;
}

/** Source mapping for one portable context bundle section (`context bundle`). */
export interface ContextBundleSectionConfig {
  readonly kind: 'file' | 'directory' | 'skills';
  readonly path: string;
  readonly heading?: string;
  readonly headingTemplate?: string;
  readonly recursive?: boolean;
  readonly extensions?: readonly string[];
  readonly stripFrontMatter?: boolean;
}

/** Optional portable context bundle generation settings. */
export interface AiContextBundleConfig {
  readonly output?: string;
  readonly header?: string;
  readonly title?: string;
  readonly sections: readonly ContextBundleSectionConfig[];
}

/** One ignored file pair for the duplicate-content gate. */
export interface ContextDuplicateIgnorePair {
  readonly a: string;
  readonly b: string;
}

/** Optional duplicate-content gate settings. */
export interface AiContextDuplicatesConfig {
  readonly roots: readonly string[];
  readonly extensions?: readonly string[];
  readonly minWords?: number;
  readonly jaccardThreshold?: number;
  readonly ignorePairs?: readonly ContextDuplicateIgnorePair[];
  readonly followSymlinks?: boolean;
}

/** Portable AI context pack configuration (RFC-006): one source, generated vendor adapters. */
export interface AiContextConfig {
  /** Ordered base context pack directories (relative to repo root or absolute) layered beneath local sources. */
  readonly extends?: readonly string[];
  readonly sourceDir?: string;
  readonly coreFile?: string;
  readonly modulesDir?: string;
  readonly environmentFile?: string;
  readonly targets?: readonly AiContextTarget[];
  readonly budgets?: { readonly alwaysLoadedBytes?: number };
  readonly rfc?: AiContextRfcConfig;
  readonly handoff?: AiContextHandoffConfig;
  readonly rules?: AiContextRulesConfig;
  readonly bundle?: AiContextBundleConfig;
  readonly duplicates?: AiContextDuplicatesConfig;
}

/** How verbose the visible work-log baseline template should be. */
export type WorkLogVerbosity = 'concise' | 'detailed';

/** Thin configurable overrides for the visible work-log baseline. */
export interface WorkLogConfig {
  readonly verbosity?: WorkLogVerbosity;
  readonly delimiter?: string;
  readonly requireScriptLinks?: boolean;
}

/** Disjoint work-log setting: false=disabled, true=default baseline, object=enabled overrides. */
export type WorkLogSetting = false | true | WorkLogConfig;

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
  readonly repoHygiene?: RepoHygieneConfig;
  readonly delivery?: DeliveryConfig;
  readonly aiContext?: AiContextConfig;
  readonly workLog?: WorkLogSetting;
}
