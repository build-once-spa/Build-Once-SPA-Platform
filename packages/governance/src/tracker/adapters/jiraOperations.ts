import { HTTP_METHOD } from '@build-once-spa/contracts/http';
import { computeDeliveryTransition, resolveCurrentDeliveryState } from '../delivery/deliveryFsm.ts';
import { isTieredLedgerActive, resolveVerificationLedgerUpdate } from '../delivery/ledgerSync.ts';
import type { DeliveryEvent } from '../types/delivery.ts';
import type { WorkItemRef, WorkItemTransitionContext, WorkItemTransitionResult } from '../types/taskTracker.ts';
import { isJiraClosedStatus, textToAdf } from './jiraAdf.ts';
import {
  assertJiraRef,
  parseJiraComments,
  parseJiraTransitions,
  parseRawJiraIssue,
} from './jiraClient.ts';

/** Function performing authenticated Jira Cloud REST v3 HTTP requests. */
export type JiraRequester = (method: string, apiPath: string, body?: Record<string, unknown>) => Promise<unknown>;

/** Transitions a Jira work item's delivery label, workflow state, and verification ledger comment. */
export const executeJiraDeliveryTransition = async (
  jiraRequest: JiraRequester,
  ref: WorkItemRef,
  event: DeliveryEvent,
  context: WorkItemTransitionContext,
): Promise<WorkItemTransitionResult> => {
  const jiraRef = assertJiraRef(ref);
  const key = encodeURIComponent(jiraRef.key);
  const raw = parseRawJiraIssue(await jiraRequest(HTTP_METHOD.GET, `/rest/api/3/issue/${key}?fields=summary,status,labels`));
  if (!raw) throw new Error(`Jira issue ${jiraRef.key} not found.`);

  const ledgerUpdate = isTieredLedgerActive(event, context)
    ? await resolveVerificationLedgerUpdate(event, context, async () =>
      parseJiraComments(await jiraRequest(HTTP_METHOD.GET, `/rest/api/3/issue/${key}/comment`)),
    )
    : undefined;
  const currentState = resolveCurrentDeliveryState(raw.labels);
  const plan = computeDeliveryTransition({
    ...(currentState === undefined ? {} : { currentState }),
    event,
    issueWasClosed: isJiraClosedStatus(raw.status),
    ...(context.commitSha === undefined ? {} : { commitSha: context.commitSha }),
    ...(context.runUrl === undefined ? {} : { runUrl: context.runUrl }),
    ...(context.liveUrl === undefined ? {} : { liveUrl: context.liveUrl }),
    ...(context.packageSpec === undefined ? {} : { packageSpec: context.packageSpec }),
    ...(context.failureReason === undefined ? {} : { failureReason: context.failureReason }),
    ...(context.verificationTier === undefined ? {} : { verificationTier: context.verificationTier }),
    ...(context.verificationStage === undefined ? {} : { verificationStage: context.verificationStage }),
    ...(context.verifier === undefined ? {} : { verifier: context.verifier }),
    ...(context.verificationFloor === undefined ? {} : { verificationFloor: context.verificationFloor }),
    ...(context.deliveryMode === undefined ? {} : { deliveryMode: context.deliveryMode }),
    ...(context.autoVerifyOnMerge === undefined ? {} : { autoVerifyOnMerge: context.autoVerifyOnMerge }),
    ...(ledgerUpdate === undefined ? {} : { verificationEvaluation: ledgerUpdate.evaluation }),
  });

  if (!context.dryRun) {
    const nextLabels = [...raw.labels.filter((l) => !plan.labelsToRemove.some((r) => r === l) && l !== plan.labelToAdd), plan.labelToAdd];
    await jiraRequest(HTTP_METHOD.PUT, `/rest/api/3/issue/${key}`, { fields: { labels: nextLabels } });

    if (plan.closeIssue || plan.reopenIssue) {
      const transitions = parseJiraTransitions(await jiraRequest(HTTP_METHOD.GET, `/rest/api/3/issue/${key}/transitions`));
      const target = transitions.find((t) => (plan.closeIssue ? isJiraClosedStatus(t.to) : !isJiraClosedStatus(t.to)));
      if (target) await jiraRequest(HTTP_METHOD.POST, `/rest/api/3/issue/${key}/transitions`, { transition: { id: target.id } });
    }

    if (ledgerUpdate) {
      const targetPath = ledgerUpdate.existingCommentId
        ? `/rest/api/3/issue/${key}/comment/${encodeURIComponent(ledgerUpdate.existingCommentId)}`
        : `/rest/api/3/issue/${key}/comment`;
      await jiraRequest(ledgerUpdate.existingCommentId ? HTTP_METHOD.PUT : HTTP_METHOD.POST, targetPath, { body: textToAdf(ledgerUpdate.commentBody) });
    } else if (plan.commentBody) {
      await jiraRequest(HTTP_METHOD.POST, `/rest/api/3/issue/${key}/comment`, { body: textToAdf(plan.commentBody) });
    }
  }

  return {
    ref: jiraRef,
    plan,
    mutated: !context.dryRun,
    syncedBoards: 0,
    ...(ledgerUpdate ? { verification: ledgerUpdate.evaluation } : {}),
  };
};
