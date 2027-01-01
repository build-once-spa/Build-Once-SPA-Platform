import type {
  DeliveryParityDrift,
  DeliveryParityDriftKind,
  ReconcileDeliveryParityOptions,
  ReconcileDeliveryParityReport,
} from '../types/deliveryParity.ts';
import { HTTP_DEFAULTS } from '../httpDefaults.ts';
import { PROVIDER_DEFAULTS } from '../providerDefaults.ts';
import type { TrackerFetchLike } from '../types/tracker.ts';
import { resolveBoardSyncPolicy } from './boardSyncPolicy.ts';
import { reconcileSingleIssueParity, type ParityCounters } from './deliveryParityApply.ts';
import { formatDeliveryParityMarkdown } from './deliveryParityFormat.ts';
import { resolveGraphqlUrl } from './deliveryParityGraphql.ts';
import { resolveProjectBoardTokens, scanProjects } from './deliveryParityScan.ts';

export { formatDeliveryParityMarkdown, resolveProjectBoardTokens };
export type {
  DeliveryParityDrift,
  DeliveryParityDriftKind,
  ReconcileDeliveryParityOptions,
  ReconcileDeliveryParityReport,
};

/** Reconciles delivery label <-> issue state <-> ProjectV2 Status parity across configured boards. */
export const reconcileDeliveryParity = async (options: ReconcileDeliveryParityOptions): Promise<ReconcileDeliveryParityReport> => {
  const policy = options.policy ?? resolveBoardSyncPolicy();
  const fetchImpl: TrackerFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));
  const url = resolveGraphqlUrl(options);
  const apiBase = (options.apiBaseUrl ?? PROVIDER_DEFAULTS.githubApiBaseUrl).replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? HTTP_DEFAULTS.timeoutMs;
  const dryRun = Boolean(options.dryRun);

  const tokens = await resolveProjectBoardTokens({
    ...(options.token === undefined ? {} : { token: options.token }),
    ...(options.fallbackToken === undefined ? {} : { fallbackToken: options.fallbackToken }),
    ...(options.getToken === undefined ? {} : { getToken: options.getToken }),
    ownerLogins: policy.ownerLogins,
  });
  const targetProjects = options.projectIds.length > 0 ? options.projectIds : policy.projectIds;
  const scan = await scanProjects(options, fetchImpl, url, tokens, [...new Set([...targetProjects, ...policy.projectIds])], targetProjects);

  const drift: DeliveryParityDrift[] = scan.denied.map((projectId) => ({
    kind: 'project-access', repo: '(project)', issueNumber: 0, projectId,
    expected: 'Projects v2 read/write access', actual: 'access denied or missing Status field',
  }));

  const counters: ParityCounters = {
    changesDetected: drift.length,
    labelsAdded: 0,
    labelsRemoved: 0,
    issuesClosed: 0,
    issuesReopened: 0,
    boardItemsUpdated: 0,
  };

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
    const token = await repoToken(issue.repo);
    await reconcileSingleIssueParity(issue, policy, fetchImpl, url, apiBase, timeoutMs, dryRun, token, drift, counters);
  }

  const changesApplied =
    counters.labelsAdded + counters.labelsRemoved + counters.issuesClosed + counters.issuesReopened + counters.boardItemsUpdated;

  return {
    ok: drift.length === 0,
    dryRun,
    boardsScanned: scan.boardsScanned,
    itemsScanned: scan.itemsScanned,
    issuesScanned: scan.records.size,
    changesDetected: counters.changesDetected,
    changesApplied,
    labelsAdded: counters.labelsAdded,
    labelsRemoved: counters.labelsRemoved,
    issuesClosed: counters.issuesClosed,
    issuesReopened: counters.issuesReopened,
    boardItemsUpdated: counters.boardItemsUpdated,
    drift,
  };
};
