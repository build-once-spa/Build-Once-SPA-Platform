import { HTTP_METHOD } from '@build-once-spa/contracts/http';
import { GITHUB_ISSUE_STATE } from '../audit/trackerIssueStateEnums.ts';
import { resolveBoardSyncPolicy } from '../board/boardSyncPolicy.ts';
import { resolveProjectBoardTokens } from '../board/deliveryParityScan.ts';
import { reconcileProjectV2BoardsById } from '../board/projectBoardDirectSync.ts';
import type {
  ApplyDeliveryTransitionOptions,
  ApplyDeliveryTransitionReport,
  DeliveryIssueActionResult,
} from '../types/delivery.ts';
import { HTTP_DEFAULTS } from '../httpDefaults.ts';
import { PROVIDER_DEFAULTS } from '../providerDefaults.ts';
import type { TrackerFetchLike } from '../types/tracker.ts';
import { discoverDeliveryIssuesForGithub } from './commitIssueDiscovery.ts';
import { computeDeliveryTransition, extractDeliveryIssueNumbers, resolveCurrentDeliveryState } from './deliveryFsm.ts';
import {
  cascadeParentRollupsForIssues,
  githubRequest,
  parseGithubComments,
  parseGithubIssueMeta,
} from './deliveryGithubClient.ts';
import { applySingleIssueGithubMutations } from './deliveryGithubMutations.ts';
import { isTieredLedgerActive, resolveVerificationLedgerUpdate } from './ledgerSync.ts';

export type { ApplyDeliveryTransitionOptions, ApplyDeliveryTransitionReport, DeliveryIssueActionResult };

/** Applies a deterministic 5-state delivery lifecycle transition across linked GitHub issues. */
export const applyDeliveryTransitionToGithub = async (
  options: ApplyDeliveryTransitionOptions,
): Promise<ApplyDeliveryTransitionReport> => {
  const issueSet = new Set<number>(options.issues ?? []);
  if (options.sourceText) {
    for (const num of extractDeliveryIssueNumbers(options.sourceText)) issueSet.add(num);
  }

  const dryRun = Boolean(options.dryRun);
  const fetchImpl: TrackerFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));
  const apiBase = (options.apiBaseUrl ?? PROVIDER_DEFAULTS.githubApiBaseUrl).replace(/\/+$/, '');
  const repoBase = `${apiBase}/repos/${options.owner}/${options.repo}`;
  const timeoutMs = options.timeoutMs ?? HTTP_DEFAULTS.timeoutMs;
  const token = options.token ?? (options.getToken ? await options.getToken(`${options.owner}/${options.repo}`) : undefined);

  if (options.fromCommitSha || options.includePendingProd) {
    const discovered = await discoverDeliveryIssuesForGithub({
      owner: options.owner,
      repo: options.repo,
      ...(options.fromCommitSha === undefined ? {} : { fromCommitSha: options.fromCommitSha }),
      ...(options.includePendingProd === undefined ? {} : { includePendingProd: options.includePendingProd }),
      apiBaseUrl: apiBase,
      ...(token === undefined ? {} : { token }),
      timeoutMs,
      fetchImpl,
    });
    for (const num of discovered) issueSet.add(num);
  }

  const issueNumbers = [...issueSet].filter((n) => Number.isSafeInteger(n) && n > 0).sort((a, b) => a - b);
  const results: DeliveryIssueActionResult[] = [];
  const ensuredLabels = new Set<string>();
  const boardPolicy = options.boardPolicy ?? resolveBoardSyncPolicy();
  const boardTokens = await resolveProjectBoardTokens({
    ...(options.token === undefined ? {} : { token: options.token }),
    ...(options.fallbackToken === undefined ? {} : { fallbackToken: options.fallbackToken }),
    ...(options.getToken === undefined ? {} : { getToken: options.getToken }),
    ownerLogins: boardPolicy.ownerLogins,
  });

  for (const issueNumber of issueNumbers) {
    const issueRes = await githubRequest(fetchImpl, `${repoBase}/issues/${issueNumber}`, HTTP_METHOD.GET, token, timeoutMs);
    if (issueRes.status >= 400) {
      throw new Error(`Failed to fetch issue #${issueNumber} from ${options.owner}/${options.repo} (HTTP ${issueRes.status}).`);
    }

    const { state: issueState, labelNames } = parseGithubIssueMeta(issueRes.json);
    const ledgerUpdate = isTieredLedgerActive(options.event, options)
      ? await resolveVerificationLedgerUpdate(options.event, options, async () => {
        const res = await githubRequest(fetchImpl, `${repoBase}/issues/${issueNumber}/comments`, HTTP_METHOD.GET, token, timeoutMs);
        return parseGithubComments(res.json);
      })
      : undefined;

    const currentState = resolveCurrentDeliveryState(labelNames);
    const plan = computeDeliveryTransition({
      ...(currentState === undefined ? {} : { currentState }),
      event: options.event,
      issueWasClosed: issueState === GITHUB_ISSUE_STATE.CLOSED,
      ...(options.commitSha === undefined ? {} : { commitSha: options.commitSha }),
      ...(options.runUrl === undefined ? {} : { runUrl: options.runUrl }),
      ...(options.liveUrl === undefined ? {} : { liveUrl: options.liveUrl }),
      ...(options.packageSpec === undefined ? {} : { packageSpec: options.packageSpec }),
      ...(options.failureReason === undefined ? {} : { failureReason: options.failureReason }),
      ...(options.verificationTier === undefined ? {} : { verificationTier: options.verificationTier }),
      ...(options.verificationStage === undefined ? {} : { verificationStage: options.verificationStage }),
      ...(options.verifier === undefined ? {} : { verifier: options.verifier }),
      ...(options.verificationFloor === undefined ? {} : { verificationFloor: options.verificationFloor }),
      ...(options.deliveryMode === undefined ? {} : { deliveryMode: options.deliveryMode }),
      ...(options.autoVerifyOnMerge === undefined ? {} : { autoVerifyOnMerge: options.autoVerifyOnMerge }),
      ...(ledgerUpdate === undefined ? {} : { verificationEvaluation: ledgerUpdate.evaluation }),
    });

    const syncedProjects = dryRun
      ? undefined
      : await applySingleIssueGithubMutations({
        fetchImpl, repoBase, apiBase, token, timeoutMs, issueNumber,
        labelNames, plan, ensuredLabels, ledgerUpdate, options, boardPolicy, boardTokens,
      });

    results.push({
      issueNumber, plan, mutated: !dryRun,
      ...(syncedProjects !== undefined ? { syncedProjects } : {}),
      ...(ledgerUpdate ? { verification: ledgerUpdate.evaluation } : {}),
    });
  }

  const parentRollups = !dryRun && options.cascadeParentRollup !== false && issueNumbers.length > 0
    ? await cascadeParentRollupsForIssues(options, issueNumbers, apiBase, timeoutMs, fetchImpl)
    : undefined;

  let boardSync: ApplyDeliveryTransitionReport['boardSync'];
  if (!dryRun && options.syncProjects !== false && boardPolicy.projectIds.length > 0) {
    const reconciled = await reconcileProjectV2BoardsById({
      projectIds: boardPolicy.projectIds, policy: boardPolicy,
      ...(options.token === undefined ? {} : { token: options.token }),
      ...(options.fallbackToken === undefined ? {} : { fallbackToken: options.fallbackToken }),
      tokenCandidates: boardTokens,
      apiBaseUrl: apiBase,
      ...(options.graphqlUrl === undefined ? {} : { graphqlUrl: options.graphqlUrl }),
      timeoutMs, fetchImpl, dryRun,
    });
    boardSync = {
      boardsScanned: reconciled.boardsScanned, itemsScanned: reconciled.itemsScanned, itemsUpdated: reconciled.itemsUpdated,
      ...(reconciled.skippedProjects ? { skippedProjects: reconciled.skippedProjects } : {}),
      ...(reconciled.skippedReason ? { skippedReason: reconciled.skippedReason } : {}),
    };
  }

  return {
    ok: true, repo: `${options.owner}/${options.repo}`, event: options.event, dryRun, results,
    ...(parentRollups && parentRollups.length > 0 ? { parentRollups } : {}),
    ...(boardSync ? { boardSync } : {}),
  };
};
