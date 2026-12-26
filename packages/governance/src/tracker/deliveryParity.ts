import { planDeliveryParity, resolveBoardSyncPolicy } from './boardSyncPolicy.ts';
import { DELIVERY_LABEL_SPECS } from './deliveryTypes.ts';
import { graphQl, resolveGraphqlUrl, rest, STATUS_MUTATION } from './deliveryParityGraphql.ts';
import { resolveProjectBoardTokens, scanProjects } from './deliveryParityScan.ts';
import type {
  DeliveryParityDrift,
  ReconcileDeliveryParityOptions,
  ReconcileDeliveryParityReport,
} from './deliveryParityTypes.ts';
import type { TrackerFetchLike } from './types.ts';

export { resolveProjectBoardTokens } from './deliveryParityScan.ts';
export type {
  DeliveryParityDrift,
  DeliveryParityDriftKind,
  ReconcileDeliveryParityOptions,
  ReconcileDeliveryParityReport,
} from './deliveryParityTypes.ts';
export { formatDeliveryParityMarkdown } from './deliveryParityFormat.ts';

/** Reconciles delivery label ↔ issue state ↔ ProjectV2 Status parity across configured boards. */
export async function reconcileDeliveryParity(options: ReconcileDeliveryParityOptions): Promise<ReconcileDeliveryParityReport> {
  const policy = options.policy ?? resolveBoardSyncPolicy();
  const fetchImpl = options.fetchImpl ?? (globalThis.fetch as TrackerFetchLike);
  const url = resolveGraphqlUrl(options);
  const apiBase = (options.apiBaseUrl ?? 'https://api.github.com').replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? 10_000;
  const dryRun = Boolean(options.dryRun);

  const tokens = await resolveProjectBoardTokens({ ...options, ownerLogins: policy.ownerLogins });
  const targetProjects = options.projectIds.length > 0 ? options.projectIds : policy.projectIds;
  const scan = await scanProjects(options, fetchImpl, url, tokens, [...new Set([...targetProjects, ...policy.projectIds])], targetProjects);

  const drift: DeliveryParityDrift[] = scan.denied.map((projectId) => ({
    kind: 'project-access', repo: '(project)', issueNumber: 0, projectId,
    expected: 'Projects v2 read/write access', actual: 'access denied or missing Status field',
  }));

  let changesDetected = drift.length;
  let changesApplied = 0;

  let labelsAdded = 0;
  let labelsRemoved = 0;
  let issuesClosed = 0;
  let issuesReopened = 0;
  let boardItemsUpdated = 0;

  const repoTokenCache = new Map<string, string | undefined>();

  const repoToken = async (repo: string): Promise<string | undefined> => {
    if (repoTokenCache.has(repo)) return repoTokenCache.get(repo);
    let token = options.fallbackToken ?? options.token;
    if (options.getToken) {
      try {
        token = await options.getToken(repo);
      } catch (err) {
        void err;
      }
    }
    repoTokenCache.set(repo, token);
    return token;
  };

  for (const issue of scan.records.values()) {
    const closedByMergedPr = issue.referencedByMergedPr === true;
    const plan = planDeliveryParity({ state: issue.state, labels: issue.labels, closedByMergedPr }, policy);
    if (plan.ambiguous) {
      changesDetected += 1;
      drift.push({
        kind: 'multiple-labels', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title,
        expected: 'exactly one delivery:* label', actual: plan.deliveryLabels.join(', '),
      });
      continue;
    }

    const token = await repoToken(issue.repo);
    const repoBase = `${apiBase}/repos/${issue.repo}`;

    for (const stale of plan.labelsToRemove) {
      if (stale === plan.labelToAdd || !issue.labels.includes(stale)) continue;
      changesDetected += 1;
      if (dryRun) {
        drift.push({ kind: 'label-remove', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, expected: plan.labelToAdd ?? 'remove stale label', actual: stale });
      } else {
        const removed = await rest(fetchImpl, `${repoBase}/issues/${issue.issueNumber}/labels/${encodeURIComponent(stale)}`, 'DELETE', token, timeoutMs);
        if (removed >= 200 && removed < 300) labelsRemoved += 1;
        else drift.push({ kind: 'label-remove', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, expected: plan.labelToAdd ?? 'remove stale label', actual: `mutation failed (HTTP ${removed})` });
      }
    }

    if (plan.labelToAdd && !issue.labels.includes(plan.labelToAdd)) {
      changesDetected += 1;
      if (dryRun) {
        drift.push({ kind: 'label', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, expected: plan.labelToAdd, actual: 'missing' });
      } else {
        const ensure = await rest(fetchImpl, `${repoBase}/labels`, 'POST', token, timeoutMs, DELIVERY_LABEL_SPECS[plan.labelToAdd]);
        const added = ensure === 201 || ensure === 422
          ? await rest(fetchImpl, `${repoBase}/issues/${issue.issueNumber}/labels`, 'POST', token, timeoutMs, { labels: [plan.labelToAdd] })
          : ensure;
        if (added >= 200 && added < 300) labelsAdded += 1;
        else drift.push({ kind: 'label', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, expected: plan.labelToAdd, actual: `mutation failed (HTTP ${added})` });
      }
    }

    if (plan.issueStateDrift && policy.enforceIssueState) {
      changesDetected += 1;
      if (dryRun) {
        drift.push({ kind: 'issue-state', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, expected: plan.targetIssueState, actual: issue.state.toLowerCase() });
      } else {
        const status = await rest(fetchImpl, `${repoBase}/issues/${issue.issueNumber}`, 'PATCH', token, timeoutMs, { state: plan.targetIssueState });
        if (status >= 200 && status < 300) {
          if (plan.targetIssueState === 'closed') issuesClosed += 1;
          else issuesReopened += 1;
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
            `Active delivery state requires the issue to remain open; transition it through the delivery FSM before closing.`,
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
        changesDetected += 1;
        drift.push({ kind: 'board-status', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, projectId: item.projectId, expected, actual: 'Status option not found' });
        continue;
      }
      if (item.currentOptionId === optionId) continue;

      changesDetected += 1;
      const actualName = item.currentOptionName ?? item.currentOptionId ?? 'none';
      if (dryRun) {
        drift.push({ kind: 'board-status', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, projectId: item.projectId, expected, actual: actualName });
      } else {
        const result = await graphQl(fetchImpl, url, item.token, timeoutMs, STATUS_MUTATION, {
          projectId: item.projectId, itemId: item.itemId, fieldId: item.fieldId, optionId,
        });
        if (result.status >= 200 && result.status < 300 && (result.payload.errors?.length ?? 0) === 0) boardItemsUpdated += 1;
        else drift.push({ kind: 'board-status', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, projectId: item.projectId, expected, actual: `mutation failed (HTTP ${result.status})` });
      }
    }
  }

  changesApplied = labelsAdded + labelsRemoved + issuesClosed + issuesReopened + boardItemsUpdated;
  return {
    ok: drift.length === 0,
    dryRun,
    boardsScanned: scan.boardsScanned,
    itemsScanned: scan.itemsScanned,
    issuesScanned: scan.records.size,
    changesDetected,
    changesApplied,
    labelsAdded,
    labelsRemoved,
    issuesClosed,
    issuesReopened,
    boardItemsUpdated,
    drift,
  };
}
