import { HTTP_METHOD } from '@build-once-spa/contracts/http';
import { DEFAULT_TICKET_SYNC_POLICY } from '#config/defaults/governanceDefaults.ts';
import type { ResolvedGovernanceConfig } from '#config/types/resolved.ts';
import { createGitHubTrackerAdapter } from '../adapters/githubAdapter.ts';
import type { ParentRollupMutationAuth } from '../audit/parentRollup.ts';
import { syncParentIssue } from '../audit/syncParentIssue.ts';
import { DELIVERY_LABEL_SPECS } from '../delivery/deliveryConstants.ts';
import type { ResolvedBoardSyncPolicy } from '../types/policy.ts';
import type { ParentSyncResult, TrackerFetchLike } from '../types/tracker.ts';
import { boardRestCall, listAllRepoIssues } from './boardReconcilerHelpers.ts';
import { planDeliveryParity, resolveBoardSyncPolicy } from './boardSyncPolicy.ts';
import { resolveProjectBoardTokens } from './deliveryParityScan.ts';
import { syncIssueProjectV2Status } from './deliveryProjectSync.ts';

/** Options accepted by `reconcileRepositoryTicketsAndBoards`. */
export interface ReconcileBoardsOptions extends ParentRollupMutationAuth {
  readonly repos: readonly string[];
  readonly reconcileBoards?: boolean;
  readonly boardPolicy?: ResolvedBoardSyncPolicy;
  readonly dryRun?: boolean;
  readonly policy?: ResolvedGovernanceConfig['ticketSync'];
}

/** Structured summary returned by `reconcileRepositoryTicketsAndBoards`. */
export interface ReconcileBoardsReport {
  readonly ok: boolean;
  readonly reposScanned: readonly string[];
  readonly epicsSynced: readonly ParentSyncResult[];
  readonly leafItemsReconciled: number;
  readonly driftItems: number;
  readonly labelsAdded: number;
  readonly issuesClosed: number;
  readonly issuesReopened: number;
  readonly boardItemsUpdated: number;
  readonly dryRun: boolean;
}

/** Reconciles all parent Epics and leaf ticket labels/states/ProjectV2 columns across `repos`. */
export const reconcileRepositoryTicketsAndBoards = async (
  options: ReconcileBoardsOptions,
): Promise<ReconcileBoardsReport> => {
  const fetchImpl: TrackerFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));
  const apiBase = (options.apiBaseUrl ?? DEFAULT_TICKET_SYNC_POLICY.apiBaseUrl).replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? DEFAULT_TICKET_SYNC_POLICY.timeoutMs;
  const policy = options.policy ?? DEFAULT_TICKET_SYNC_POLICY;
  const boardPolicy = options.boardPolicy ?? resolveBoardSyncPolicy(options.policy?.projectBoard);
  const dryRun = Boolean(options.dryRun);

  const projectTokens = await resolveProjectBoardTokens({
    ...(options.token === undefined ? {} : { token: options.token }),
    ...(options.fallbackToken === undefined ? {} : { fallbackToken: options.fallbackToken }),
    ...(options.getToken === undefined ? {} : { getToken: options.getToken }),
    ownerLogins: boardPolicy.ownerLogins,
  });
  const adapter = createGitHubTrackerAdapter({
    ...(options.token === undefined ? {} : { token: options.token }),
    ...(options.getToken === undefined ? {} : { getToken: options.getToken }),
    apiBaseUrl: apiBase,
    ...(options.graphqlUrl === undefined ? {} : { graphqlUrl: options.graphqlUrl }),
    timeoutMs,
    fetchImpl,
  });
  const auth: ParentRollupMutationAuth = {
    ...(options.token === undefined ? {} : { token: options.token }),
    ...(options.fallbackToken === undefined ? {} : { fallbackToken: options.fallbackToken }),
    ...(options.getToken === undefined ? {} : { getToken: options.getToken }),
    apiBaseUrl: apiBase,
    ...(options.graphqlUrl === undefined ? {} : { graphqlUrl: options.graphqlUrl }),
    timeoutMs,
    fetchImpl,
  };

  const reposScanned: string[] = [];
  const epicsSynced: ParentSyncResult[] = [];
  let leafItemsReconciled = 0;
  let driftItems = 0;

  let labelsAdded = 0;
  let issuesClosed = 0;
  let issuesReopened = 0;
  let boardItemsUpdated = 0;

  for (const slug of options.repos) {
    const [owner, repo] = slug.trim().split('/');
    if (!owner || !repo) continue;
    reposScanned.push(`${owner}/${repo}`);

    const repoToken = options.getToken ? await options.getToken(`${owner}/${repo}`) : options.token ?? options.fallbackToken;
    const issues = await listAllRepoIssues(fetchImpl, apiBase, owner, repo, repoToken, timeoutMs);
    const repoBase = `${apiBase}/repos/${owner}/${repo}`;

    for (const issue of issues) {
      if (issue.subTotal > 0) {
        const res = await syncParentIssue(adapter, {
          owner,
          repo,
          number: issue.number,
        }, policy, dryRun, auth);
        if (res.hasParent) epicsSynced.push(res);
        continue;
      }

      if (!options.reconcileBoards) continue;
      leafItemsReconciled += 1;
      const plan = planDeliveryParity({ state: issue.state, labels: issue.labels }, boardPolicy);
      if (plan.ambiguous) {
        driftItems += 1;
        continue;
      }

      if (plan.labelToAdd && !issue.labels.includes(plan.labelToAdd)) {
        driftItems += 1;
        if (!dryRun) {
          const ensured = await boardRestCall(fetchImpl, `${repoBase}/labels`, HTTP_METHOD.POST, repoToken, timeoutMs, DELIVERY_LABEL_SPECS[plan.labelToAdd]);
          const added = ensured === 201 || ensured === 422
            ? await boardRestCall(fetchImpl, `${repoBase}/issues/${issue.number}/labels`, HTTP_METHOD.POST, repoToken, timeoutMs, { labels: [plan.labelToAdd] })
            : ensured;
          if (added >= 200 && added < 300) labelsAdded += 1;
        }
      }

      if (plan.issueStateDrift && boardPolicy.enforceIssueState) {
        driftItems += 1;
        if (!dryRun) {
          const status = await boardRestCall(fetchImpl, `${repoBase}/issues/${issue.number}`, HTTP_METHOD.PATCH, repoToken, timeoutMs, { state: plan.targetIssueState });
          if (status >= 200 && status < 300) {
            if (plan.targetIssueState === 'closed') issuesClosed += 1;
            else issuesReopened += 1;
          }
        }
      }

      const proj = await syncIssueProjectV2Status({
        owner, repo, issueNumber: issue.number,
        ...(plan.canonicalState === undefined ? {} : { nextState: plan.canonicalState }),
        targetColumn: plan.targetColumn ?? boardPolicy.backlogStatus,
        ...(repoToken === undefined ? {} : { token: repoToken }),
        ...(options.fallbackToken === undefined ? {} : { fallbackToken: options.fallbackToken }),
        tokenCandidates: projectTokens, dryRun, apiBaseUrl: apiBase,
        ...(options.graphqlUrl === undefined ? {} : { graphqlUrl: options.graphqlUrl }),
        timeoutMs, fetchImpl,
      });
      boardItemsUpdated += proj.updatedProjects;
      driftItems += proj.updatedProjects;
    }
  }

  return {
    ok: true, reposScanned, epicsSynced, leafItemsReconciled, driftItems, labelsAdded,
    issuesClosed, issuesReopened, boardItemsUpdated, dryRun,
  };
};
