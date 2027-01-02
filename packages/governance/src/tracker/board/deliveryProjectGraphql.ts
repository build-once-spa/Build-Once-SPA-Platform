import { HTTP_DEFAULTS } from '../httpDefaults.ts';
import type { DeliveryState } from '../types/delivery.ts';
import type { TrackerFetchLike } from '../types/tracker.ts';
import {
  PROJECT_ITEMS_QUERY,
  UPDATE_STATUS_MUTATION,
  deriveProjectGraphqlUrl,
  extractProjectErrorsAndNodes,
  postProjectGraphQl,
} from './deliveryProjectQueries.ts';

/** Options for synchronizing a GitHub issue's linked Projects v2 Status columns to a `DeliveryState` or column name. */
export interface SyncIssueProjectV2StatusOptions {
  readonly owner: string;
  readonly repo: string;
  readonly issueNumber: number;
  readonly nextState?: DeliveryState;
  readonly targetColumn?: string;
  readonly verificationOption?: string;
  readonly token?: string;
  readonly fallbackToken?: string;
  readonly tokenCandidates?: readonly string[];
  readonly extraProjectIds?: readonly string[];
  readonly dryRun?: boolean;
  readonly apiBaseUrl?: string;
  readonly graphqlUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
}

/** Fail-safe outcome returned by `syncIssueProjectV2Status`. */
export interface SyncIssueProjectV2StatusResult {
  readonly syncedProjects: number;
  readonly updatedProjects: number;
  readonly skippedReason?: string;
}

/** Attempts to sync an issue's ProjectV2 cards using a single candidate token. */
export const syncIssueCardsWithToken = async (
  options: SyncIssueProjectV2StatusOptions,
  token: string | undefined,
  targetColumn: string,
  syncedProjectIds: Set<string>,
): Promise<{ readonly synced: number; readonly updated: number; readonly skippedReason?: string }> => {
  const fetchImpl: TrackerFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));
  const graphqlUrl = options.graphqlUrl ?? deriveProjectGraphqlUrl(options.apiBaseUrl);
  const timeoutMs = options.timeoutMs ?? HTTP_DEFAULTS.timeoutMs;
  const dryRun = Boolean(options.dryRun);

  const queryRes = await postProjectGraphQl(fetchImpl, graphqlUrl, token, timeoutMs, PROJECT_ITEMS_QUERY, {
    owner: options.owner, repo: options.repo, number: options.issueNumber,
  });
  if (queryRes.status === 401 || queryRes.status === 403) {
    return {
      synced: 0,
      updated: 0,
      skippedReason: `GitHub Projects v2 skipped (HTTP ${queryRes.status} insufficient scope).`,
    };
  }

  const extracted = extractProjectErrorsAndNodes(queryRes.parsed);
  if (extracted.scopeError) return {
    synced: 0,
    updated: 0,
    skippedReason: `GitHub Projects v2 skipped (${extracted.scopeError}).`,
  };

  let synced = 0;
  let updated = 0;

  for (const node of extracted.nodes) {
    const { id: itemId, projectId, statusFieldId: fieldId } = node;
    const option = node.statusOptions?.find((opt) => opt.name === targetColumn);
    if (!itemId || !projectId || !fieldId || !option?.id || syncedProjectIds.has(projectId)) continue;

    let drifted = false;
    if (node.statusOptionId !== option.id) {
      drifted = true;
      if (!dryRun) {
        const mutRes = await postProjectGraphQl(fetchImpl, graphqlUrl, token, timeoutMs, UPDATE_STATUS_MUTATION, {
          projectId, itemId, fieldId, optionId: option.id,
        });

        if (mutRes.status === 401 || mutRes.status === 403) {
          return {
            synced,
            updated,
            skippedReason: `GitHub Projects v2 mutation skipped (HTTP ${mutRes.status}).`,
          };
        }
        const mutScope = extractProjectErrorsAndNodes(mutRes.parsed).scopeError;
        if (mutScope) return {
          synced,
          updated,
          skippedReason: `GitHub Projects v2 mutation skipped (${mutScope}).`,
        };
      }
    }

    if (options.verificationOption) {
      const vFieldId = node.verificationFieldId;
      const vOpt = node.verificationOptions?.find((o) => o.name === options.verificationOption);
      if (vFieldId && vOpt?.id && node.verificationOptionId !== vOpt.id) {
        drifted = true;
        if (!dryRun) {
          await postProjectGraphQl(fetchImpl, graphqlUrl, token, timeoutMs, UPDATE_STATUS_MUTATION, {
            projectId, itemId, fieldId: vFieldId, optionId: vOpt.id,
          });
        }
      }
    }

    syncedProjectIds.add(projectId);
    synced += 1;
    if (drifted) updated += 1;
  }

  return { synced, updated };
};
