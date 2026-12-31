import { DEFAULT_WATCH_CI_API_BASE } from '#config/defaults/watchCiCliDefaults.ts';
import { CHECK_RUN_CONCLUSION, CHECK_RUN_STATUS, isCheckRunConclusion, isCheckRunStatus } from '#pr/ciCompleteness/checkRunEnums.ts';
import type { CheckRunConclusion, CheckRunStatus, ObservedCheckRun } from '#pr/ciCompleteness/types.ts';
import { PR_MERGEABLE_STATE, isPrMergeableState } from './enums.ts';
import type { PrMergeableState, WatchCiRepoTarget, WatchCiTransport, WatchedPrSnapshot } from './types.ts';

const USER_AGENT = 'build-once-spa-governance';
const JOB_ID_PATTERNS: readonly RegExp[] = [/\/actions\/runs\/\d+\/job\/(\d+)/, /\/jobs\/(\d+)/];
const PR_FIELDS_FRAGMENT = `fragment PrWatchFields on PullRequest {
  number title url headRefOid mergeable
  commits(last: 1) { nodes { commit { oid statusCheckRollup { contexts(first: 100) { nodes {
    __typename
    ... on CheckRun { name status conclusion detailsUrl }
    ... on StatusContext { context state targetUrl }
  } } } } } }
}`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const escapeGqlString = (value: string): string => JSON.stringify(value);

/** Extracts a GitHub Actions job ID from a check-run `detailsUrl` when present. */
export const extractJobIdFromDetailsUrl = (detailsUrl: string): string | undefined => {
  for (const pattern of JOB_ID_PATTERNS) {
    const match = pattern.exec(detailsUrl);
    if (match?.[1]) return match[1];
  }
  return undefined;
};

/** Builds a single aliased GraphQL query covering all requested repositories/PRs. */
export const buildBatchedWatchQuery = (targets: readonly WatchCiRepoTarget[]): string => {
  const fields = targets.map((target, index) => {
    const prSelection = target.prNumber !== undefined
      ? `pullRequest(number: ${target.prNumber}) { ...PrWatchFields }`
      : 'pullRequests(states: OPEN, first: 20) { nodes { ...PrWatchFields } }';
    return `r${index}: repository(owner: ${escapeGqlString(target.owner)}, name: ${escapeGqlString(target.repo)}) { ${prSelection} }`;
  });
  return `query { ${fields.join(' ')} }\n${PR_FIELDS_FRAGMENT}`;
};

const toStatus = (raw: unknown): CheckRunStatus => {
  const upper = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  return isCheckRunStatus(upper) ? upper : CHECK_RUN_STATUS.QUEUED;
};

const toConclusion = (raw: unknown): CheckRunConclusion | null => {
  const upper = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  return isCheckRunConclusion(upper) ? upper : null;
};

const mapStatusContext = (node: Record<string, unknown>, headSha: string): ObservedCheckRun | null => {
  if (typeof node['context'] !== 'string') return null;
  const state = typeof node['state'] === 'string' ? node['state'].toUpperCase() : '';
  const status = state === 'PENDING' || state === 'EXPECTED' ? CHECK_RUN_STATUS.IN_PROGRESS : CHECK_RUN_STATUS.COMPLETED;
  const conclusion = state === 'SUCCESS' ? CHECK_RUN_CONCLUSION.SUCCESS
    : state === 'FAILURE' || state === 'ERROR' ? CHECK_RUN_CONCLUSION.FAILURE : null;
  const detailsUrl = typeof node['targetUrl'] === 'string' ? node['targetUrl'] : undefined;
  return { name: node['context'], headSha, status, conclusion, ...(detailsUrl === undefined ? {} : { detailsUrl }) };
};

const parseContexts = (node: Record<string, unknown>, fallbackSha: string): ObservedCheckRun[] => {
  const commits = isRecord(node['commits']) && Array.isArray(node['commits']['nodes']) ? node['commits']['nodes'] : [];
  const lastCommit = isRecord(commits[0]) && isRecord(commits[0]['commit']) ? commits[0]['commit'] : null;
  const headSha = lastCommit && typeof lastCommit['oid'] === 'string' ? lastCommit['oid'] : fallbackSha;
  const rollup = lastCommit && isRecord(lastCommit['statusCheckRollup']) ? lastCommit['statusCheckRollup'] : null;
  const contexts = rollup && isRecord(rollup['contexts']) && Array.isArray(rollup['contexts']['nodes']) ? rollup['contexts']['nodes'] : [];

  const runs: ObservedCheckRun[] = [];
  for (const ctx of contexts) {
    if (!isRecord(ctx)) continue;

    if (ctx['__typename'] === 'StatusContext') {
      const mapped = mapStatusContext(ctx, headSha);
      if (mapped) runs.push(mapped);
      continue;
    }

    if (typeof ctx['name'] !== 'string') continue;
    const detailsUrl = typeof ctx['detailsUrl'] === 'string' ? ctx['detailsUrl'] : undefined;
    runs.push({
      name: ctx['name'],
      headSha,
      status: toStatus(ctx['status']),
      conclusion: toConclusion(ctx['conclusion']),
      ...(detailsUrl === undefined ? {} : { detailsUrl }),
    });
  }
  return runs;
};

const toPrSnapshot = (target: WatchCiRepoTarget, rawNode: unknown): WatchedPrSnapshot | null => {
  if (!isRecord(rawNode) || typeof rawNode['number'] !== 'number' || typeof rawNode['headRefOid'] !== 'string') {
    return null;
  }
  const mergeableRaw = typeof rawNode['mergeable'] === 'string' ? rawNode['mergeable'].toUpperCase() : '';
  const mergeable: PrMergeableState = isPrMergeableState(mergeableRaw) ? mergeableRaw : PR_MERGEABLE_STATE.UNKNOWN;

  return {
    owner: target.owner,
    repo: target.repo,
    prNumber: rawNode['number'],
    ...(typeof rawNode['title'] === 'string' ? { title: rawNode['title'] } : {}),
    ...(typeof rawNode['url'] === 'string' ? { url: rawNode['url'] } : {}),
    headRefOid: rawNode['headRefOid'],
    mergeable,
    checks: parseContexts(rawNode, rawNode['headRefOid']),
  };
};

/** Parses a batched GraphQL response into normalized `WatchedPrSnapshot` entries. */
export const parseBatchedWatchResponse = (payload: unknown, targets: readonly WatchCiRepoTarget[]): WatchedPrSnapshot[] => {
  if (!isRecord(payload) || !isRecord(payload['data'])) return [];
  const data = payload['data'];
  const snapshots: WatchedPrSnapshot[] = [];

  targets.forEach((target, index) => {
    const repoNode = data[`r${index}`];
    if (!isRecord(repoNode)) return;
    const rawList = target.prNumber !== undefined
      ? [repoNode['pullRequest']]
      : (isRecord(repoNode['pullRequests']) && Array.isArray(repoNode['pullRequests']['nodes']) ? repoNode['pullRequests']['nodes'] : []);
    for (const item of rawList) {
      const snap = toPrSnapshot(target, item);
      if (snap) snapshots.push(snap);
    }
  });
  return snapshots;
};

/** Creates a GitHub GraphQL + REST Actions log transport for `watch-ci`. */
export const createGithubWatchCiTransport = (options: {
  readonly apiBase?: string;
  readonly token?: string;
  readonly fetchImpl: typeof fetch;
}): WatchCiTransport => {
  const apiBase = (options.apiBase ?? DEFAULT_WATCH_CI_API_BASE).replace(/\/+$/, '');
  const buildHeaders = (accept: string): Record<string, string> => ({
    Accept: accept,
    'User-Agent': USER_AGENT,
    ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
  });

  return {
    fetchOpenPrs: async (targets) => {
      if (targets.length === 0) return [];
      const res = await options.fetchImpl(`${apiBase}/graphql`, {
        method: 'POST',
        headers: { ...buildHeaders('application/vnd.github+json'), 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: buildBatchedWatchQuery(targets) }),
        signal: AbortSignal.timeout(15_000),
      });
      const text = await res.text();
      const json: unknown = text ? JSON.parse(text) : {};

      if (res.status >= 400) throw new Error(`GitHub GraphQL query failed (HTTP ${res.status}).`);
      if (isRecord(json) && Array.isArray(json['errors']) && json['errors'].length > 0 && !isRecord(json['data'])) {
        throw new Error('GitHub GraphQL query returned errors.');
      }

      return parseBatchedWatchResponse(json, targets);
    },
    fetchFailedJobLog: async (owner, repo, jobId, tailLines) => {
      try {
        const res = await options.fetchImpl(`${apiBase}/repos/${owner}/${repo}/actions/jobs/${jobId}/logs`, {
          method: 'GET',
          headers: buildHeaders('application/vnd.github+json'),
          signal: AbortSignal.timeout(15_000),
        });
        if (!res.ok) return [];
        const lines = (await res.text()).split(/\r?\n/);
        if (lines.at(-1) === '') lines.pop();
        return tailLines > 0 ? lines.slice(-tailLines) : [];
      } catch {
        return [];
      }
    },
  };
};
