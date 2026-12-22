import { DEFAULT_TICKET_SYNC_POLICY } from '../config/defaults.ts';
import type { ResolvedGovernanceConfig } from '../config/types.ts';
import { extractClosingTicketRefs } from '../pr/prGate.ts';
import type { DeliveryEvent } from './deliveryTypes.ts';
import { computeParentDeliveryRollup, rollupDeliveryStateToEvent } from './parentRollup.ts';
import type {
  TaskTrackerAdapter,
  WorkItemDeliveryBatchReport,
  WorkItemNode,
  WorkItemRef,
  WorkItemTransitionContext,
  WorkItemTransitionResult,
} from './taskTrackerTypes.ts';
import type { ParentSyncResult } from './types.ts';

const JIRA_KEY_PATTERN = /^([A-Z][A-Z0-9_]{1,15})-(\d+)$/;
const GITHUB_FULL_PATTERN = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)#(\d+)$/;
const LOCAL_NUM_PATTERN = /^#?(\d+)$/;

/** Formats a canonical `WorkItemRef` into its human-readable token (`owner/repo#42` or `PROJ-123`). */
export function formatWorkItemRef(ref: WorkItemRef): string {
  return ref.provider === 'jira' ? ref.key : `${ref.owner}/${ref.repo}#${ref.number}`;
}

/** Parses a Jira key (`PROJ-123`), GitHub slug (`owner/repo#42`), or local issue number (`#42`). */
export function parseWorkItemRef(
  raw: string,
  defaultRepo?: { readonly owner: string; readonly repo: string },
): WorkItemRef | null {
  const token = raw.trim();
  if (!token) return null;

  const jiraMatch = JIRA_KEY_PATTERN.exec(token);
  if (jiraMatch?.[1] && jiraMatch[2]) {
    const num = Number(jiraMatch[2]);
    if (!Number.isSafeInteger(num) || num <= 0) return null;
    return { provider: 'jira', key: `${jiraMatch[1]}-${num}`, projectKey: jiraMatch[1] };
  }

  const ghMatch = GITHUB_FULL_PATTERN.exec(token);
  if (ghMatch?.[1] && ghMatch[2] && ghMatch[3]) {
    const num = Number(ghMatch[3]);
    if (!Number.isSafeInteger(num) || num <= 0) return null;
    return { provider: 'github', owner: ghMatch[1], repo: ghMatch[2], number: num };
  }

  const localMatch = defaultRepo ? LOCAL_NUM_PATTERN.exec(token) : null;
  if (localMatch?.[1] && defaultRepo) {
    const num = Number(localMatch[1]);
    if (!Number.isSafeInteger(num) || num <= 0) return null;
    return { provider: 'github', owner: defaultRepo.owner, repo: defaultRepo.repo, number: num };
  }

  return null;
}

/** Extracts deduplicated `WorkItemRef` entries referenced by closing keywords in text. */
export function extractDeliveryWorkItemRefs(
  text: string,
  defaultRepo?: { readonly owner: string; readonly repo: string },
): WorkItemRef[] {
  const seen = new Set<string>();
  const refs: WorkItemRef[] = [];

  for (const token of extractClosingTicketRefs(text)) {
    const parsed = parseWorkItemRef(token, defaultRepo);
    if (!parsed) continue;
    const key = formatWorkItemRef(parsed);
    if (seen.has(key)) continue;
    seen.add(key);
    refs.push(parsed);
  }

  return refs;
}

/** Applies a Delivery FSM transition across work items and syncs boards when capability-enabled. */
export async function applyWorkItemDeliveryTransitions(
  adapter: TaskTrackerAdapter,
  refs: readonly WorkItemRef[],
  event: DeliveryEvent,
  context: WorkItemTransitionContext = {},
): Promise<WorkItemDeliveryBatchReport> {
  const dryRun = Boolean(context.dryRun);
  const results: WorkItemTransitionResult[] = [];

  for (const ref of refs) {
    const res = await adapter.transitionDeliveryState(ref, event, context);
    let syncedBoards = res.syncedBoards;

    if (!dryRun && context.syncBoards !== false && adapter.capabilities.boardSync) {
      syncedBoards = await adapter.syncBoardFields(ref, res.plan.nextState);
    }

    results.push({ ...res, syncedBoards });
  }

  return { ok: true, provider: adapter.provider, event, dryRun, results };
}

function renderWorkItemRollup(marker: string, children: readonly WorkItemNode[], allClosed: boolean): string {
  const closedCount = children.filter((c) => c.state === 'CLOSED').length;
  const header = allClosed
    ? `### ✅ All ${closedCount}/${children.length} Sub-Items Complete`
    : `### 🔄 Sub-Item Rollup Progress: **${closedCount}/${children.length}** Complete`;
  const rows = children.map((c) => `- ${c.state === 'CLOSED' ? '[x]' : '[ ]'} ${formatWorkItemRef(c.ref)} — ${c.title}`);

  return [marker, header, '', ...rows].join('\n');
}

/** Provider-agnostic parent Epic rollup using the 5-op `TaskTrackerAdapter` contract. */
export async function syncParentWorkItem(
  adapter: TaskTrackerAdapter,
  target: WorkItemRef,
  policy: ResolvedGovernanceConfig['ticketSync'] = DEFAULT_TICKET_SYNC_POLICY,
  dryRun = false,
): Promise<ParentSyncResult> {
  const hierarchy = await adapter.getWorkItemHierarchy(target);
  if (!hierarchy.parent) {
    return { ok: true, hasParent: false, closedCount: 0, totalCount: 0, closedParent: false, updatedComment: false, summary: `${formatWorkItemRef(target)} has no parent work item; nothing to sync.` };
  }

  const { parent } = hierarchy;
  const decision = computeParentDeliveryRollup(
    parent.children.map((c) => ({ state: c.state, deliveryState: c.deliveryState })),
  );
  const closedCount = decision.completedCount;
  const totalCount = decision.totalCount;
  const allClosed = decision.issueState === 'closed';
  const parentRefLabel = formatWorkItemRef(parent.ref);

  let updatedComment = false;
  if (policy.idempotentProgressComment && adapter.capabilities.idempotentComments && !dryRun) {
    const body = renderWorkItemRollup(policy.progressCommentMarker, parent.children, allClosed);
    await adapter.upsertIdempotentComment(parent.ref, policy.progressCommentMarker, body);
    updatedComment = true;
  }

  let closedParent = false;
  let syncedProjects: number | undefined;
  if (!dryRun && decision.deliveryState) {
    const shouldTransition =
      (decision.issueState === 'closed' && policy.autoCloseParent && parent.state !== 'CLOSED') ||
      parent.deliveryState !== decision.deliveryState;
    if (shouldTransition) {
      const event = rollupDeliveryStateToEvent(decision.deliveryState);
      await adapter.transitionDeliveryState(parent.ref, event, { commitSha: 'sub-items-rollup' });
      if (decision.issueState === 'closed') closedParent = true;
    }
    if (adapter.capabilities.boardSync) {
      syncedProjects = await adapter.syncBoardFields(parent.ref, decision.deliveryState);
    }
  }

  const summary = closedParent
    ? `Closed parent ${parentRefLabel} (${closedCount}/${totalCount} sub-items complete -> ${decision.boardColumn}).`
    : `Synced parent ${parentRefLabel} (${closedCount}/${totalCount} sub-items complete -> ${decision.boardColumn}${dryRun ? ', dry-run' : ''}).`;

  return {
    ok: true, hasParent: true, parentRef: parentRefLabel, closedCount, totalCount,
    closedParent, updatedComment, parentDeliveryState: decision.deliveryState, boardColumn: decision.boardColumn,
    ...(syncedProjects !== undefined ? { syncedProjects } : {}), summary,
  };
}
