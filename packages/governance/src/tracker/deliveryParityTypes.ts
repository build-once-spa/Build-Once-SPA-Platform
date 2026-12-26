import type { ResolvedBoardSyncPolicy } from './boardSyncPolicy.ts';
import type { GitHubTokenProvider } from './githubAppAuth.ts';
import type { TrackerFetchLike } from './types.ts';

/** Drift kinds reported by delivery label/state/board parity reconciliation. */
export type DeliveryParityDriftKind = 'label' | 'label-remove' | 'issue-state' | 'board-status' | 'multiple-labels' | 'project-access';

/** One unresolved label, issue-state, or board Status parity drift row. */
export interface DeliveryParityDrift {
  readonly kind: DeliveryParityDriftKind;
  readonly repo: string;
  readonly issueNumber: number;
  readonly title?: string;
  readonly projectId?: string;
  readonly expected: string;
  readonly actual: string;
}

/** Options for scanning configured ProjectV2 boards and reconciling delivery parity. */
export interface ReconcileDeliveryParityOptions {
  readonly projectIds: readonly string[];
  readonly policy?: ResolvedBoardSyncPolicy;
  readonly dryRun?: boolean;
  readonly token?: string;
  readonly fallbackToken?: string;
  readonly getToken?: GitHubTokenProvider;
  readonly apiBaseUrl?: string;
  readonly graphqlUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
}

/** Summary returned by `reconcileDeliveryParity`. */
export interface ReconcileDeliveryParityReport {
  readonly ok: boolean;
  readonly dryRun: boolean;
  readonly boardsScanned: number;
  readonly itemsScanned: number;
  readonly issuesScanned: number;
  readonly changesDetected: number;
  readonly changesApplied: number;
  readonly labelsAdded: number;
  readonly labelsRemoved: number;
  readonly issuesClosed: number;
  readonly issuesReopened: number;
  readonly boardItemsUpdated: number;
  readonly drift: readonly DeliveryParityDrift[];
}

/** Reference to one ProjectV2 card and its configurable Status options. */
export interface BoardItemRef {
  readonly projectId: string;
  readonly itemId: string;
  readonly fieldId: string;
  readonly token?: string;
  readonly currentOptionId?: string;
  readonly currentOptionName?: string;
  readonly options: Map<string, string>;
}
/** Aggregated issue snapshot across linked project board items. */
export interface IssueRecord {
  readonly repo: string;
  readonly issueNumber: number;
  readonly title: string;
  readonly state: string;
  readonly labels: readonly string[];
  /** True when the GitHub issue is closed by a merged pull request in any repository. */
  readonly referencedByMergedPr?: boolean;
  readonly items: BoardItemRef[];
}
/** Minimal ProjectV2 node shape queried for delivery parity reconciliation. */
export interface ProjectParityNode {
  readonly field?: { readonly id?: string; readonly options?: ReadonlyArray<{ readonly id?: string; readonly name?: string }> } | null;
  readonly items?: {
    readonly pageInfo?: { readonly hasNextPage?: boolean; readonly endCursor?: string | null };
    readonly nodes?: ReadonlyArray<{
      readonly id?: string;
      readonly statusValue?: { readonly optionId?: string; readonly name?: string } | null;
      readonly content?: {
        readonly number?: number;
        readonly state?: string;
        readonly title?: string;
        readonly repository?: { readonly nameWithOwner?: string };
        readonly labels?: { readonly nodes?: ReadonlyArray<{ readonly name?: string }> };
        readonly closedByPullRequestsReferences?: {
          readonly nodes?: ReadonlyArray<{ readonly merged?: boolean } | null>;
        } | null;
      } | null;
    } | null>;
  };
}
/** GraphQL response envelope used by delivery parity requests. */
export interface ParityGraphQlPayload {
  readonly data?: { readonly node?: ProjectParityNode | null };
  readonly errors?: ReadonlyArray<{ readonly message?: string; readonly type?: string }>;
}
