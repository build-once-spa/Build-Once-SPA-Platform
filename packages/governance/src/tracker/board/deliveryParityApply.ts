import type { DeliveryParityDrift, IssueRecord } from '../types/deliveryParity.ts';
import type { ResolvedBoardSyncPolicy } from '../types/policy.ts';
import type { TrackerFetchLike } from '../types/tracker.ts';
import { planDeliveryParity } from './boardSyncPolicy.ts';
import { graphQl, STATUS_MUTATION } from './deliveryParityGraphql.ts';
import { reconcileIssueLabels, reconcileIssueState } from './deliveryParityMutations.ts';

/** Mutable counters accumulated across parity reconciliation. */
export interface ParityCounters {
  changesDetected: number;
  labelsAdded: number;
  labelsRemoved: number;
  issuesClosed: number;
  issuesReopened: number;
  boardItemsUpdated: number;
}

/** Evaluates and optionally mutates one scanned issue and its linked board cards. */
export const reconcileSingleIssueParity = async (
  issue: IssueRecord,
  policy: ResolvedBoardSyncPolicy,
  fetchImpl: TrackerFetchLike,
  graphqlUrl: string,
  apiBase: string,
  timeoutMs: number,
  dryRun: boolean,
  token: string | undefined,
  drift: DeliveryParityDrift[],
  counters: ParityCounters,
): Promise<void> => {
  const closedByMergedPr = issue.referencedByMergedPr === true;
  const plan = planDeliveryParity({
    state: issue.state,
    labels: issue.labels,
    closedByMergedPr,
  }, policy);
  if (plan.ambiguous) {
    counters.changesDetected += 1;
    drift.push({
      kind: 'multiple-labels', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title,
      expected: 'exactly one delivery:* label', actual: plan.deliveryLabels.join(', '),
    });
    return;
  }

  const repoBase = `${apiBase}/repos/${issue.repo}`;
  await reconcileIssueLabels(issue, repoBase, plan.labelsToRemove, plan.labelToAdd, fetchImpl, timeoutMs, dryRun, token, drift, counters);

  if (plan.issueStateDrift && policy.enforceIssueState) {
    await reconcileIssueState(
      issue, repoBase, plan.targetIssueState, closedByMergedPr, plan.deliveryLabels,
      fetchImpl, timeoutMs, dryRun, token, drift, counters,
    );
  }

  for (const item of issue.items) {
    const expected = plan.targetColumn ?? policy.backlogStatus;
    const optionId = item.options.get(expected);

    if (!optionId) {
      counters.changesDetected += 1;
      drift.push({
        kind: 'board-status',
        repo: issue.repo,
        issueNumber: issue.issueNumber,
        title: issue.title,
        projectId: item.projectId,
        expected,
        actual: 'Status option not found',
      });
      continue;
    }
    if (item.currentOptionId === optionId) continue;

    counters.changesDetected += 1;
    const actualName = item.currentOptionName ?? item.currentOptionId ?? 'none';
    if (dryRun) {
      drift.push({
        kind: 'board-status',
        repo: issue.repo,
        issueNumber: issue.issueNumber,
        title: issue.title,
        projectId: item.projectId,
        expected,
        actual: actualName,
      });
    } else {
      const result = await graphQl(fetchImpl, graphqlUrl, item.token, timeoutMs, STATUS_MUTATION, {
        projectId: item.projectId, itemId: item.itemId, fieldId: item.fieldId, optionId,
      });
      if (result.status >= 200 && result.status < 300 && (result.payload.errors?.length ?? 0) === 0) counters.boardItemsUpdated += 1;
      else drift.push({
        kind: 'board-status',
        repo: issue.repo,
        issueNumber: issue.issueNumber,
        title: issue.title,
        projectId: item.projectId,
        expected,
        actual: `mutation failed (HTTP ${result.status})`,
      });
    }
  }
};
