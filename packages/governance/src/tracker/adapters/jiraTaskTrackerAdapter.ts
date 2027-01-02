import { HTTP_METHOD } from '@build-once-spa/contracts/http';
import type {
  DriftCandidateSet,
  TaskTrackerAdapter,
  WorkItemHierarchy,
  WorkItemRef,
  WorkItemTransitionContext,
  WorkItemTransitionResult,
} from '../types/taskTracker.ts';
import { HTTP_DEFAULTS } from '../httpDefaults.ts';
import type { TrackerFetchLike } from '../types/tracker.ts';
import { isJiraClosedStatus, textToAdf } from './jiraAdf.ts';
import {
  assertJiraRef,
  createJiraRequester,
  parseJiraComments,
  parseJiraSearchIssues,
  parseRawJiraIssue,
  toJiraNode,
} from './jiraClient.ts';
import { executeJiraDeliveryTransition } from './jiraOperations.ts';

/** Configuration options for `createJiraTaskTrackerAdapter` (Jira Cloud REST API v3). */
export interface JiraTaskTrackerAdapterOptions {
  readonly baseUrl: string;
  readonly email?: string;
  readonly apiToken?: string;
  readonly bearerToken?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
}

/** Creates a Jira Cloud REST v3 implementation of the 5-operation `TaskTrackerAdapter`. */
export const createJiraTaskTrackerAdapter = (options: JiraTaskTrackerAdapterOptions): TaskTrackerAdapter => {
  const baseUrl = options.baseUrl.replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? HTTP_DEFAULTS.timeoutMs;
  const fetchImpl: TrackerFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));
  const authHeader = options.bearerToken
    ? `Bearer ${options.bearerToken}`
    : options.email && options.apiToken
      ? `Basic ${Buffer.from(`${options.email}:${options.apiToken}`).toString('base64')}`
      : undefined;

  const jiraRequest = createJiraRequester(baseUrl, authHeader, timeoutMs, fetchImpl);

  return {
    provider: 'jira',
    capabilities: { hierarchy: true, boardSync: false, idempotentComments: true },

    async getWorkItemHierarchy(ref: WorkItemRef): Promise<WorkItemHierarchy> {
      const jiraRef = assertJiraRef(ref);
      const raw = parseRawJiraIssue(
        await jiraRequest(HTTP_METHOD.GET, `/rest/api/3/issue/${encodeURIComponent(jiraRef.key)}?fields=summary,status,labels,parent,subtasks`),
      );
      if (!raw) throw new Error(`Jira issue ${jiraRef.key} not found.`);

      if (!raw.parentKey) return { item: toJiraNode(raw, baseUrl), parent: null };

      const parentRaw = parseRawJiraIssue(
        await jiraRequest(HTTP_METHOD.GET, `/rest/api/3/issue/${encodeURIComponent(raw.parentKey)}?fields=summary,status,labels,subtasks`),
      );
      const parentNode = parentRaw ? toJiraNode(parentRaw, baseUrl) : null;
      const children = (parentRaw?.subtasks ?? []).map((sub) => toJiraNode(sub, baseUrl));
      return { item: toJiraNode(raw, baseUrl), parent: parentNode ? { ...parentNode, children } : null };
    },

    async transitionDeliveryState(ref: WorkItemRef, event, context: WorkItemTransitionContext = {}): Promise<WorkItemTransitionResult> {
      return executeJiraDeliveryTransition(jiraRequest, ref, event, context);
    },

    async upsertIdempotentComment(ref: WorkItemRef, marker: string, body: string): Promise<void> {
      const key = encodeURIComponent(assertJiraRef(ref).key);
      const comments = parseJiraComments(await jiraRequest(HTTP_METHOD.GET, `/rest/api/3/issue/${key}/comment`));
      const existing = comments.find((c) => c.body.includes(marker));

      if (existing) {
        await jiraRequest(HTTP_METHOD.PUT, `/rest/api/3/issue/${key}/comment/${encodeURIComponent(existing.id)}`, { body: textToAdf(body) });
        return;
      }

      await jiraRequest(HTTP_METHOD.POST, `/rest/api/3/issue/${key}/comment`, { body: textToAdf(body) });
    },

    async syncBoardFields(): Promise<number> { return 0; },

    async listDriftCandidates(scope: string, sinceIso: string): Promise<DriftCandidateSet> {
      const safeScope = scope.replace(/[^A-Z0-9_]/gi, '');
      const issues = parseJiraSearchIssues(
        await jiraRequest(HTTP_METHOD.POST, '/rest/api/3/search/jql', {
          jql: `project = "${safeScope}" AND statusCategory != Done`,
          fields: ['summary', 'status', 'labels', 'subtasks'],
        }),
      );

      const openItems = issues.map((issue) => {
        const node = toJiraNode(issue, baseUrl);
        return {
          ref: node.ref,
          title: node.title,
          url: node.url,
          labels: node.labels,
          childCount: issue.subtasks.length,
          closedChildCount: issue.subtasks.filter((s) => isJiraClosedStatus(s.status)).length,
          mergedChangesetAt: null,
        };
      });

      return { scope: safeScope, sinceIso, openItems };
    },
  };
};
