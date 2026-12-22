import { extractDeliveryIssueNumbers } from './deliveryFsm.ts';
import type { TrackerFetchLike } from './types.ts';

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

interface GitHubCommitPayload {
  readonly commit?: { readonly message?: string };
}

interface GitHubPullSummary {
  readonly title?: string;
  readonly body?: string | null;
}

interface GitHubIssueSummary {
  readonly number?: number;
  readonly pull_request?: unknown;
}

async function fetchGithubJson(
  fetchImpl: TrackerFetchLike,
  url: string,
  token: string | undefined,
  timeoutMs: number,
): Promise<{ readonly status: number; readonly json: unknown }> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'build-once-spa-governance',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetchImpl(url, { method: 'GET', headers, signal: AbortSignal.timeout(timeoutMs) });
  const text = await res.text();
  return { status: res.status, json: text ? (JSON.parse(text) as unknown) : {} };
}

/** Auto-discovers linked delivery issue numbers from a merged commit, its PRs, and/or `delivery:merged-pending-prod`. */
export async function discoverDeliveryIssuesForGithub(
  options: DiscoverDeliveryIssuesOptions,
): Promise<number[]> {
  const fetchImpl = options.fetchImpl ?? (globalThis.fetch as TrackerFetchLike);
  const apiBase = (options.apiBaseUrl ?? 'https://api.github.com').replace(/\/+$/, '');
  const repoBase = `${apiBase}/repos/${options.owner}/${options.repo}`;
  const timeoutMs = options.timeoutMs ?? 10000;
  const discovered = new Set<number>();

  if (options.fromCommitSha) {
    const sha = encodeURIComponent(options.fromCommitSha);
    const commitRes = await fetchGithubJson(fetchImpl, `${repoBase}/commits/${sha}`, options.token, timeoutMs);
    if (commitRes.status < 400) {
      const msg = (commitRes.json as GitHubCommitPayload).commit?.message ?? '';
      for (const n of extractDeliveryIssueNumbers(msg)) discovered.add(n);
    }

    const pullsRes = await fetchGithubJson(fetchImpl, `${repoBase}/commits/${sha}/pulls`, options.token, timeoutMs);
    if (pullsRes.status < 400 && Array.isArray(pullsRes.json)) {
      for (const pr of pullsRes.json as readonly GitHubPullSummary[]) {
        const text = `${pr.title ?? ''}\n${pr.body ?? ''}`;
        for (const n of extractDeliveryIssueNumbers(text)) discovered.add(n);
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
      for (const item of issuesRes.json as readonly GitHubIssueSummary[]) {
        if (item.pull_request !== undefined) continue;
        if (typeof item.number === 'number' && Number.isSafeInteger(item.number) && item.number > 0) {
          discovered.add(item.number);
        }
      }
    }
  }

  return [...discovered].sort((a, b) => a - b);
}
