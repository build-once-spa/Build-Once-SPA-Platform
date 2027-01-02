import type { IssueState } from '@build-once-spa/contracts/governance';
import type { GitHubTokenProvider, TrackerFetchLike } from '../types/tracker.ts';

/** GitHub GraphQL issue state filter accepted by board auto-upsert. */
export type IssueStateFilter = IssueState;

/** Shared GraphQL transport and retry settings for board discovery and upsert. */
export interface BoardGraphQlContext {
  readonly fetchImpl: TrackerFetchLike;
  readonly url: string;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly sleep: (ms: number) => Promise<void>;
}

/** Options accepted by `discoverRepositories`. */
export interface DiscoverRepositoriesOptions {
  readonly owners?: readonly string[];
  readonly repos?: readonly string[];
  readonly excludeRepos?: readonly string[];
  readonly includeArchived?: boolean;
  readonly token?: string;
  readonly fallbackToken?: string;
  readonly getToken?: GitHubTokenProvider;
  readonly apiBaseUrl?: string;
  readonly graphqlUrl?: string;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
  readonly sleep?: (ms: number) => Promise<void>;
}

/** Structured repository discovery output returned by `discoverRepositories`. */
export interface RepoDiscoveryReport {
  readonly ok: boolean;
  readonly repos: readonly string[];
  readonly excludedCount: number;
  readonly archivedSkippedCount: number;
  readonly errors: readonly string[];
}

/** Options accepted by `upsertIssuesToProjectBoards`. */
export interface BoardUpsertOptions {
  readonly projectIds: readonly string[];
  readonly owners?: readonly string[];
  readonly repos?: readonly string[];
  readonly excludeRepos?: readonly string[];
  readonly includeArchived?: boolean;
  readonly states?: readonly IssueStateFilter[];
  readonly since?: string;
  readonly initialStatus?: string | false;
  readonly dryRun?: boolean;
  readonly token?: string;
  readonly fallbackToken?: string;
  readonly getToken?: GitHubTokenProvider;
  readonly apiBaseUrl?: string;
  readonly graphqlUrl?: string;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
  readonly sleep?: (ms: number) => Promise<void>;
}

/** Per-issue upsert record emitted inside `BoardUpsertReport`. */
export interface BoardUpsertItemRecord {
  readonly projectId: string;
  readonly repo: string;
  readonly issueNumber: number;
  readonly contentId: string;
  readonly statusSet?: string;
  readonly dryRun: boolean;
}

/** Structured JSON metrics returned by `upsertIssuesToProjectBoards`. */
export interface BoardUpsertReport {
  readonly ok: boolean;
  readonly dryRun: boolean;
  readonly discoveredRepos: number;
  readonly scannedIssues: number;
  readonly alreadyOnBoard: number;
  readonly upserted: number;
  readonly skipped: number;
  readonly repos: readonly string[];
  readonly items: readonly BoardUpsertItemRecord[];
  readonly errors: readonly string[];
}
