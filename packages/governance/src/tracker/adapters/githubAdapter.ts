import { HTTP_METHOD } from '@build-once-spa/contracts/http';
import { DEFAULT_TICKET_SYNC_POLICY } from '#config/defaults/governanceDefaults.ts';
import type {
  GitHubTokenProvider,
  IssueHierarchyRecord,
  IssueRef,
  IssueTrackerAdapter,
  OpenIssueRecord,
  PullRequestRecord,
  TrackerFetchLike,
} from '../types/tracker.ts';
import {
  createGitHubJsonRequester,
  isRecord,
  parseRawGitHubIssue,
  parseRawGitHubPull,
  toSubIssueNode,
  type RawGitHubIssue,
} from './githubAdapterHelpers.ts';

/** Configuration options for `createGitHubTrackerAdapter` supporting GitHub.com and GHES. */
export interface GitHubTrackerAdapterOptions {
  readonly token?: string;
  readonly getToken?: GitHubTokenProvider;
  readonly apiBaseUrl?: string;
  readonly graphqlUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
}

const parseIssueList = (raw: unknown): RawGitHubIssue[] => {
  if (!Array.isArray(raw)) return [];
  return raw.map(parseRawGitHubIssue).filter((item): item is RawGitHubIssue => item !== null);
};

/**
 * Creates a GitHub REST + GraphQL implementation of `IssueTrackerAdapter`.
 * @deprecated Use `createGitHubTaskTrackerAdapter` (sunset in `@build-once-spa/governance@0.2.0`).
 */
export const createGitHubTrackerAdapter = (
  options: GitHubTrackerAdapterOptions = {},
): IssueTrackerAdapter => {
  const baseUrl = (options.apiBaseUrl ?? DEFAULT_TICKET_SYNC_POLICY.apiBaseUrl).replace(/\/$/, '');
  const timeoutMs = options.timeoutMs ?? DEFAULT_TICKET_SYNC_POLICY.timeoutMs;
  const fetchImpl: TrackerFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));
  const requestJson = createGitHubJsonRequester(baseUrl, timeoutMs, fetchImpl, options);

  return {
    async getPullRequest(ref: IssueRef): Promise<PullRequestRecord> {
      const { data } = await requestJson(HTTP_METHOD.GET, `/repos/${ref.owner}/${ref.repo}/pulls/${ref.number}`);
      const pr = parseRawGitHubPull(data, ref);
      if (!pr) throw new Error(`PR ${ref.owner}/${ref.repo}#${ref.number} not found.`);
      return pr;
    },

    async getIssueHierarchy(ref: IssueRef): Promise<IssueHierarchyRecord> {
      const issueRes = await requestJson(HTTP_METHOD.GET, `/repos/${ref.owner}/${ref.repo}/issues/${ref.number}`);
      const issue = parseRawGitHubIssue(issueRes.data);
      if (!issue) throw new Error(`Issue ${ref.owner}/${ref.repo}#${ref.number} not found.`);

      const parentRes = await requestJson(HTTP_METHOD.GET, `/repos/${ref.owner}/${ref.repo}/issues/${ref.number}/parent`);
      const parentRaw = parseRawGitHubIssue(parentRes.data);
      if (!parentRaw) {
        if (issue.subTotal <= 0) return { issue: toSubIssueNode(issue, ref), parent: null };
        const directRes = await requestJson(HTTP_METHOD.GET, `/repos/${ref.owner}/${ref.repo}/issues/${ref.number}/sub_issues?per_page=100`);
        const directSubs = parseIssueList(directRes.data).map((item) => toSubIssueNode(item, ref));
        const selfNode = toSubIssueNode(issue, ref);
        return { issue: selfNode, parent: directSubs.length > 0 ? { ...selfNode, subIssues: directSubs } : null };
      }

      const parentNode = toSubIssueNode(parentRaw, ref);
      const siblingsRes = await requestJson(
        HTTP_METHOD.GET,
        `/repos/${parentNode.ref.owner}/${parentNode.ref.repo}/issues/${parentNode.ref.number}/sub_issues?per_page=100`,
      );
      const subIssues = parseIssueList(siblingsRes.data).map((item) => toSubIssueNode(item, parentNode.ref));
      return { issue: toSubIssueNode(issue, ref), parent: { ...parentNode, subIssues } };
    },

    async updateIssueState(ref: IssueRef, state: 'open' | 'closed'): Promise<void> {
      await requestJson(HTTP_METHOD.PATCH, `/repos/${ref.owner}/${ref.repo}/issues/${ref.number}`, { state });
    },

    async upsertMarkedComment(ref: IssueRef, marker: string, body: string): Promise<void> {
      const listRes = await requestJson(HTTP_METHOD.GET, `/repos/${ref.owner}/${ref.repo}/issues/${ref.number}/comments?per_page=100`);
      const comments = Array.isArray(listRes.data) ? listRes.data : [];
      const existing = comments.find((c) => isRecord(c) && typeof c['id'] === 'number' && typeof c['body'] === 'string' && c['body'].includes(marker));

      if (isRecord(existing) && typeof existing['id'] === 'number') {
        await requestJson(HTTP_METHOD.PATCH, `/repos/${ref.owner}/${ref.repo}/issues/comments/${existing['id']}`, { body });
        return;
      }

      await requestJson(HTTP_METHOD.POST, `/repos/${ref.owner}/${ref.repo}/issues/${ref.number}/comments`, { body });
    },

    async listRecentMergedPrs(owner: string, repo: string, sinceIso: string): Promise<readonly PullRequestRecord[]> {
      const { data } = await requestJson(
        HTTP_METHOD.GET,
        `/repos/${owner}/${repo}/pulls?state=closed&sort=updated&direction=desc&per_page=50`,
      );

      const cutoff = Date.parse(sinceIso);
      const list = Array.isArray(data) ? data : [];
      return list
        .map((item) => parseRawGitHubPull(item, { owner, repo, number: 0 }))
        .filter((pr): pr is PullRequestRecord => pr !== null && pr.mergedAt !== null && Date.parse(pr.mergedAt) >= cutoff);
    },

    async listOpenIssues(owner: string, repo: string): Promise<readonly OpenIssueRecord[]> {
      const { data } = await requestJson(HTTP_METHOD.GET, `/repos/${owner}/${repo}/issues?state=open&per_page=100`);
      return parseIssueList(data)
        .filter((item) => !item.pull_request)
        .map((item) => ({
          ref: { owner, repo, number: item.number },
          title: item.title,
          url: item.html_url,
          labels: item.labels,
          mergedLinkedPrAt: null,
          subIssueCount: item.subTotal,
          closedSubIssueCount: item.subCompleted,
        }));
    },
  };
};
