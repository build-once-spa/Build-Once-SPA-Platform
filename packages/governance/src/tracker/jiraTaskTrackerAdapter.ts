import { computeDeliveryTransition, resolveCurrentDeliveryState } from './deliveryFsm.ts';
import { adfToText, isJiraClosedStatus, textToAdf } from './jiraAdf.ts';
import type { JiraStatusShape } from './jiraAdf.ts';
import { isTieredLedgerActive, resolveVerificationLedgerUpdate } from './ledgerSync.ts';
import type {
  DriftCandidateSet, KeyedWorkItemRef, TaskTrackerAdapter, WorkItemHierarchy,
  WorkItemNode, WorkItemRef, WorkItemTransitionContext, WorkItemTransitionResult,
} from './taskTrackerTypes.ts';
import type { TrackerFetchLike } from './types.ts';

/** Configuration options for `createJiraTaskTrackerAdapter` (Jira Cloud REST API v3). */
export interface JiraTaskTrackerAdapterOptions {
  readonly baseUrl: string;
  readonly email?: string;
  readonly apiToken?: string;
  readonly bearerToken?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
}

interface RawJiraIssue {
  readonly key: string;
  readonly fields?: {
    readonly summary?: string;
    readonly status?: JiraStatusShape;
    readonly labels?: readonly string[];
    readonly parent?: { readonly key?: string };
    readonly subtasks?: readonly RawJiraIssue[];
  };
}

function assertJiraRef(ref: WorkItemRef): KeyedWorkItemRef {
  if (ref.provider !== 'jira') throw new Error(`Jira adapter expects provider "jira", received "${ref.provider}".`);
  return ref;
}

function toJiraNode(raw: RawJiraIssue, baseUrl: string): WorkItemNode {
  const labels = raw.fields?.labels ?? [];
  return {
    ref: { provider: 'jira', key: raw.key, projectKey: raw.key.split('-')[0] ?? raw.key },
    title: raw.fields?.summary ?? raw.key, state: isJiraClosedStatus(raw.fields?.status) ? 'CLOSED' : 'OPEN',
    labels, deliveryState: resolveCurrentDeliveryState(labels), url: `${baseUrl}/browse/${raw.key}`,
  };
}

/** Creates a Jira Cloud REST v3 implementation of the 5-operation `TaskTrackerAdapter`. */
export function createJiraTaskTrackerAdapter(options: JiraTaskTrackerAdapterOptions): TaskTrackerAdapter {
  const baseUrl = options.baseUrl.replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? 10000;
  const fetchImpl: TrackerFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));
  const authHeader = options.bearerToken
    ? `Bearer ${options.bearerToken}`
    : options.email && options.apiToken
      ? `Basic ${Buffer.from(`${options.email}:${options.apiToken}`).toString('base64')}`
      : undefined;

  async function jiraRequest<T>(method: string, endpointPath: string, body?: Record<string, unknown>): Promise<T | null> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (authHeader) headers.Authorization = authHeader;
    if (body) headers['Content-Type'] = 'application/json';

    const res = await fetchImpl(`${baseUrl}${endpointPath}`, {
      method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`Jira API ${method} ${endpointPath} failed (${res.status}): ${text.slice(0, 200)}`);

    return text ? (JSON.parse(text) as T) : null;
  }

  return {
    provider: 'jira',
    capabilities: { hierarchy: true, boardSync: false, idempotentComments: true },

    async getWorkItemHierarchy(ref: WorkItemRef): Promise<WorkItemHierarchy> {
      const jiraRef = assertJiraRef(ref);
      const raw = await jiraRequest<RawJiraIssue>('GET', `/rest/api/3/issue/${encodeURIComponent(jiraRef.key)}?fields=summary,status,labels,parent,subtasks`);
      if (!raw) throw new Error(`Jira issue ${jiraRef.key} not found.`);

      const parentKey = raw.fields?.parent?.key;
      if (!parentKey) return { item: toJiraNode(raw, baseUrl), parent: null };

      const parentRaw = await jiraRequest<RawJiraIssue>('GET', `/rest/api/3/issue/${encodeURIComponent(parentKey)}?fields=summary,status,labels,subtasks`);
      const parentNode = parentRaw ? toJiraNode(parentRaw, baseUrl) : null;
      const children = (parentRaw?.fields?.subtasks ?? []).map((sub) => toJiraNode(sub, baseUrl));
      return { item: toJiraNode(raw, baseUrl), parent: parentNode ? { ...parentNode, children } : null };
    },

    async transitionDeliveryState(ref: WorkItemRef, event, context: WorkItemTransitionContext = {}): Promise<WorkItemTransitionResult> {
      const jiraRef = assertJiraRef(ref);
      const key = encodeURIComponent(jiraRef.key);
      const raw = await jiraRequest<RawJiraIssue>('GET', `/rest/api/3/issue/${key}?fields=summary,status,labels`);
      if (!raw) throw new Error(`Jira issue ${jiraRef.key} not found.`);

      const labels = raw.fields?.labels ?? [];
      const ledgerUpdate = isTieredLedgerActive(event, context)
        ? await resolveVerificationLedgerUpdate(event, context, async () => {
            const list = await jiraRequest<{ readonly comments?: ReadonlyArray<{ readonly id: string; readonly body?: unknown }> }>('GET', `/rest/api/3/issue/${key}/comment`);
            return (list?.comments ?? []).map((c) => ({ id: c.id, body: adfToText(c.body) }));
          })
        : undefined;
      const plan = computeDeliveryTransition({
        currentState: resolveCurrentDeliveryState(labels), event, issueWasClosed: isJiraClosedStatus(raw.fields?.status),
        commitSha: context.commitSha, runUrl: context.runUrl, liveUrl: context.liveUrl,
        packageSpec: context.packageSpec, failureReason: context.failureReason,
        verificationTier: context.verificationTier, verificationStage: context.verificationStage,
        verifier: context.verifier, verificationFloor: context.verificationFloor, verificationEvaluation: ledgerUpdate?.evaluation,
      });

      if (!context.dryRun) {
        const nextLabels = [...labels.filter((l) => !plan.labelsToRemove.includes(l as typeof plan.labelToAdd) && l !== plan.labelToAdd), plan.labelToAdd];
        await jiraRequest('PUT', `/rest/api/3/issue/${key}`, { fields: { labels: nextLabels } });

        if (plan.closeIssue || plan.reopenIssue) {
          const trans = await jiraRequest<{ readonly transitions?: ReadonlyArray<{ readonly id: string; readonly to?: JiraStatusShape }> }>('GET', `/rest/api/3/issue/${key}/transitions`);
          const target = (trans?.transitions ?? []).find((t) => (plan.closeIssue ? isJiraClosedStatus(t.to) : !isJiraClosedStatus(t.to)));
          if (target) await jiraRequest('POST', `/rest/api/3/issue/${key}/transitions`, { transition: { id: target.id } });
        }

        if (ledgerUpdate) {
          const targetPath = ledgerUpdate.existingCommentId
            ? `/rest/api/3/issue/${key}/comment/${encodeURIComponent(ledgerUpdate.existingCommentId)}`
            : `/rest/api/3/issue/${key}/comment`;
          await jiraRequest(ledgerUpdate.existingCommentId ? 'PUT' : 'POST', targetPath, { body: textToAdf(ledgerUpdate.commentBody) });
        } else if (plan.commentBody) {
          await jiraRequest('POST', `/rest/api/3/issue/${key}/comment`, { body: textToAdf(plan.commentBody) });
        }
      }

      return { ref: jiraRef, plan, mutated: !context.dryRun, syncedBoards: 0, ...(ledgerUpdate ? { verification: ledgerUpdate.evaluation } : {}) };
    },

    async upsertIdempotentComment(ref: WorkItemRef, marker: string, body: string): Promise<void> {
      const key = encodeURIComponent(assertJiraRef(ref).key);
      const list = await jiraRequest<{ readonly comments?: ReadonlyArray<{ readonly id: string; readonly body?: unknown }> }>('GET', `/rest/api/3/issue/${key}/comment`);
      const existing = (list?.comments ?? []).find((c) => adfToText(c.body).includes(marker));

      if (existing) {
        await jiraRequest('PUT', `/rest/api/3/issue/${key}/comment/${encodeURIComponent(existing.id)}`, { body: textToAdf(body) });
        return;
      }

      await jiraRequest('POST', `/rest/api/3/issue/${key}/comment`, { body: textToAdf(body) });
    },

    async syncBoardFields(): Promise<number> { return 0; },

    async listDriftCandidates(scope: string, sinceIso: string): Promise<DriftCandidateSet> {
      const safeScope = scope.replace(/[^A-Z0-9_]/gi, '');
      const res = await jiraRequest<{ readonly issues?: readonly RawJiraIssue[] }>('POST', '/rest/api/3/search/jql', {
        jql: `project = "${safeScope}" AND statusCategory != Done`, fields: ['summary', 'status', 'labels', 'subtasks'],
      });

      const openItems = (res?.issues ?? []).map((issue) => {
        const subs = issue.fields?.subtasks ?? [];
        const node = toJiraNode(issue, baseUrl);
        return {
          ref: node.ref, title: node.title, url: node.url, labels: node.labels,
          childCount: subs.length, closedChildCount: subs.filter((s) => isJiraClosedStatus(s.fields?.status)).length, mergedChangesetAt: null,
        };
      });

      return { scope: safeScope, sinceIso, openItems };
    },
  };
}
