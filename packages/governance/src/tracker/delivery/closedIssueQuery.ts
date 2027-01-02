import { CONTENT_TYPE, HTTP_METHOD } from '@build-once-spa/contracts/http';
import { GOVERNANCE_DEFAULTS } from '../governanceDefaults.ts';
import { HTTP_DEFAULTS, USER_AGENT } from '../httpDefaults.ts';
import { PROVIDER_DEFAULTS } from '../providerDefaults.ts';
import type { GitHubTokenProvider, TrackerFetchLike } from '../types/tracker.ts';

/** Inputs for resolving closing merged PR references for one GitHub issue across repositories. */
export interface ResolveClosingPullRequestsOptions {
  readonly owner: string;
  readonly repo: string;
  readonly issueNumber: number;
  readonly token?: string;
  readonly fallbackToken?: string;
  readonly getToken?: GitHubTokenProvider;
  readonly apiBaseUrl?: string;
  readonly graphqlUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
}

/** Minimal metadata for one merged pull request that closed an issue. */
export interface ClosingPullRequestRef {
  readonly owner: string;
  readonly repo: string;
  readonly number: number;
  readonly url: string;
  readonly mergeCommitSha?: string;
  readonly title?: string;
}

/** Resolution result returned by `resolveClosingPullRequestsForIssue`. */
export interface ResolveClosingPullRequestsResult {
  readonly state: 'open' | 'closed';
  readonly stateReason?: string;
  readonly labels: readonly string[];
  readonly mergedPullRequests: readonly ClosingPullRequestRef[];
}

const CLOSED_ISSUE_QUERY =
  'query($owner:String!,$repo:String!,$number:Int!){repository(owner:$owner,name:$repo){issue(number:$number){state stateReason labels(first:30){nodes{name}} closedByPullRequestsReferences(first:10){nodes{number url merged mergeCommit{oid} title repository{nameWithOwner}}}}}}';

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const resolveGraphqlUrl = (options: { readonly graphqlUrl?: string; readonly apiBaseUrl?: string }): string => {
  if (options.graphqlUrl) return options.graphqlUrl;
  const base = (options.apiBaseUrl ?? PROVIDER_DEFAULTS.githubApiBaseUrl).replace(/\/+$/, '');
  return base.endsWith('/api/v3') ? `${base.slice(0, -3)}/graphql` : `${base}/graphql`;
};

const resolveToken = async (options: ResolveClosingPullRequestsOptions): Promise<string | undefined> => {
  if (options.token) return options.token;
  if (options.fallbackToken) return options.fallbackToken;
  if (!options.getToken) return undefined;
  try {
    return await options.getToken(options.owner);
  } catch (err) {
    void err;
    return undefined;
  }
};

/** Resolves `closedByPullRequestsReferences` for one issue, returning only merged closing PRs. */
export const resolveClosingPullRequestsForIssue = async (
  options: ResolveClosingPullRequestsOptions,
): Promise<ResolveClosingPullRequestsResult> => {
  const fetchImpl: TrackerFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));
  const timeoutMs = options.timeoutMs ?? HTTP_DEFAULTS.timeoutMs;
  const token = await resolveToken(options);
  const headers: Record<string, string> = {
    Accept: CONTENT_TYPE.GITHUB_JSON,
    'Content-Type': CONTENT_TYPE.JSON,
    'User-Agent': USER_AGENT,
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetchImpl(resolveGraphqlUrl(options), {
    method: HTTP_METHOD.POST,
    headers,
    body: JSON.stringify({
      query: CLOSED_ISSUE_QUERY,
      variables: { owner: options.owner, repo: options.repo, number: options.issueNumber },
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  const text = await res.text();
  const payload: unknown = text ? JSON.parse(text) : {};
  const errorsRaw = isRecord(payload) && Array.isArray(payload['errors']) ? payload['errors'] : [];

  if (res.status >= 400 || errorsRaw.length > 0) {
    const detail = errorsRaw.length > 0
      ? errorsRaw.map((e) => (isRecord(e) && typeof e['message'] === 'string' ? e['message'] : GOVERNANCE_DEFAULTS.unknownValue)).join('; ')
      : `HTTP ${res.status}`;
    throw new Error(`Failed to resolve closing pull requests for ${options.owner}/${options.repo}#${options.issueNumber}: ${detail}`);
  }

  const data = isRecord(payload) && isRecord(payload['data']) ? payload['data'] : undefined;
  const repository = data && isRecord(data['repository']) ? data['repository'] : undefined;
  const issue = repository && isRecord(repository['issue']) ? repository['issue'] : undefined;
  if (!issue) {
    throw new Error(`Issue ${options.owner}/${options.repo}#${options.issueNumber} not found for closing-PR resolution.`);
  }

  const mergedPullRequests: ClosingPullRequestRef[] = [];
  const seen = new Set<string>();
  const refsObj = isRecord(issue['closedByPullRequestsReferences']) ? issue['closedByPullRequestsReferences'] : undefined;
  const nodes = refsObj && Array.isArray(refsObj['nodes']) ? refsObj['nodes'] : [];

  for (const node of nodes) {
    if (!isRecord(node) || node['merged'] !== true) continue;
    const url = typeof node['url'] === 'string' ? node['url'] : '';
    const num = node['number'];
    const repoObj = isRecord(node['repository']) ? node['repository'] : undefined;
    const nameWithOwner = repoObj && typeof repoObj['nameWithOwner'] === 'string' ? repoObj['nameWithOwner'] : '';
    if (!url || typeof num !== 'number' || !nameWithOwner || seen.has(url)) continue;

    seen.add(url);
    const [owner = '', repo = ''] = nameWithOwner.split('/');
    const mergeCommit = isRecord(node['mergeCommit']) ? node['mergeCommit'] : undefined;

    const mergeCommitSha = mergeCommit && typeof mergeCommit['oid'] === 'string' ? mergeCommit['oid'] : undefined;
    const title = typeof node['title'] === 'string' ? node['title'] : undefined;

    mergedPullRequests.push({
      owner,
      repo,
      number: num,
      url,
      ...(mergeCommitSha === undefined ? {} : { mergeCommitSha }),
      ...(title === undefined ? {} : { title }),
    });
  }

  const rawState = typeof issue['state'] === 'string' ? issue['state'] : '';
  const stateReason = typeof issue['stateReason'] === 'string' ? issue['stateReason'] : undefined;
  const labelsObj = isRecord(issue['labels']) ? issue['labels'] : undefined;
  const labelNodes = labelsObj && Array.isArray(labelsObj['nodes']) ? labelsObj['nodes'] : [];
  const labels = labelNodes
    .map((l) => (isRecord(l) && typeof l['name'] === 'string' ? l['name'] : ''))
    .filter(Boolean);

  return {
    state: rawState.toUpperCase() === 'CLOSED' ? 'closed' : 'open',
    ...(stateReason === undefined ? {} : { stateReason }),
    labels,
    mergedPullRequests,
  };
};
