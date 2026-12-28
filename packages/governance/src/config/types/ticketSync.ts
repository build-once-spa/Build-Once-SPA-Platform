import type { DeliveryState } from '#tracker/types/delivery.ts';
import type { BoardParityMode, PriorityScoreMode } from '#tracker/types/policy.ts';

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
