import { resolveBoardSyncPolicy } from './boardSyncPolicy.ts';
import { discoverDeliveryIssuesForGithub } from './commitIssueDiscovery.ts';
import { computeDeliveryTransition, extractDeliveryIssueNumbers, resolveCurrentDeliveryState } from './deliveryFsm.ts';
import { resolveProjectBoardTokens } from './deliveryParity.ts';
import { syncIssueProjectV2Status } from './deliveryProjectSync.ts';
import { DELIVERY_LABEL_SPECS } from './deliveryTypes.ts';
import { reconcileProjectV2BoardsById } from './projectBoardDirectSync.ts';
import type { ApplyDeliveryTransitionOptions, ApplyDeliveryTransitionReport, DeliveryIssueActionResult, DeliveryTransitionPlan } from './deliveryTypes.ts';
import { createGitHubTrackerAdapter } from './githubAdapter.ts';
import { isTieredLedgerActive, resolveVerificationLedgerUpdate } from './ledgerSync.ts';
import { syncParentIssue } from './syncParentIssue.ts';
import type { ParentSyncResult, TrackerFetchLike } from './types.ts';
import { formatVerificationBoardOption } from './verificationLedger.ts';

export type { ApplyDeliveryTransitionOptions, ApplyDeliveryTransitionReport, DeliveryIssueActionResult };

interface GitHubIssuePayload {
  readonly state?: string;
  readonly labels?: ReadonlyArray<{ readonly name?: string } | string>;
}

async function githubRequest(
  fetchImpl: TrackerFetchLike,
  url: string,
  method: string,
  token: string | undefined,
  timeoutMs: number,
  body?: unknown,
): Promise<{ status: number; json: unknown }> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'build-once-spa-governance',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetchImpl(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  const json = text ? (JSON.parse(text) as unknown) : {};

  return { status: res.status, json };
}

async function ensureDeliveryLabel(
  fetchImpl: TrackerFetchLike,
  base: string,
  token: string | undefined,
  timeoutMs: number,
  labelName: DeliveryTransitionPlan['labelToAdd'],
): Promise<void> {
  const spec = DELIVERY_LABEL_SPECS[labelName];
  const res = await githubRequest(fetchImpl, `${base}/labels`, 'POST', token, timeoutMs, spec);
  if (res.status !== 201 && res.status !== 422) {
    throw new Error(`Failed to ensure label "${labelName}" (HTTP ${res.status}).`);
  }
}

/** Applies a deterministic 5-state delivery lifecycle transition across linked GitHub issues. */
export async function applyDeliveryTransitionToGithub(
  options: ApplyDeliveryTransitionOptions,
): Promise<ApplyDeliveryTransitionReport> {
  const issueSet = new Set<number>(options.issues ?? []);
  if (options.sourceText) {
    for (const num of extractDeliveryIssueNumbers(options.sourceText)) issueSet.add(num);
  }

  const dryRun = Boolean(options.dryRun);
  const fetchImpl = options.fetchImpl ?? (globalThis.fetch as TrackerFetchLike);
  const apiBase = (options.apiBaseUrl ?? 'https://api.github.com').replace(/\/+$/, '');
  const repoBase = `${apiBase}/repos/${options.owner}/${options.repo}`;
  const timeoutMs = options.timeoutMs ?? 10000;
  const token = options.token ?? (options.getToken ? await options.getToken(`${options.owner}/${options.repo}`) : undefined);

  if (options.fromCommitSha || options.includePendingProd) {
    const discovered = await discoverDeliveryIssuesForGithub({
      owner: options.owner,
      repo: options.repo,
      fromCommitSha: options.fromCommitSha,
      includePendingProd: options.includePendingProd,
      apiBaseUrl: apiBase,
      token,
      timeoutMs,
      fetchImpl,
    });
    for (const num of discovered) issueSet.add(num);
  }

  const issueNumbers = [...issueSet]
    .filter((n) => Number.isSafeInteger(n) && n > 0)
    .sort((a, b) => a - b);

  const results: DeliveryIssueActionResult[] = [];
  const ensuredLabels = new Set<string>();
  const boardPolicy = options.boardPolicy ?? resolveBoardSyncPolicy();
  const boardTokens = await resolveProjectBoardTokens({
    token: options.token, fallbackToken: options.fallbackToken, getToken: options.getToken,
    ownerLogins: boardPolicy.ownerLogins,
  });

  for (const issueNumber of issueNumbers) {
    const issueRes = await githubRequest(fetchImpl, `${repoBase}/issues/${issueNumber}`, 'GET', token, timeoutMs);
    if (issueRes.status >= 400) {
      throw new Error(`Failed to fetch issue #${issueNumber} from ${options.owner}/${options.repo} (HTTP ${issueRes.status}).`);
    }

    const payload = issueRes.json as GitHubIssuePayload;
    const labelNames = (payload.labels ?? []).map((entry) =>
      typeof entry === 'string' ? entry : (entry.name ?? ''),
    );
    const ledgerUpdate = isTieredLedgerActive(options.event, options)
      ? await resolveVerificationLedgerUpdate(options.event, options, async () => {
          const res = await githubRequest(fetchImpl, `${repoBase}/issues/${issueNumber}/comments`, 'GET', token, timeoutMs);
          const list = Array.isArray(res.json) ? (res.json as ReadonlyArray<{ id?: number | string; body?: string }>) : [];
          return list.map((c) => ({ id: String(c.id ?? ''), body: c.body ?? '' }));
        })
      : undefined;

    const plan = computeDeliveryTransition({
      currentState: resolveCurrentDeliveryState(labelNames),
      event: options.event,
      issueWasClosed: payload.state === 'closed',
      commitSha: options.commitSha,
      runUrl: options.runUrl,
      liveUrl: options.liveUrl,
      packageSpec: options.packageSpec,
      failureReason: options.failureReason,
      verificationTier: options.verificationTier,
      verificationStage: options.verificationStage,
      verifier: options.verifier,
      verificationFloor: options.verificationFloor,
      verificationEvaluation: ledgerUpdate?.evaluation,
    });

    let syncedProjects: number | undefined;
    if (!dryRun) {
      if (!ensuredLabels.has(plan.labelToAdd)) {
        await ensureDeliveryLabel(fetchImpl, repoBase, token, timeoutMs, plan.labelToAdd);
        ensuredLabels.add(plan.labelToAdd);
      }

      for (const stale of plan.labelsToRemove) {
        if (labelNames.includes(stale)) {
          await githubRequest(fetchImpl, `${repoBase}/issues/${issueNumber}/labels/${encodeURIComponent(stale)}`, 'DELETE', token, timeoutMs);
        }
      }

      if (!labelNames.includes(plan.labelToAdd)) {
        await githubRequest(fetchImpl, `${repoBase}/issues/${issueNumber}/labels`, 'POST', token, timeoutMs, { labels: [plan.labelToAdd] });
      }

      if (plan.reopenIssue || plan.closeIssue) {
        await githubRequest(fetchImpl, `${repoBase}/issues/${issueNumber}`, 'PATCH', token, timeoutMs, {
          state: plan.reopenIssue ? 'open' : 'closed',
        });
      }

      if (ledgerUpdate) {
        if (ledgerUpdate.existingCommentId) {
          await githubRequest(fetchImpl, `${repoBase}/issues/comments/${ledgerUpdate.existingCommentId}`, 'PATCH', token, timeoutMs, { body: ledgerUpdate.commentBody });
        } else {
          await githubRequest(fetchImpl, `${repoBase}/issues/${issueNumber}/comments`, 'POST', token, timeoutMs, { body: ledgerUpdate.commentBody });
        }
      } else if (plan.commentBody) {
        await githubRequest(fetchImpl, `${repoBase}/issues/${issueNumber}/comments`, 'POST', token, timeoutMs, { body: plan.commentBody });
      }

      if (options.syncProjects !== false) {
        const targetColumn = boardPolicy.statusMapping[plan.nextState];
        const proj = await syncIssueProjectV2Status({
          owner: options.owner, repo: options.repo, issueNumber, nextState: plan.nextState, targetColumn,
          verificationOption: ledgerUpdate ? formatVerificationBoardOption(ledgerUpdate.evaluation) : undefined,
          token, fallbackToken: options.fallbackToken, tokenCandidates: boardTokens, apiBaseUrl: apiBase, graphqlUrl: options.graphqlUrl, timeoutMs, fetchImpl,
        });
        syncedProjects = proj.syncedProjects;
      }
    }

    results.push({
      issueNumber, plan, mutated: !dryRun,
      ...(syncedProjects !== undefined ? { syncedProjects } : {}),
      ...(ledgerUpdate ? { verification: ledgerUpdate.evaluation } : {}),
    });
  }

  let parentRollups: ParentSyncResult[] | undefined;
  if (!dryRun && options.cascadeParentRollup !== false && issueNumbers.length > 0) {
    const adapter = createGitHubTrackerAdapter({ token: options.token, getToken: options.getToken, apiBaseUrl: apiBase, graphqlUrl: options.graphqlUrl, timeoutMs, fetchImpl });
    const mutationAuth = { token: options.token, fallbackToken: options.fallbackToken, extraProjectIds: options.extraProjectIds, getToken: options.getToken, apiBaseUrl: apiBase, graphqlUrl: options.graphqlUrl, timeoutMs, fetchImpl };
    const seenParents = new Set<string>();
    const syncedParents: ParentSyncResult[] = [];

    for (const issueNumber of issueNumbers) {
      try {
        const hier = await adapter.getIssueHierarchy({ owner: options.owner, repo: options.repo, number: issueNumber });
        if (!hier.parent) continue;
        const pKey = `${hier.parent.ref.owner}/${hier.parent.ref.repo}#${hier.parent.ref.number}`;
        if (seenParents.has(pKey)) continue;
        seenParents.add(pKey);
        syncedParents.push(await syncParentIssue(adapter, hier.parent.ref, undefined, false, mutationAuth));
      } catch (err) {
        void err;
      }
    }

    if (syncedParents.length > 0) parentRollups = syncedParents;
  }

  let boardSync: ApplyDeliveryTransitionReport['boardSync'];
  if (!dryRun && options.syncProjects !== false && boardPolicy.projectIds.length > 0) {
    const reconciled = await reconcileProjectV2BoardsById({
      projectIds: boardPolicy.projectIds, policy: boardPolicy, token: options.token,
      fallbackToken: options.fallbackToken, tokenCandidates: boardTokens, apiBaseUrl: apiBase,
      graphqlUrl: options.graphqlUrl, timeoutMs, fetchImpl, dryRun,
    });
    boardSync = {
      boardsScanned: reconciled.boardsScanned, itemsScanned: reconciled.itemsScanned, itemsUpdated: reconciled.itemsUpdated,
      ...(reconciled.skippedProjects ? { skippedProjects: reconciled.skippedProjects } : {}),
      ...(reconciled.skippedReason ? { skippedReason: reconciled.skippedReason } : {}),
    };
  }

  return {
    ok: true, repo: `${options.owner}/${options.repo}`, event: options.event, dryRun, results,
    ...(parentRollups ? { parentRollups } : {}),
    ...(boardSync ? { boardSync } : {}),
  };
}
