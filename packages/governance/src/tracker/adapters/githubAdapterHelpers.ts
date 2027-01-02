import { CONTENT_TYPE } from '@build-once-spa/contracts/http';
import type {
  GitHubTokenProvider,
  IssueRef,
  PullRequestRecord,
  SubIssueNode,
  TrackerFetchLike,
} from '../types/tracker.ts';

/** Raw GitHub issue payload normalized from REST JSON. */
export interface RawGitHubIssue {
  readonly number: number;
  readonly title: string;
  readonly state: string;
  readonly html_url: string;
  readonly repository_url?: string;
  readonly pull_request?: unknown;
  readonly labels: readonly string[];
  readonly subTotal: number;
  readonly subCompleted: number;
}

export const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const strVal = (obj: Record<string, unknown>, key: string): string | undefined => {
  const v = obj[key];
  return typeof v === 'string' ? v : undefined;
};

const extractLabels = (raw: unknown): readonly string[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => (isRecord(entry) ? strVal(entry, 'name') ?? '' : ''))
    .filter(Boolean);
};

/** Parses an untrusted REST issue payload into a normalized `RawGitHubIssue`. */
export const parseRawGitHubIssue = (raw: unknown): RawGitHubIssue | null => {
  if (!isRecord(raw) || typeof raw['number'] !== 'number') return null;
  const summary = isRecord(raw['sub_issues_summary']) ? raw['sub_issues_summary'] : undefined;
  const repoUrl = strVal(raw, 'repository_url');

  return {
    number: raw['number'],
    title: strVal(raw, 'title') ?? '',
    state: strVal(raw, 'state') ?? 'OPEN',
    html_url: strVal(raw, 'html_url') ?? '',
    ...(repoUrl === undefined ? {} : { repository_url: repoUrl }),
    ...(raw['pull_request'] === undefined ? {} : { pull_request: raw['pull_request'] }),
    labels: extractLabels(raw['labels']),
    subTotal: typeof summary?.['total'] === 'number' ? summary['total'] : 0,
    subCompleted: typeof summary?.['completed'] === 'number' ? summary['completed'] : 0,
  };
};

/** Parses an untrusted REST pull-request payload into a `PullRequestRecord`. */
export const parseRawGitHubPull = (raw: unknown, fallbackRef: IssueRef): PullRequestRecord | null => {
  if (!isRecord(raw)) return null;
  const numberVal = typeof raw['number'] === 'number' ? raw['number'] : fallbackRef.number;
  const user = isRecord(raw['user']) ? raw['user'] : undefined;
  const head = isRecord(raw['head']) ? raw['head'] : undefined;
  const merged = raw['merged_at'];

  return {
    ref: { owner: fallbackRef.owner, repo: fallbackRef.repo, number: numberVal },
    title: strVal(raw, 'title') ?? '',
    body: strVal(raw, 'body') ?? '',
    author: user ? strVal(user, 'login') ?? '' : '',
    headBranch: head ? strVal(head, 'ref') ?? '' : '',
    labels: extractLabels(raw['labels']),
    mergedAt: typeof merged === 'string' ? merged : null,
    linkedIssueRefs: [],
    url: strVal(raw, 'html_url') ?? '',
  };
};

const parseRepoFromUrl = (repoUrl: string | undefined, fallback: IssueRef): { owner: string; repo: string } => {
  const match = repoUrl ? /\/repos\/([^/]+)\/([^/]+)$/.exec(repoUrl) : null;
  if (match && match[1] && match[2]) return { owner: match[1], repo: match[2] };
  return { owner: fallback.owner, repo: fallback.repo };
};

/** Converts a normalized `RawGitHubIssue` into a `SubIssueNode`. */
export const toSubIssueNode = (raw: RawGitHubIssue, fallback: IssueRef): SubIssueNode => {
  const { owner, repo } = parseRepoFromUrl(raw.repository_url, fallback);
  return {
    ref: { owner, repo, number: raw.number },
    title: raw.title,
    state: raw.state.toUpperCase() === 'CLOSED' ? 'CLOSED' : 'OPEN',
    url: raw.html_url,
    labels: raw.labels,
  };
};

/** Creates an authenticated REST JSON helper for GitHub repositories. */
export const createGitHubJsonRequester = (
  baseUrl: string,
  timeoutMs: number,
  fetchImpl: TrackerFetchLike,
  options: { readonly token?: string; readonly getToken?: GitHubTokenProvider },
): (method: string, endpointPath: string, body?: Record<string, unknown>) => Promise<{ status: number; data: unknown }> => {
  return async (method, endpointPath, body) => {
    const headers: Record<string, string> = {
      accept: CONTENT_TYPE.GITHUB_JSON,
      'x-github-api-version': '2022-11-28',
    };
    const repoMatch = /^\/repos\/([^/]+\/[^/]+)/.exec(endpointPath);
    const bearer = options.getToken && repoMatch?.[1] ? await options.getToken(repoMatch[1]) : options.token;

    if (bearer) headers['authorization'] = `Bearer ${bearer}`;
    if (body) headers['content-type'] = CONTENT_TYPE.JSON;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(`${baseUrl}${endpointPath}`, {
        method,
        headers,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: controller.signal,
      });
      const text = await res.text();
      if (res.status === 404) return { status: 404, data: null };
      if (!res.ok) throw new Error(`GitHub API ${method} ${endpointPath} failed (${res.status}): ${text.slice(0, 200)}`);
      const data: unknown = text ? JSON.parse(text) : null;
      return { status: res.status, data };
    } finally {
      clearTimeout(timer);
    }
  };
};
