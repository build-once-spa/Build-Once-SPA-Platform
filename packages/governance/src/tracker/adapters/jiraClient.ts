import { CONTENT_TYPE } from '@build-once-spa/contracts/http';
import { resolveCurrentDeliveryState } from '../delivery/deliveryFsm.ts';
import type { KeyedWorkItemRef, WorkItemNode, WorkItemRef } from '../types/taskTracker.ts';
import type { TrackerFetchLike } from '../types/tracker.ts';
import { adfToText, isJiraClosedStatus, type JiraStatusShape } from './jiraAdf.ts';

/** Normalized Jira Cloud REST v3 issue payload. */
export interface RawJiraIssue {
  readonly key: string;
  readonly summary?: string;
  readonly status?: JiraStatusShape;
  readonly labels: readonly string[];
  readonly parentKey?: string;
  readonly subtasks: readonly RawJiraIssue[];
}

export const assertJiraRef = (ref: WorkItemRef): KeyedWorkItemRef => {
  if (ref.provider !== 'jira') throw new Error(`Jira adapter expects provider "jira", received "${ref.provider}".`);
  return ref;
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const parseJiraStatus = (raw: unknown): JiraStatusShape | undefined => {
  if (!isRecord(raw)) return undefined;
  const cat = isRecord(raw['statusCategory']) ? raw['statusCategory'] : undefined;
  const catKey = cat && typeof cat['key'] === 'string' ? cat['key'] : undefined;
  const name = typeof raw['name'] === 'string' ? raw['name'] : undefined;
  return {
    ...(name === undefined ? {} : { name }),
    ...(catKey === undefined ? {} : { statusCategory: { key: catKey } }),
  };
};

/** Parses an untrusted Jira issue JSON object into a normalized `RawJiraIssue`. */
export const parseRawJiraIssue = (raw: unknown): RawJiraIssue | null => {
  if (!isRecord(raw) || typeof raw['key'] !== 'string') return null;

  const fields = isRecord(raw['fields']) ? raw['fields'] : {};
  const parent = isRecord(fields['parent']) ? fields['parent'] : undefined;
  const parentKey = parent && typeof parent['key'] === 'string' ? parent['key'] : undefined;

  const labels = Array.isArray(fields['labels'])
    ? fields['labels'].filter((l): l is string => typeof l === 'string')
    : [];
  const subtasks = Array.isArray(fields['subtasks'])
    ? fields['subtasks'].map(parseRawJiraIssue).filter((s): s is RawJiraIssue => s !== null)
    : [];

  const summary = typeof fields['summary'] === 'string' ? fields['summary'] : undefined;
  const status = parseJiraStatus(fields['status']);

  return {
    key: raw['key'],
    ...(summary === undefined ? {} : { summary }),
    ...(status === undefined ? {} : { status }),
    labels,
    ...(parentKey === undefined ? {} : { parentKey }),
    subtasks,
  };
};

/** Converts a normalized `RawJiraIssue` into a `WorkItemNode`. */
export const toJiraNode = (raw: RawJiraIssue, baseUrl: string): WorkItemNode => {
  const deliveryState = resolveCurrentDeliveryState(raw.labels);
  return {
    ref: { provider: 'jira', key: raw.key, projectKey: raw.key.split('-')[0] ?? raw.key },
    title: raw.summary ?? raw.key,
    state: isJiraClosedStatus(raw.status) ? 'CLOSED' : 'OPEN',
    labels: raw.labels,
    ...(deliveryState === undefined ? {} : { deliveryState }),
    url: `${baseUrl}/browse/${raw.key}`,
  };
};

/** Extracts comment entries `(id, body)` from a Jira comment list response. */
export const parseJiraComments = (raw: unknown): readonly { readonly id: string; readonly body: string }[] => {
  if (!isRecord(raw) || !Array.isArray(raw['comments'])) return [];
  return raw['comments']
    .filter((c): c is Record<string, unknown> => isRecord(c) && typeof c['id'] === 'string')
    .map((c) => ({ id: String(c['id']), body: adfToText(c['body']) }));
};

/** Extracts Jira transition descriptors from a `/transitions` response. */
export const parseJiraTransitions = (raw: unknown): readonly { readonly id: string; readonly to?: JiraStatusShape }[] => {
  if (!isRecord(raw) || !Array.isArray(raw['transitions'])) return [];
  return raw['transitions']
    .filter((t): t is Record<string, unknown> => isRecord(t) && typeof t['id'] === 'string')
    .map((t) => {
      const to = parseJiraStatus(t['to']);
      return { id: String(t['id']), ...(to === undefined ? {} : { to }) };
    });
};

/** Extracts issue items from a Jira `/search/jql` response. */
export const parseJiraSearchIssues = (raw: unknown): readonly RawJiraIssue[] => {
  if (!isRecord(raw) || !Array.isArray(raw['issues'])) return [];
  return raw['issues'].map(parseRawJiraIssue).filter((i): i is RawJiraIssue => i !== null);
};

/** Creates an authenticated Jira Cloud REST v3 request helper. */
export const createJiraRequester = (
  baseUrl: string,
  authHeader: string | undefined,
  timeoutMs: number,
  fetchImpl: TrackerFetchLike,
): (method: string, endpointPath: string, body?: Record<string, unknown>) => Promise<unknown> => {
  return async (method, endpointPath, body) => {
    const headers: Record<string, string> = { Accept: CONTENT_TYPE.JSON };
    if (authHeader) headers['Authorization'] = authHeader;
    if (body) headers['Content-Type'] = CONTENT_TYPE.JSON;

    const res = await fetchImpl(`${baseUrl}${endpointPath}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`Jira API ${method} ${endpointPath} failed (${res.status}): ${text.slice(0, 200)}`);

    const parsed: unknown = text ? JSON.parse(text) : null;
    return parsed;
  };
};
