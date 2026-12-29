import { DELIVERY_LABEL_SPECS } from '../delivery/deliveryConstants.ts';
import type { DeliveryParityDrift, IssueRecord } from '../types/deliveryParity.ts';
import type { ResolvedBoardSyncPolicy } from '../types/policy.ts';
import type { TrackerFetchLike } from '../types/tracker.ts';
import { planDeliveryParity } from './boardSyncPolicy.ts';
import { graphQl, rest, STATUS_MUTATION } from './deliveryParityGraphql.ts';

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
  const plan = planDeliveryParity({ state: issue.state, labels: issue.labels, closedByMergedPr }, policy);
  if (plan.ambiguous) {
    counters.changesDetected += 1;
    drift.push({
      kind: 'multiple-labels', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title,
      expected: 'exactly one delivery:* label', actual: plan.deliveryLabels.join(', '),
    });
    return;
  }

  const repoBase = `${apiBase}/repos/${issue.repo}`;

  for (const stale of plan.labelsToRemove) {
    if (stale === plan.labelToAdd || !issue.labels.includes(stale)) continue;
    counters.changesDetected += 1;
    if (dryRun) {
      drift.push({ kind: 'label-remove', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, expected: plan.labelToAdd ?? 'remove stale label', actual: stale });
    } else {
      const removed = await rest(fetchImpl, `${repoBase}/issues/${issue.issueNumber}/labels/${encodeURIComponent(stale)}`, 'DELETE', token, timeoutMs);
      if (removed >= 200 && removed < 300) counters.labelsRemoved += 1;
      else drift.push({ kind: 'label-remove', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, expected: plan.labelToAdd ?? 'remove stale label', actual: `mutation failed (HTTP ${removed})` });
    }
  }

  if (plan.labelToAdd && !issue.labels.includes(plan.labelToAdd)) {
    counters.changesDetected += 1;
    if (dryRun) {
      drift.push({ kind: 'label', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, expected: plan.labelToAdd, actual: 'missing' });
    } else {
      const ensure = await rest(fetchImpl, `${repoBase}/labels`, 'POST', token, timeoutMs, DELIVERY_LABEL_SPECS[plan.labelToAdd]);
      const added = ensure === 201 || ensure === 422
        ? await rest(fetchImpl, `${repoBase}/issues/${issue.issueNumber}/labels`, 'POST', token, timeoutMs, { labels: [plan.labelToAdd] })
        : ensure;
      if (added >= 200 && added < 300) counters.labelsAdded += 1;
      else drift.push({ kind: 'label', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, expected: plan.labelToAdd, actual: `mutation failed (HTTP ${added})` });
    }
  }

  if (plan.issueStateDrift && policy.enforceIssueState) {
    counters.changesDetected += 1;
    if (dryRun) {
      drift.push({ kind: 'issue-state', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, expected: plan.targetIssueState, actual: issue.state.toLowerCase() });
    } else {
      const status = await rest(fetchImpl, `${repoBase}/issues/${issue.issueNumber}`, 'PATCH', token, timeoutMs, { state: plan.targetIssueState });
      if (status >= 200 && status < 300) {
        if (plan.targetIssueState === 'closed') counters.issuesClosed += 1;
        else counters.issuesReopened += 1;
      } else {
        drift.push({ kind: 'issue-state', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, expected: plan.targetIssueState, actual: `mutation failed (HTTP ${status})` });
      }

      const reopenedClosedIssue = plan.targetIssueState === 'open' && issue.state.toLowerCase() === 'closed' && !closedByMergedPr;
      if (reopenedClosedIssue && status >= 200 && status < 300) {
        const reasonLabel = plan.deliveryLabels[0] ?? 'delivery:*';
        const comment = [
          '### Reopened by delivery parity reconciliation',
          '',
          `This issue was closed while still labeled \`${reasonLabel}\` and has no merged closing pull request reference in any repository.`,
          'Active delivery state requires the issue to remain open; transition it through the delivery FSM before closing.',
        ].join('\n');
        const commented = await rest(fetchImpl, `${repoBase}/issues/${issue.issueNumber}/comments`, 'POST', token, timeoutMs, { body: comment });
        if (commented < 200 || commented >= 300) {
          drift.push({ kind: 'issue-state', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, expected: 'reopen-with-comment', actual: `comment failed (HTTP ${commented})` });
        }
      }
    }
  }

  for (const item of issue.items) {
    const expected = plan.targetColumn ?? policy.backlogStatus;
    const optionId = item.options.get(expected);
    if (!optionId) {
      counters.changesDetected += 1;
      drift.push({ kind: 'board-status', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, projectId: item.projectId, expected, actual: 'Status option not found' });
      continue;
    }
    if (item.currentOptionId === optionId) continue;

    counters.changesDetected += 1;
    const actualName = item.currentOptionName ?? item.currentOptionId ?? 'none';
    if (dryRun) {
      drift.push({ kind: 'board-status', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, projectId: item.projectId, expected, actual: actualName });
    } else {
      const result = await graphQl(fetchImpl, graphqlUrl, item.token, timeoutMs, STATUS_MUTATION, {
        projectId: item.projectId, itemId: item.itemId, fieldId: item.fieldId, optionId,
      });
      if (result.status >= 200 && result.status < 300 && (result.payload.errors?.length ?? 0) === 0) counters.boardItemsUpdated += 1;
      else drift.push({ kind: 'board-status', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, projectId: item.projectId, expected, actual: `mutation failed (HTTP ${result.status})` });
    }
  }
};
