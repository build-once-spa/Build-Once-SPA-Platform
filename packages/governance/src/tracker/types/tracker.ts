import type { TrackerIssueState } from '../audit/trackerIssueStateEnums.ts';

/** Minimal HTTP fetch signature injected into issue tracker adapters for wire testability. */
export type TrackerFetchLike = (
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

/** Function resolving a Bearer token for a target `owner/repo` slug. */
export type GitHubTokenProvider = (repoSlug: string) => Promise<string>;

/** Configuration for minting short-lived per-owner GitHub App installation tokens. */
export interface GitHubAppAuthOptions {
  readonly appId: string;
  readonly privateKeyPem: string;
  readonly apiBaseUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
  readonly nowMs?: () => number;
}

/**
 * Repository-qualified issue or pull-request identifier.
 * @deprecated Use `WorkItemRef` (sunset in `@build-once-spa/governance@0.2.0`).
 */
export interface IssueRef {
  readonly owner: string;
  readonly repo: string;
  readonly number: number;
}

/** Normalized pull-request record fetched from an issue tracker / git host. */
export interface PullRequestRecord {
  readonly ref: IssueRef;
  readonly title: string;
  readonly body: string;
  readonly author: string;
  readonly headBranch: string;
  readonly labels: readonly string[];
  readonly mergedAt: string | null;
  readonly linkedIssueRefs: readonly string[];
  readonly url: string;
}

/** Normalized child sub-issue node attached to a parent Epic. */
export interface SubIssueNode {
  readonly ref: IssueRef;
  readonly title: string;
  readonly state: TrackerIssueState;
  readonly url: string;
  readonly labels?: readonly string[];
}

/** Normalized parent Epic and sibling sub-issues returned for parent rollup evaluation. */
export interface IssueHierarchyRecord {
  readonly issue: SubIssueNode;
  readonly parent: (SubIssueNode & { readonly subIssues: readonly SubIssueNode[] }) | null;
}

/** Open issue summary evaluated during weekly ticket drift audits. */
export interface OpenIssueRecord {
  readonly ref: IssueRef;
  readonly title: string;
  readonly url: string;
  readonly labels: readonly string[];
  readonly mergedLinkedPrAt: string | null;
  readonly subIssueCount: number;
  readonly closedSubIssueCount: number;
}

/**
 * Vendor-neutral capability contract implemented by GitHub, GitLab, Jira, or Linear adapters.
 * @deprecated Use the 5-op `TaskTrackerAdapter` (sunset in `@build-once-spa/governance@0.2.0`).
 */
export interface IssueTrackerAdapter {
  getPullRequest(ref: IssueRef): Promise<PullRequestRecord>;
  getIssueHierarchy(ref: IssueRef): Promise<IssueHierarchyRecord>;
  updateIssueState(ref: IssueRef, state: 'open' | 'closed'): Promise<void>;
  upsertMarkedComment(ref: IssueRef, marker: string, body: string): Promise<void>;
  listRecentMergedPrs(owner: string, repo: string, sinceIso: string): Promise<readonly PullRequestRecord[]>;
  listOpenIssues(owner: string, repo: string): Promise<readonly OpenIssueRecord[]>;
}

/** Outcome of evaluating and syncing a parent Epic after a sub-issue state transition. */
export interface ParentSyncResult {
  readonly ok: boolean;
  readonly hasParent: boolean;
  readonly parentRef?: string;
  readonly closedCount: number;
  readonly totalCount: number;
  readonly closedParent: boolean;
  readonly updatedComment: boolean;
  readonly parentDeliveryState?: string;
  readonly boardColumn?: string;
  readonly syncedProjects?: number;
  readonly summary: string;
}

/** Individual synchronization drift anomaly detected across monitored repositories. */
export interface DriftAnomaly {
  readonly kind:
    | 'UNLINKED_MERGED_PR'
    | 'UNJUSTIFIED_TICKET_EXEMPTION'
    | 'REPEATED_TICKET_EXEMPTION'
    | 'OPEN_ISSUE_WITH_MERGED_PR'
    | 'OPEN_EPIC_ALL_SUBISSUES_CLOSED'
    | 'EPIC_STATUS_MISMATCH';
  readonly repo: string;
  readonly number: number;
  readonly title: string;
  readonly url: string;
  readonly detail: string;
}

/** Aggregated weekly or on-demand ticket drift audit report across one or more repositories. */
export interface DriftAuditReport {
  readonly ok: boolean;
  readonly reposAudited: readonly string[];
  readonly lookbackDays: number;
  readonly anomalies: readonly DriftAnomaly[];
}
