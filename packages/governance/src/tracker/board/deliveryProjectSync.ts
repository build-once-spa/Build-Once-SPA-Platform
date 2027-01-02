import type { DeliveryState } from '../types/delivery.ts';
import { DEFAULT_DELIVERY_STATUS_MAPPING } from './boardSyncPolicy.ts';
import {
  syncIssueCardsWithToken,
  type SyncIssueProjectV2StatusOptions,
  type SyncIssueProjectV2StatusResult,
} from './deliveryProjectGraphql.ts';
import { reconcileProjectV2BoardsById } from './projectBoardDirectSync.ts';

export type { SyncIssueProjectV2StatusOptions, SyncIssueProjectV2StatusResult };

/** Canonical mapping from deterministic `delivery:*` FSM states to GitHub Projects v2 Status column names. */
export const DELIVERY_STATE_TO_PROJECT_STATUS: Readonly<Record<DeliveryState, string>> = DEFAULT_DELIVERY_STATUS_MAPPING;

/** Moves an issue's linked GitHub Projects v2 cards to the target column (fail-safe with token fallbacks). */
export const syncIssueProjectV2Status = async (
  options: SyncIssueProjectV2StatusOptions,
): Promise<SyncIssueProjectV2StatusResult> => {
  const targetColumn = options.targetColumn ?? (options.nextState ? DELIVERY_STATE_TO_PROJECT_STATUS[options.nextState] : undefined);
  if (!targetColumn) return {
    syncedProjects: 0,
    updatedProjects: 0,
    skippedReason: 'No target column resolved.',
  };

  const candidates = [...new Set([options.token, options.fallbackToken, ...(options.tokenCandidates ?? [])].filter((t): t is string => Boolean(t)))];
  const syncedProjectIds = new Set<string>();
  let synced = 0;
  let updated = 0;
  let skippedReason: string | undefined;

  for (const token of candidates.length > 0 ? candidates : [undefined]) {
    const outcome = await syncIssueCardsWithToken(options, token, targetColumn, syncedProjectIds);
    synced += outcome.synced;
    updated += outcome.updated;
    if (!outcome.skippedReason) skippedReason = undefined;
    else skippedReason = outcome.skippedReason;
  }

  const missingExtra = (options.extraProjectIds ?? []).filter((id) => id && !syncedProjectIds.has(id));
  if (missingExtra.length > 0) {
    const direct = await reconcileProjectV2BoardsById({
      projectIds: missingExtra,
      ...(options.token === undefined ? {} : { token: options.token }),
      ...(options.fallbackToken === undefined ? {} : { fallbackToken: options.fallbackToken }),
      ...(options.tokenCandidates === undefined ? {} : { tokenCandidates: options.tokenCandidates }),
      ...(options.apiBaseUrl === undefined ? {} : { apiBaseUrl: options.apiBaseUrl }),
      ...(options.graphqlUrl === undefined ? {} : { graphqlUrl: options.graphqlUrl }),
      ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
      ...(options.fetchImpl === undefined ? {} : { fetchImpl: options.fetchImpl }),
      ...(options.dryRun === undefined ? {} : { dryRun: options.dryRun }),
      onlyIssueFilter: { slug: `${options.owner}/${options.repo}#${options.issueNumber}`, targetColumn },
    });
    updated += direct.itemsUpdated;
    if (direct.itemsUpdated > 0) skippedReason = undefined;
  }

  return skippedReason && synced === 0
    ? { syncedProjects: 0, updatedProjects: 0, skippedReason }
    : {
      syncedProjects: synced,
      updatedProjects: updated,
      ...(skippedReason ? { skippedReason } : {}),
    };
};
