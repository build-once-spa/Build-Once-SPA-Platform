import { CONTENT_TYPE, HTTP_METHOD } from '@build-once-spa/contracts/http';
import { USER_AGENT } from '../httpDefaults.ts';
import type { TrackerFetchLike } from '../types/tracker.ts';

/** Normalized repository issue entry returned by `listAllRepoIssues`. */
export interface RawRepoIssue {
  readonly number: number;
  readonly state: string;
  readonly labels: readonly string[];
  readonly subTotal: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const parseRepoIssue = (raw: unknown): RawRepoIssue | null => {
  if (!isRecord(raw) || raw['pull_request'] !== undefined || typeof raw['number'] !== 'number') return null;
  const labels = Array.isArray(raw['labels'])
    ? raw['labels'].map((l) => (isRecord(l) && typeof l['name'] === 'string' ? l['name'] : '')).filter(Boolean)
    : [];
  const subSummary = isRecord(raw['sub_issues_summary']) ? raw['sub_issues_summary'] : undefined;
  return {
    number: raw['number'],
    state: typeof raw['state'] === 'string' ? raw['state'] : 'OPEN',
    labels,
    subTotal: subSummary && typeof subSummary['total'] === 'number' ? subSummary['total'] : 0,
  };
};

/** Lists all non-PR issues across up to 5 paginated REST pages. */
export const listAllRepoIssues = async (
  fetchImpl: TrackerFetchLike,
  apiBase: string,
  owner: string,
  repo: string,
  token: string | undefined,
  timeoutMs: number,
): Promise<readonly RawRepoIssue[]> => {
  const headers: Record<string, string> = {
    Accept: CONTENT_TYPE.GITHUB_JSON,
    'User-Agent': USER_AGENT,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const issues: RawRepoIssue[] = [];

  for (let page = 1; page <= 5; page += 1) {
    const url = `${apiBase}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues?state=all&per_page=100&page=${page}`;
    const res = await fetchImpl(url, {
      method: HTTP_METHOD.GET,
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`Failed to list issues for ${owner}/${repo} (HTTP ${res.status}).`);

    const raw: unknown = JSON.parse(await res.text());
    if (!Array.isArray(raw)) break;
    issues.push(...raw.map(parseRepoIssue).filter((i): i is RawRepoIssue => i !== null));
    if (raw.length < 100) break;
  }

  return issues;
};

/** Sends a REST mutation and returns the HTTP status code. */
export const boardRestCall = async (
  fetchImpl: TrackerFetchLike,
  url: string,
  method: string,
  token: string | undefined,
  timeoutMs: number,
  body?: unknown,
): Promise<number> => {
  const headers: Record<string, string> = {
    Accept: CONTENT_TYPE.GITHUB_JSON,
    'User-Agent': USER_AGENT,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(body !== undefined ? { 'Content-Type': CONTENT_TYPE.JSON } : {}),
  };
  const res = await fetchImpl(url, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  return res.status;
};
