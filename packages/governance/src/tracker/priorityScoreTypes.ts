import type { GitHubTokenProvider } from './githubAppAuth.ts';
import type { ResolvedPriorityScorePolicy } from './priorityScorePolicy.ts';
import type { TrackerFetchLike } from './types.ts';

/** Drift kinds reported by computed Priority Score reconciliation. */
export type PriorityScoreDriftKind =
  | 'field-create'
  | 'field-rename'
  | 'field-type'
  | 'score-value'
  | 'invalid-source'
  | 'source-conflict'
  | 'project-access'
  | 'mutation-failed';

/** One schema or score-value drift row reported by Priority Score reconciliation. */
export interface PriorityScoreDrift {
  readonly kind: PriorityScoreDriftKind;
  readonly projectId: string;
  readonly repo?: string;
  readonly issueNumber?: number;
  readonly title?: string;
  readonly expected: string;
  readonly actual: string;
}

/** Missing-metadata sample showing which canonical inputs were absent (never fabricated). */
export interface PriorityScoreMissingSample {
  readonly repo: string;
  readonly issueNumber: number;
  readonly title?: string;
  readonly missing: readonly string[];
}

/** Advisory row showing where Rank differs from the default Priority Score order. */
export interface PriorityScoreRankAdvisory {
  readonly repo: string;
  readonly issueNumber: number;
  readonly currentRank?: number;
  readonly recommendedRank: number;
  readonly score: number;
}

/** Options for scanning configured ProjectV2 boards and reconciling computed Priority Scores. */
export interface ReconcilePriorityScoreOptions {
  readonly projectIds: readonly string[];
  readonly policy?: ResolvedPriorityScorePolicy;
  readonly ownerLogins?: readonly string[];
  readonly dryRun?: boolean;
  readonly token?: string;
  readonly fallbackToken?: string;
  readonly getToken?: GitHubTokenProvider;
  readonly apiBaseUrl?: string;
  readonly graphqlUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
}

/** Summary returned by `reconcilePriorityScore`. */
export interface ReconcilePriorityScoreReport {
  readonly ok: boolean;
  readonly dryRun: boolean;
  readonly boardsScanned: number;
  readonly itemsScanned: number;
  readonly issuesScanned: number;
  readonly fieldsCreated: number;
  readonly fieldsRenamed: number;
  readonly valuesUpdated: number;
  readonly valuesCleared: number;
  readonly changesDetected: number;
  readonly changesApplied: number;
  readonly itemsMissingMetadata: number;
  readonly missingMetadataSamples: readonly PriorityScoreMissingSample[];
  readonly rankAdvisories: readonly PriorityScoreRankAdvisory[];
  readonly drift: readonly PriorityScoreDrift[];
}

/** GraphQL ProjectV2 field node with id, name, and data type. */
export interface ProjectFieldNode {
  readonly id?: string;
  readonly name?: string;
  readonly dataType?: string;
}
/** GraphQL ProjectV2 item node with content and number field values. */
export interface ProjectItemNode {
  readonly id?: string;
  readonly content?: {
    readonly number?: number;
    readonly state?: string;
    readonly title?: string;
    readonly repository?: { readonly nameWithOwner?: string };
  } | null;
  readonly fieldValues?: {
    readonly nodes?: ReadonlyArray<{
      readonly number?: number | null;
      readonly field?: { readonly name?: string } | null;
    } | null>;
  };
}
/** GraphQL ProjectV2 board node with paginated fields and items. */
export interface ProjectBoardNode {
  readonly fields?: { readonly nodes?: readonly ProjectFieldNode[] };
  readonly items?: {
    readonly pageInfo?: { readonly hasNextPage?: boolean; readonly endCursor?: string | null };
    readonly nodes?: readonly ProjectItemNode[];
  };
}
/** GraphQL response envelope for Priority Score queries and mutations. */
export interface PriorityGraphQlPayload {
  readonly data?: {
    readonly node?: ProjectBoardNode | null;
    readonly updateProjectV2Field?: { readonly projectV2Field?: ProjectFieldNode | null } | null;
    readonly createProjectV2Field?: { readonly projectV2Field?: ProjectFieldNode | null } | null;
    readonly updateProjectV2ItemFieldValue?: { readonly projectV2Item?: { readonly id?: string } | null } | null;
    readonly clearProjectV2ItemFieldValue?: { readonly projectV2Item?: { readonly id?: string } | null } | null;
  };
  readonly errors?: ReadonlyArray<{ readonly message?: string; readonly type?: string }>;
}

/** One normalized board item with canonical issue metadata and numeric fields. */
export interface BoardItem {
  readonly projectId: string;
  readonly itemId: string;
  readonly repo: string;
  readonly issueNumber: number;
  readonly state: string;
  readonly title: string;
  readonly numbers: ReadonlyMap<string, number>;
}
/** Scanned ProjectV2 board snapshot used for Priority Score reconciliation. */
export interface BoardSnapshot {
  readonly projectId: string;
  readonly token?: string;
  readonly fields: readonly ProjectFieldNode[];
  readonly items: readonly BoardItem[];
}
/** Canonical ROI and effort-days record collected across scanned boards. */
export interface MetricRecord {
  roi?: number;
  effort?: number;
  conflict: boolean;
}

