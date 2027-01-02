import { CONTENT_TYPE, HTTP_METHOD } from '@build-once-spa/contracts/http';
import { HTTP_DEFAULTS, USER_AGENT } from '../httpDefaults.ts';
import { PROVIDER_DEFAULTS } from '../providerDefaults.ts';
import type { TrackerFetchLike } from '../types/tracker.ts';
import { extractDeliveryIssueNumbers } from './deliveryFsm.ts';

/** Options for discovering GitHub delivery issue numbers from a commit, PRs, or pending-prod queue. */
export interface DiscoverDeliveryIssuesOptions {
  readonly owner: string;
  readonly repo: string;
  readonly fromCommitSha?: string;
  readonly includePendingProd?: boolean;
  readonly apiBaseUrl?: string;
  readonly token?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const extractCommitMessage = (raw: unknown): string => {
  if (!isRecord(raw) || !isRecord(raw['commit'])) return '';
  const msg = raw['commit']['message'];
  return typeof msg === 'string' ? msg : '';
};

const fetchGithubJson = async (
  fetchImpl: TrackerFetchLike,
  url: string,
  token: string | undefined,
  timeoutMs: number,
): Promise<{ readonly status: number; readonly json: unknown }> => {
  const headers: Record<string, string> = {
    Accept: CONTENT_TYPE.GITHUB_JSON,
    'User-Agent': USER_AGENT,
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetchImpl(url, {
    method: HTTP_METHOD.GET,
    headers,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  const json: unknown = text ? JSON.parse(text) : {};
  return { status: res.status, json };
};

/** Auto-discovers linked delivery issue numbers from a merged commit, its PRs, and/or `delivery:merged-pending-prod`. */
export const discoverDeliveryIssuesForGithub = async (
  options: DiscoverDeliveryIssuesOptions,
): Promise<number[]> => {
  const fetchImpl: TrackerFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));
  const apiBase = (options.apiBaseUrl ?? PROVIDER_DEFAULTS.githubApiBaseUrl).replace(/\/+$/, '');
  const repoBase = `${apiBase}/repos/${options.owner}/${options.repo}`;
  const timeoutMs = options.timeoutMs ?? HTTP_DEFAULTS.timeoutMs;
  const discovered = new Set<number>();

  if (options.fromCommitSha) {
    const sha = encodeURIComponent(options.fromCommitSha);
    const commitRes = await fetchGithubJson(fetchImpl, `${repoBase}/commits/${sha}`, options.token, timeoutMs);
    if (commitRes.status < 400) {
      for (const n of extractDeliveryIssueNumbers(extractCommitMessage(commitRes.json))) discovered.add(n);
    }

    const pullsRes = await fetchGithubJson(fetchImpl, `${repoBase}/commits/${sha}/pulls`, options.token, timeoutMs);
    if (pullsRes.status < 400 && Array.isArray(pullsRes.json)) {
      for (const pr of pullsRes.json) {
        if (!isRecord(pr)) continue;
        const title = typeof pr['title'] === 'string' ? pr['title'] : '';
        const body = typeof pr['body'] === 'string' ? pr['body'] : '';
        for (const n of extractDeliveryIssueNumbers(`${title}\n${body}`)) discovered.add(n);
      }
    }
  }

  if (options.includePendingProd) {
    const label = encodeURIComponent('delivery:merged-pending-prod');
    const issuesRes = await fetchGithubJson(
      fetchImpl,
      `${repoBase}/issues?state=all&labels=${label}&per_page=50`,
      options.token,
      timeoutMs,
    );

    if (issuesRes.status < 400 && Array.isArray(issuesRes.json)) {
      for (const item of issuesRes.json) {
        if (!isRecord(item) || item['pull_request'] !== undefined) continue;
        const num = item['number'];
        if (typeof num === 'number' && Number.isSafeInteger(num) && num > 0) {
          discovered.add(num);
        }
      }
    }
  }

  return [...discovered].sort((a, b) => a - b);
};
