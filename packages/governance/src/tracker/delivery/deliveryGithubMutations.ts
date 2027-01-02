import { HTTP_METHOD } from '@build-once-spa/contracts/http';
import { syncIssueProjectV2Status } from '../board/deliveryProjectSync.ts';
import type { ApplyDeliveryTransitionOptions, DeliveryTransitionPlan } from '../types/delivery.ts';
import type { ResolvedBoardSyncPolicy } from '../types/policy.ts';
import type { TrackerFetchLike } from '../types/tracker.ts';
import { ensureDeliveryLabel, githubRequest } from './deliveryGithubClient.ts';
import type { ResolvedLedgerUpdate } from './ledgerSync.ts';
import { formatVerificationBoardOption } from './verificationLedger.ts';

/** Applies GitHub labels, issue state, ledger/status comment, and ProjectV2 card updates for one issue. */
export const applySingleIssueGithubMutations = async (params: {
  readonly fetchImpl: TrackerFetchLike;
  readonly repoBase: string;
  readonly apiBase: string;
  readonly token: string | undefined;
  readonly timeoutMs: number;
  readonly issueNumber: number;
  readonly labelNames: readonly string[];
  readonly plan: DeliveryTransitionPlan;
  readonly ensuredLabels: Set<string>;
  readonly ledgerUpdate: ResolvedLedgerUpdate | undefined;
  readonly options: ApplyDeliveryTransitionOptions;
  readonly boardPolicy: ResolvedBoardSyncPolicy;
  readonly boardTokens: readonly string[];
}): Promise<number | undefined> => {
  const {
    fetchImpl, repoBase, apiBase, token, timeoutMs, issueNumber,
    labelNames, plan, ensuredLabels, ledgerUpdate, options, boardPolicy, boardTokens,
  } = params;

  if (!ensuredLabels.has(plan.labelToAdd)) {
    await ensureDeliveryLabel(fetchImpl, repoBase, token, timeoutMs, plan.labelToAdd);
    ensuredLabels.add(plan.labelToAdd);
  }

  for (const stale of plan.labelsToRemove) {
    if (labelNames.includes(stale)) {
      await githubRequest(fetchImpl, `${repoBase}/issues/${issueNumber}/labels/${encodeURIComponent(stale)}`, HTTP_METHOD.DELETE, token, timeoutMs);
    }
  }
  if (!labelNames.includes(plan.labelToAdd)) {
    await githubRequest(fetchImpl, `${repoBase}/issues/${issueNumber}/labels`, HTTP_METHOD.POST, token, timeoutMs, { labels: [plan.labelToAdd] });
  }
  if (plan.reopenIssue || plan.closeIssue) {
    await githubRequest(fetchImpl, `${repoBase}/issues/${issueNumber}`, HTTP_METHOD.PATCH, token, timeoutMs, {
      state: plan.reopenIssue ? 'open' : 'closed',
    });
  }

  if (ledgerUpdate) {
    const url = ledgerUpdate.existingCommentId
      ? `${repoBase}/issues/comments/${ledgerUpdate.existingCommentId}`
      : `${repoBase}/issues/${issueNumber}/comments`;
    await githubRequest(fetchImpl, url, ledgerUpdate.existingCommentId ? HTTP_METHOD.PATCH : HTTP_METHOD.POST, token, timeoutMs, { body: ledgerUpdate.commentBody });
  } else if (plan.commentBody) {
    await githubRequest(fetchImpl, `${repoBase}/issues/${issueNumber}/comments`, HTTP_METHOD.POST, token, timeoutMs, { body: plan.commentBody });
  }

  if (options.syncProjects === false) return undefined;

  const targetColumn = boardPolicy.statusMapping[plan.nextState];
  const proj = await syncIssueProjectV2Status({
    owner: options.owner,
    repo: options.repo,
    issueNumber,
    nextState: plan.nextState,
    targetColumn,
    ...(ledgerUpdate ? { verificationOption: formatVerificationBoardOption(ledgerUpdate.evaluation) } : {}),
    ...(token === undefined ? {} : { token }),
    ...(options.fallbackToken === undefined ? {} : { fallbackToken: options.fallbackToken }),
    tokenCandidates: boardTokens,
    apiBaseUrl: apiBase,
    ...(options.graphqlUrl === undefined ? {} : { graphqlUrl: options.graphqlUrl }),
    timeoutMs,
    fetchImpl,
  });
  return proj.syncedProjects;
};
