import { CONTENT_TYPE, HTTP_METHOD } from '@build-once-spa/contracts/http';
import { USER_AGENT } from '../httpDefaults.ts';
import { createGitHubTrackerAdapter } from '../adapters/githubAdapter.ts';
import { syncParentIssue } from '../audit/syncParentIssue.ts';
import type { ApplyDeliveryTransitionOptions, DeliveryTransitionPlan } from '../types/delivery.ts';
import type { ParentSyncResult, TrackerFetchLike } from '../types/tracker.ts';
import { DELIVERY_LABEL_SPECS } from './deliveryConstants.ts';
import type { LedgerCommentEntry } from './ledgerSync.ts';

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

/** Performs an authenticated GitHub REST call and parses JSON as `unknown`. */
export const githubRequest = async (
  fetchImpl: TrackerFetchLike,
  url: string,
  method: string,
  token: string | undefined,
  timeoutMs: number,
  body?: unknown,
): Promise<{ status: number; json: unknown }> => {
  const headers: Record<string, string> = {
    Accept: CONTENT_TYPE.GITHUB_JSON,
    'User-Agent': USER_AGENT,
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = CONTENT_TYPE.JSON;

  const res = await fetchImpl(url, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  const json: unknown = text ? JSON.parse(text) : {};

  return { status: res.status, json };
};

/** Parses issue state and label names from an untrusted GitHub issue response. */
export const parseGithubIssueMeta = (raw: unknown): { readonly state?: string; readonly labelNames: readonly string[] } => {
  if (!isRecord(raw)) return { labelNames: [] };
  const state = typeof raw['state'] === 'string' ? raw['state'] : undefined;
  const rawLabels = Array.isArray(raw['labels']) ? raw['labels'] : [];
  const labelNames = rawLabels.map((entry) => {
    if (typeof entry === 'string') return entry;
    if (isRecord(entry) && typeof entry['name'] === 'string') return entry['name'];
    return '';
  });
  return { ...(state === undefined ? {} : { state }), labelNames };
};

/** Parses comment `(id, body)` tuples from an untrusted GitHub comments array. */
export const parseGithubComments = (raw: unknown): readonly LedgerCommentEntry[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isRecord)
    .map((c) => ({
      id: typeof c['id'] === 'number' || typeof c['id'] === 'string' ? String(c['id']) : '',
      body: typeof c['body'] === 'string' ? c['body'] : '',
    }));
};

/** Ensures a `delivery:*` label exists on the repository before applying it. */
export const ensureDeliveryLabel = async (
  fetchImpl: TrackerFetchLike,
  base: string,
  token: string | undefined,
  timeoutMs: number,
  labelName: DeliveryTransitionPlan['labelToAdd'],
): Promise<void> => {
  const spec = DELIVERY_LABEL_SPECS[labelName];
  const res = await githubRequest(fetchImpl, `${base}/labels`, HTTP_METHOD.POST, token, timeoutMs, spec);
  if (res.status !== 201 && res.status !== 422) {
    throw new Error(`Failed to ensure label "${labelName}" (HTTP ${res.status}).`);
  }
};

/** Cascades parent Epic rollups across affected issues without duplicating parent syncs. */
export const cascadeParentRollupsForIssues = async (
  options: ApplyDeliveryTransitionOptions,
  issueNumbers: readonly number[],
  apiBase: string,
  timeoutMs: number,
  fetchImpl: TrackerFetchLike,
): Promise<ParentSyncResult[]> => {
  const adapter = createGitHubTrackerAdapter({
    ...(options.token === undefined ? {} : { token: options.token }),
    ...(options.getToken === undefined ? {} : { getToken: options.getToken }),
    apiBaseUrl: apiBase,
    ...(options.graphqlUrl === undefined ? {} : { graphqlUrl: options.graphqlUrl }),
    timeoutMs,
    fetchImpl,
  });

  const mutationAuth = {
    ...(options.token === undefined ? {} : { token: options.token }),
    ...(options.fallbackToken === undefined ? {} : { fallbackToken: options.fallbackToken }),
    ...(options.extraProjectIds === undefined ? {} : { extraProjectIds: options.extraProjectIds }),
    ...(options.getToken === undefined ? {} : { getToken: options.getToken }),
    apiBaseUrl: apiBase,
    ...(options.graphqlUrl === undefined ? {} : { graphqlUrl: options.graphqlUrl }),
    timeoutMs,
    fetchImpl,
  };

  const seenParents = new Set<string>();
  const syncedParents: ParentSyncResult[] = [];

  for (const issueNumber of issueNumbers) {
    try {
      const hier = await adapter.getIssueHierarchy({
        owner: options.owner,
        repo: options.repo,
        number: issueNumber,
      });
      if (!hier.parent) continue;
      const pKey = `${hier.parent.ref.owner}/${hier.parent.ref.repo}#${hier.parent.ref.number}`;
      if (seenParents.has(pKey)) continue;
      seenParents.add(pKey);
      syncedParents.push(await syncParentIssue(adapter, hier.parent.ref, undefined, false, mutationAuth));
    } catch (err) {
      void err;
    }
  }

  return syncedParents;
};
