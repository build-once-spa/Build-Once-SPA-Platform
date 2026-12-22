import { DEFAULT_TICKET_SYNC_POLICY } from '../config/defaults.ts';
import type { GitHubTokenProvider } from './githubAppAuth.ts';
import type {
  IssueHierarchyRecord,
  IssueRef,
  IssueTrackerAdapter,
  OpenIssueRecord,
  PullRequestRecord,
  SubIssueNode,
  TrackerFetchLike,
} from './types.ts';

/** Configuration options for `createGitHubTrackerAdapter` supporting GitHub.com and GHES. */
export interface GitHubTrackerAdapterOptions {
  readonly token?: string;
  readonly getToken?: GitHubTokenProvider;
  readonly apiBaseUrl?: string;
  readonly graphqlUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
}

interface RawGitHubIssue {
  readonly number: number;
  readonly title: string;
  readonly state: string;
  readonly html_url: string;
  readonly repository_url?: string;
  readonly pull_request?: unknown;
  readonly labels?: ReadonlyArray<{ readonly name?: string }>;
  readonly sub_issues_summary?: { readonly total?: number; readonly completed?: number };
}

function parseRepoFromUrl(repoUrl: string | undefined, fallback: IssueRef): { owner: string; repo: string } {
  const match = repoUrl ? /\/repos\/([^/]+)\/([^/]+)$/.exec(repoUrl) : null;
  if (match && match[1] && match[2]) return { owner: match[1], repo: match[2] };
  return { owner: fallback.owner, repo: fallback.repo };
}

function toSubIssueNode(raw: RawGitHubIssue, fallback: IssueRef): SubIssueNode {
  const { owner, repo } = parseRepoFromUrl(raw.repository_url, fallback);
  const labels = (raw.labels ?? []).map((l) => l.name ?? '').filter(Boolean);
  return {
    ref: { owner, repo, number: raw.number },
    title: raw.title,
    state: raw.state.toUpperCase() === 'CLOSED' ? 'CLOSED' : 'OPEN',
    url: raw.html_url,
    labels,
  };
}

/**
 * Creates a GitHub REST + GraphQL implementation of `IssueTrackerAdapter`.
 * @deprecated Use `createGitHubTaskTrackerAdapter` (sunset in `@build-once-spa/governance@0.2.0`).
 */
export function createGitHubTrackerAdapter(
  options: GitHubTrackerAdapterOptions = {},
): IssueTrackerAdapter {
  const baseUrl = (options.apiBaseUrl ?? DEFAULT_TICKET_SYNC_POLICY.apiBaseUrl).replace(/\/$/, '');
  const timeoutMs = options.timeoutMs ?? DEFAULT_TICKET_SYNC_POLICY.timeoutMs;
  const fetchImpl: TrackerFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));

  async function requestJson<T>(
    method: string,
    endpointPath: string,
    body?: Record<string, unknown>,
  ): Promise<{ status: number; data: T | null }> {
    const headers: Record<string, string> = {
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
    };
    const repoMatch = /^\/repos\/([^/]+\/[^/]+)/.exec(endpointPath);
    const bearer =
      options.getToken && repoMatch?.[1]
        ? await options.getToken(repoMatch[1])
        : options.token;

    if (bearer) headers['authorization'] = `Bearer ${bearer}`;
    if (body) headers['content-type'] = 'application/json';

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetchImpl(`${baseUrl}${endpointPath}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      const text = await res.text();
      if (res.status === 404) return { status: 404, data: null };
      if (!res.ok) throw new Error(`GitHub API ${method} ${endpointPath} failed (${res.status}): ${text.slice(0, 200)}`);
      return { status: res.status, data: text ? (JSON.parse(text) as T) : null };
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async getPullRequest(ref: IssueRef): Promise<PullRequestRecord> {
      const { data } = await requestJson<{
        title: string;
        body: string | null;
        html_url: string;
        merged_at: string | null;
        user?: { login?: string };
        head?: { ref?: string };
        labels?: ReadonlyArray<{ name?: string }>;
      }>('GET', `/repos/${ref.owner}/${ref.repo}/pulls/${ref.number}`);

      if (!data) throw new Error(`PR ${ref.owner}/${ref.repo}#${ref.number} not found.`);

      return {
        ref,
        title: data.title,
        body: data.body ?? '',
        author: data.user?.login ?? '',
        headBranch: data.head?.ref ?? '',
        labels: (data.labels ?? []).map((l) => l.name ?? '').filter(Boolean),
        mergedAt: data.merged_at,
        linkedIssueRefs: [],
        url: data.html_url,
      };
    },

    async getIssueHierarchy(ref: IssueRef): Promise<IssueHierarchyRecord> {
      const issueRes = await requestJson<RawGitHubIssue>(
        'GET',
        `/repos/${ref.owner}/${ref.repo}/issues/${ref.number}`,
      );
      if (!issueRes.data) throw new Error(`Issue ${ref.owner}/${ref.repo}#${ref.number} not found.`);

      const parentRes = await requestJson<RawGitHubIssue>(
        'GET',
        `/repos/${ref.owner}/${ref.repo}/issues/${ref.number}/parent`,
      );
      if (!parentRes.data) {
        const directTotal = issueRes.data.sub_issues_summary?.total ?? 0;
        if (directTotal <= 0) return { issue: toSubIssueNode(issueRes.data, ref), parent: null };
        const directRes = await requestJson<readonly RawGitHubIssue[]>(
          'GET',
          `/repos/${ref.owner}/${ref.repo}/issues/${ref.number}/sub_issues?per_page=100`,
        );
        const directSubs = (directRes.data ?? []).map((item) => toSubIssueNode(item, ref));
        const selfNode = toSubIssueNode(issueRes.data, ref);
        return { issue: selfNode, parent: directSubs.length > 0 ? { ...selfNode, subIssues: directSubs } : null };
      }

      const parentNode = toSubIssueNode(parentRes.data, ref);
      const siblingsRes = await requestJson<readonly RawGitHubIssue[]>(
        'GET',
        `/repos/${parentNode.ref.owner}/${parentNode.ref.repo}/issues/${parentNode.ref.number}/sub_issues?per_page=100`,
      );
      const subIssues = (siblingsRes.data ?? []).map((item) => toSubIssueNode(item, parentNode.ref));

      return {
        issue: toSubIssueNode(issueRes.data, ref),
        parent: { ...parentNode, subIssues },
      };
    },

    async updateIssueState(ref: IssueRef, state: 'open' | 'closed'): Promise<void> {
      await requestJson('PATCH', `/repos/${ref.owner}/${ref.repo}/issues/${ref.number}`, { state });
    },

    async upsertMarkedComment(ref: IssueRef, marker: string, body: string): Promise<void> {
      const listRes = await requestJson<ReadonlyArray<{ id: number; body?: string }>>(
        'GET',
        `/repos/${ref.owner}/${ref.repo}/issues/${ref.number}/comments?per_page=100`,
      );
      const existing = (listRes.data ?? []).find((c) => c.body?.includes(marker));

      if (existing) {
        await requestJson('PATCH', `/repos/${ref.owner}/${ref.repo}/issues/comments/${existing.id}`, {
          body,
        });
        return;
      }

      await requestJson('POST', `/repos/${ref.owner}/${ref.repo}/issues/${ref.number}/comments`, {
        body,
      });
    },

    async listRecentMergedPrs(
      owner: string,
      repo: string,
      sinceIso: string,
    ): Promise<readonly PullRequestRecord[]> {
      const { data } = await requestJson<
        ReadonlyArray<{
          number: number;
          title: string;
          body: string | null;
          html_url: string;
          merged_at: string | null;
          user?: { login?: string };
          head?: { ref?: string };
          labels?: ReadonlyArray<{ name?: string }>;
        }>
      >('GET', `/repos/${owner}/${repo}/pulls?state=closed&sort=updated&direction=desc&per_page=50`);

      const cutoff = Date.parse(sinceIso);
      return (data ?? [])
        .filter((pr) => pr.merged_at !== null && Date.parse(pr.merged_at) >= cutoff)
        .map((pr) => ({
          ref: { owner, repo, number: pr.number },
          title: pr.title,
          body: pr.body ?? '',
          author: pr.user?.login ?? '',
          headBranch: pr.head?.ref ?? '',
          labels: (pr.labels ?? []).map((l) => l.name ?? '').filter(Boolean),
          mergedAt: pr.merged_at,
          linkedIssueRefs: [],
          url: pr.html_url,
        }));
    },

    async listOpenIssues(owner: string, repo: string): Promise<readonly OpenIssueRecord[]> {
      const { data } = await requestJson<readonly RawGitHubIssue[]>(
        'GET',
        `/repos/${owner}/${repo}/issues?state=open&per_page=100`,
      );

      return (data ?? [])
        .filter((item) => !item.pull_request)
        .map((item) => ({
          ref: { owner, repo, number: item.number },
          title: item.title,
          url: item.html_url,
          labels: (item.labels ?? []).map((l) => l.name ?? '').filter(Boolean),
          mergedLinkedPrAt: null,
          subIssueCount: item.sub_issues_summary?.total ?? 0,
          closedSubIssueCount: item.sub_issues_summary?.completed ?? 0,
        }));
    },
  };
}
