import { GOVERNANCE_DEFAULTS } from '../governanceDefaults.ts';
import type {
  DeliveryEvent,
  DeliveryLabelSpec,
  DeliveryState,
  DeliveryTransitionInput,
  DeliveryTransitionPlan,
} from '../types/delivery.ts';
import {
  formatLiveVerifiedComment,
  formatMergeTerminalVerifiedComment,
  formatPendingTierComment,
  formatVerificationFailedComment,
} from './deliveryComments.ts';
import {
  DELIVERY_EVENTS,
  DELIVERY_LABEL_SPECS,
  DELIVERY_MODES,
  DELIVERY_STATES,
  VERIFICATION_STATUS,
} from './deliveryConstants.ts';
import { evaluateVerificationFloor } from './verificationLedger.ts';

export { DELIVERY_EVENTS, DELIVERY_LABEL_SPECS, DELIVERY_MODES, DELIVERY_STATES };
export type {
  DeliveryEvent,
  DeliveryLabelSpec,
  DeliveryState,
  DeliveryTransitionInput,
  DeliveryTransitionPlan,
};

/** Extracts deduplicated, ascending GitHub issue numbers from `Closes/Fixes/Resolves/Refs #N` text. */
export const extractDeliveryIssueNumbers = (text: string): number[] => {
  const matches = new Set<number>();
  const regex = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?|refs?)\s+#(\d+)\b/gi;

  for (const match of text.matchAll(regex)) {
    const parsed = Number(match[1]);
    if (Number.isSafeInteger(parsed) && parsed > 0) matches.add(parsed);
  }

  return [...matches].sort((a, b) => a - b);
};

/** Resolves the active `DeliveryState` label from an issue's label list, if any. */
export const resolveCurrentDeliveryState = (
  labels: readonly string[],
): DeliveryState | undefined => {
  return DELIVERY_STATES.find((state) => labels.includes(state));
};

/** Pure deterministic 5-state FSM transition planner enforcing single-state label exclusion and tiered floors. */
export const computeDeliveryTransition = (
  input: DeliveryTransitionInput,
): DeliveryTransitionPlan => {
  let verification = input.verificationEvaluation;
  let nextState: DeliveryState;
  let commentBody: string | undefined;

  if (input.event === 'pr-opened' || input.event === 'pr-sync' || input.event === 'pr-checks-running') {
    nextState =
      input.currentState === 'delivery:verification-failed'
        ? 'delivery:remediating'
        : 'delivery:pr-checks-running';
  } else if (input.event === 'ready-for-review') {
    nextState = 'delivery:ready-for-review';
  } else if (input.event === 'fix-pr-opened') {
    nextState = 'delivery:remediating';
  } else if (input.event === 'pr-merged') {
    if (input.autoVerifyOnMerge || input.deliveryMode === 'merge-terminal') {
      nextState = 'delivery:live-verified';
      commentBody = formatMergeTerminalVerifiedComment(input);
    } else {
      nextState = 'delivery:merged-pending-prod';
    }
  } else if (input.event === 'verification-failed') {
    nextState = 'delivery:verification-failed';
    commentBody = formatVerificationFailedComment(input);
  } else {
    const stage = input.verificationStage ?? 'post-prod';
    const floor = input.verificationFloor ?? 'agentic';
    const tier = input.verificationTier ?? 'agentic';
    const commitSha = input.commitSha ?? GOVERNANCE_DEFAULTS.unknownValue;

    verification =
      verification ??
      evaluateVerificationFloor(
        {
          entries: [{
            stage,
            tier,
            status: VERIFICATION_STATUS.PASS,
            commitSha,
            verifier: input.verifier ?? 'ci',
            recordedAt: '',
          }]
        },
        { stage, commitSha, floor },
      );

    if (stage === 'pre-prod') {
      nextState = input.currentState ?? 'delivery:in-progress';
    } else if (!verification.satisfied) {
      nextState = 'delivery:merged-pending-prod';
      commentBody = formatPendingTierComment(input, verification);
    } else {
      nextState = 'delivery:live-verified';
      commentBody = formatLiveVerifiedComment(input, input.verificationFloor || input.verificationEvaluation ? verification : undefined);
    }
  }

  const labelsToRemove = DELIVERY_STATES.filter((state) => state !== nextState);
  const reopenIssue = nextState !== 'delivery:live-verified' && Boolean(input.issueWasClosed);
  const closeIssue = nextState === 'delivery:live-verified' && !input.issueWasClosed;

  return {
    ...(input.currentState === undefined ? {} : { previousState: input.currentState }),
    nextState,
    labelToAdd: nextState,
    labelsToRemove,
    reopenIssue,
    closeIssue,
    ...(commentBody === undefined ? {} : { commentBody }),
    ...(verification === undefined ? {} : { verification }),
  };
};
