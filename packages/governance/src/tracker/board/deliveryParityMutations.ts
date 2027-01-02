import { HTTP_METHOD } from '@build-once-spa/contracts/http';
import { DELIVERY_LABEL_SPECS } from '../delivery/deliveryConstants.ts';
import type { DeliveryState } from '../delivery/deliveryFsm.ts';
import type { DeliveryParityDrift, IssueRecord } from '../types/deliveryParity.ts';
import type { TrackerFetchLike } from '../types/tracker.ts';
import { rest } from './deliveryParityGraphql.ts';
import type { ParityCounters } from './deliveryParityApply.ts';

/** Reconciles stale and missing `delivery:*` labels on one issue. */
export const reconcileIssueLabels = async (
  issue: IssueRecord,
  repoBase: string,
  labelsToRemove: readonly string[],
  labelToAdd: DeliveryState | undefined,
  fetchImpl: TrackerFetchLike,
  timeoutMs: number,
  dryRun: boolean,
  token: string | undefined,
  drift: DeliveryParityDrift[],
  counters: ParityCounters,
): Promise<void> => {
  for (const stale of labelsToRemove) {
    if (stale === labelToAdd || !issue.labels.includes(stale)) continue;
    counters.changesDetected += 1;
    if (dryRun) {
      drift.push({
        kind: 'label-remove',
        repo: issue.repo,
        issueNumber: issue.issueNumber,
        title: issue.title,
        expected: labelToAdd ?? 'remove stale label',
        actual: stale,
      });
    } else {
      const removed = await rest(fetchImpl, `${repoBase}/issues/${issue.issueNumber}/labels/${encodeURIComponent(stale)}`, HTTP_METHOD.DELETE, token, timeoutMs);
      if (removed >= 200 && removed < 300) counters.labelsRemoved += 1;
      else drift.push({
        kind: 'label-remove',
        repo: issue.repo,
        issueNumber: issue.issueNumber,
        title: issue.title,
        expected: labelToAdd ?? 'remove stale label',
        actual: `mutation failed (HTTP ${removed})`,
      });
    }
  }

  if (labelToAdd && !issue.labels.includes(labelToAdd)) {
    counters.changesDetected += 1;
    if (dryRun) {
      drift.push({
        kind: 'label',
        repo: issue.repo,
        issueNumber: issue.issueNumber,
        title: issue.title,
        expected: labelToAdd,
        actual: 'missing',
      });
    } else {
      const ensure = await rest(fetchImpl, `${repoBase}/labels`, HTTP_METHOD.POST, token, timeoutMs, DELIVERY_LABEL_SPECS[labelToAdd]);
      const added = ensure === 201 || ensure === 422
        ? await rest(fetchImpl, `${repoBase}/issues/${issue.issueNumber}/labels`, HTTP_METHOD.POST, token, timeoutMs, { labels: [labelToAdd] })
        : ensure;
      if (added >= 200 && added < 300) counters.labelsAdded += 1;
      else drift.push({
        kind: 'label',
        repo: issue.repo,
        issueNumber: issue.issueNumber,
        title: issue.title,
        expected: labelToAdd,
        actual: `mutation failed (HTTP ${added})`,
      });
    }
  }
};

/** Reconciles open/closed issue state and posts an explanatory comment when reopening prematurely closed issues. */
export const reconcileIssueState = async (
  issue: IssueRecord,
  repoBase: string,
  targetIssueState: 'open' | 'closed',
  closedByMergedPr: boolean,
  deliveryLabels: readonly string[],
  fetchImpl: TrackerFetchLike,
  timeoutMs: number,
  dryRun: boolean,
  token: string | undefined,
  drift: DeliveryParityDrift[],
  counters: ParityCounters,
): Promise<void> => {
  counters.changesDetected += 1;
  if (dryRun) {
    drift.push({
      kind: 'issue-state',
      repo: issue.repo,
      issueNumber: issue.issueNumber,
      title: issue.title,
      expected: targetIssueState,
      actual: issue.state.toLowerCase(),
    });
    return;
  }

  const status = await rest(fetchImpl, `${repoBase}/issues/${issue.issueNumber}`, HTTP_METHOD.PATCH, token, timeoutMs, { state: targetIssueState });
  if (status >= 200 && status < 300) {
    if (targetIssueState === 'closed') counters.issuesClosed += 1;
    else counters.issuesReopened += 1;
  } else {
    drift.push({
      kind: 'issue-state',
      repo: issue.repo,
      issueNumber: issue.issueNumber,
      title: issue.title,
      expected: targetIssueState,
      actual: `mutation failed (HTTP ${status})`,
    });
  }

  const reopenedClosedIssue = targetIssueState === 'open' && issue.state.toLowerCase() === 'closed' && !closedByMergedPr;
  if (reopenedClosedIssue && status >= 200 && status < 300) {
    const reasonLabel = deliveryLabels[0] ?? 'delivery:*';
    const comment = [
      '### Reopened by delivery parity reconciliation',
      '',
      `This issue was closed while still labeled \`${reasonLabel}\` and has no merged closing pull request reference in any repository.`,
      'Active delivery state requires the issue to remain open; transition it through the delivery FSM before closing.',
    ].join('\n');
    const commented = await rest(fetchImpl, `${repoBase}/issues/${issue.issueNumber}/comments`, HTTP_METHOD.POST, token, timeoutMs, { body: comment });

    if (commented < 200 || commented >= 300) {
      drift.push({
        kind: 'issue-state',
        repo: issue.repo,
        issueNumber: issue.issueNumber,
        title: issue.title,
        expected: 'reopen-with-comment',
        actual: `comment failed (HTTP ${commented})`,
      });
    }
  }
};
