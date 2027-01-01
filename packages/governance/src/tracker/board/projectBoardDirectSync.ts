import type { ResolvedBoardSyncPolicy } from '../types/policy.ts';
import { HTTP_DEFAULTS } from '../httpDefaults.ts';
import type { TrackerFetchLike } from '../types/tracker.ts';
import { resolveBoardSyncPolicy } from './boardSyncPolicy.ts';
import {
  buildProjectOptionMap,
  deriveDirectTargetColumn,
  DIRECT_BOARD_QUERY,
  hasDirectProjectErrors,
  resolveDirectGraphqlUrl,
  runDirectGraphQl,
  UPDATE_FIELD_MUTATION,
  type DirectProjectNode,
  type SingleIssueBoardFilter,
} from './projectBoardDirectGraphql.ts';

export type { SingleIssueBoardFilter };

/** Options accepted by `reconcileProjectV2BoardsById`. */
export interface ReconcileProjectV2BoardsOptions {
  readonly projectIds: readonly string[];
  readonly token?: string;
  readonly fallbackToken?: string;
  readonly tokenCandidates?: readonly string[];
  readonly policy?: ResolvedBoardSyncPolicy;
  readonly apiBaseUrl?: string;
  readonly graphqlUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
  readonly dryRun?: boolean;
  readonly onlyIssueFilter?: SingleIssueBoardFilter;
}

/** Aggregated result returned by `reconcileProjectV2BoardsById`. */
export interface ReconcileProjectV2BoardsResult {
  readonly boardsScanned: number;
  readonly itemsScanned: number;
  readonly itemsUpdated: number;
  readonly skippedProjects?: readonly string[];
  readonly skippedReason?: string;
}

/** Reconciles GitHub Projects v2 cards directly by ProjectV2 node ID (handles cross-owner personal/org boards). */
export const reconcileProjectV2BoardsById = async (
  options: ReconcileProjectV2BoardsOptions,
): Promise<ReconcileProjectV2BoardsResult> => {
  const fetchImpl: TrackerFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));
  const url = resolveDirectGraphqlUrl(options);
  const timeoutMs = options.timeoutMs ?? HTTP_DEFAULTS.timeoutMs;
  const policy = options.policy ?? resolveBoardSyncPolicy();
  const tokens = [
    ...new Set([options.token, options.fallbackToken, ...(options.tokenCandidates ?? [])].filter((t): t is string => Boolean(t))),
  ];

  let boardsScanned = 0;
  let itemsScanned = 0;
  let itemsUpdated = 0;
  const skippedProjects: string[] = [];

  for (const rawId of options.projectIds) {
    const projectId = rawId.trim();
    if (!projectId) continue;

    let project: DirectProjectNode | null | undefined;
    let fieldId: string | undefined;
    let optionByName = new Map<string, string>();
    let winningToken: string | undefined;

    for (const token of tokens.length > 0 ? tokens : [undefined]) {
      const res = await runDirectGraphQl(fetchImpl, url, token, timeoutMs, DIRECT_BOARD_QUERY, { projectId, cursor: null });
      const candidate = res.payload.data?.node;

      if (res.status === 401 || res.status === 403 || hasDirectProjectErrors(res.payload) || !candidate?.field?.id) continue;
      const optionsByName = buildProjectOptionMap(candidate.field);
      if (optionsByName.size === 0) continue;

      project = candidate;
      fieldId = candidate.field.id;
      optionByName = optionsByName;
      winningToken = token;
      break;
    }

    if (!project || !fieldId) {
      skippedProjects.push(projectId);
      continue;
    }

    boardsScanned += 1;
    let current: DirectProjectNode | null | undefined = project;

    for (let page = 0; page < 10 && current; page += 1) {
      let aborted = false;

      for (const item of current.items?.nodes ?? []) {
        const content = item?.content;
        const repoSlug = content?.repository?.nameWithOwner;
        if (!item?.id || !content?.number || !repoSlug) continue;

        itemsScanned += 1;
        const issueSlug = `${repoSlug}#${content.number}`.toLowerCase();
        if (options.onlyIssueFilter && issueSlug !== options.onlyIssueFilter.slug.toLowerCase()) continue;

        const labels = (content.labels?.nodes ?? []).map((l) => l.name ?? '').filter(Boolean);
        const targetCol = deriveDirectTargetColumn(content.state, labels, policy, options.onlyIssueFilter);
        if (!targetCol) continue;

        const optionId = optionByName.get(targetCol);
        if (!optionId || item.statusValue?.optionId === optionId) continue;

        if (!options.dryRun) {
          const mut = await runDirectGraphQl(fetchImpl, url, winningToken, timeoutMs, UPDATE_FIELD_MUTATION, {
            projectId, itemId: item.id, fieldId, optionId,
          });
          if (mut.status === 401 || mut.status === 403 || hasDirectProjectErrors(mut.payload)) {
            skippedProjects.push(projectId);
            aborted = true;
            break;
          }
        }
        itemsUpdated += 1;
      }
      if (aborted) break;

      const pageInfo = current.items?.pageInfo;
      if (pageInfo?.hasNextPage && pageInfo.endCursor) {
        const next = await runDirectGraphQl(fetchImpl, url, winningToken, timeoutMs, DIRECT_BOARD_QUERY, {
          projectId, cursor: pageInfo.endCursor,
        });
        if (next.status === 401 || next.status === 403 || hasDirectProjectErrors(next.payload)) break;
        current = next.payload.data?.node;
      } else {
        break;
      }
    }
  }

  const uniqueSkipped = [...new Set(skippedProjects)];
  return {
    boardsScanned,
    itemsScanned,
    itemsUpdated,
    ...(uniqueSkipped.length > 0 ? { skippedProjects: uniqueSkipped } : {}),
    ...(uniqueSkipped.length > 0 && boardsScanned === 0
      ? { skippedReason: `ProjectV2 access denied for ${uniqueSkipped.join(', ')}.` }
      : {}),
  };
};
