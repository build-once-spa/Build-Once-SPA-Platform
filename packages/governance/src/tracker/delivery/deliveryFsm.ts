import { GOVERNANCE_DEFAULTS } from '../governanceDefaults.ts';
import type {
  DeliveryEvent,
  DeliveryLabelSpec,
  DeliveryState,
  DeliveryTransitionInput,
  DeliveryTransitionPlan,
} from '../types/delivery.ts';
import type { VerificationFloorEvaluation } from '../types/verification.ts';
import {
  formatLiveVerifiedComment,
  formatMergeTerminalVerifiedComment,
  formatPendingTierComment,
  formatVerificationFailedComment,
} from './deliveryComments.ts';
import {
  DELIVERY_EVENT,
  DELIVERY_EVENTS,
  DELIVERY_LABEL_SPECS,
  DELIVERY_MODES,
  DELIVERY_STATE,
  DELIVERY_STATES,
  VERIFICATION_FLOOR,
  VERIFICATION_STATUS,
  VERIFICATION_TIER,
  isDeliveryEvent,
  isDeliveryState,
} from './deliveryConstants.ts';
import { evaluateVerificationFloor } from './verificationLedger.ts';

export {
  DELIVERY_EVENT,
  DELIVERY_EVENTS,
  DELIVERY_LABEL_SPECS,
  DELIVERY_MODES,
  DELIVERY_STATE,
  DELIVERY_STATES,
  isDeliveryEvent,
  isDeliveryState,
};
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

interface TransitionOutcome {
  readonly nextState: DeliveryState;
  readonly commentBody?: string;
  readonly verification?: VerificationFloorEvaluation;
}

const resolvePrChecksRunning = (input: DeliveryTransitionInput): TransitionOutcome => ({
  nextState:
    input.currentState === DELIVERY_STATE.VERIFICATION_FAILED
      ? DELIVERY_STATE.REMEDIATING
      : DELIVERY_STATE.PR_CHECKS_RUNNING,
});

const resolvePrMerged = (input: DeliveryTransitionInput): TransitionOutcome =>
  input.autoVerifyOnMerge || input.deliveryMode === 'merge-terminal'
    ? { nextState: DELIVERY_STATE.LIVE_VERIFIED, commentBody: formatMergeTerminalVerifiedComment(input) }
    : { nextState: DELIVERY_STATE.MERGED_PENDING_PROD };

const resolveLiveVerified = (input: DeliveryTransitionInput): TransitionOutcome => {
  const stage = input.verificationStage ?? 'post-prod';
  const floor = input.verificationFloor ?? VERIFICATION_FLOOR.AGENTIC;
  const tier = input.verificationTier ?? VERIFICATION_TIER.AGENTIC;
  const commitSha = input.commitSha ?? GOVERNANCE_DEFAULTS.unknownValue;

  const verification =
    input.verificationEvaluation ??
    evaluateVerificationFloor(
      {
        entries: [{
          stage,
          tier,
          status: VERIFICATION_STATUS.PASS,
          commitSha,
          verifier: input.verifier ?? 'ci',
          recordedAt: '',
        }],
      },
      { stage, commitSha, floor },
    );

  if (stage === 'pre-prod') {
    return { nextState: input.currentState ?? DELIVERY_STATE.IN_PROGRESS, verification };
  }
  if (!verification.satisfied) {
    return {
      nextState: DELIVERY_STATE.MERGED_PENDING_PROD,
      commentBody: formatPendingTierComment(input, verification),
      verification,
    };
  }
  return {
    nextState: DELIVERY_STATE.LIVE_VERIFIED,
    commentBody: formatLiveVerifiedComment(input, input.verificationFloor || input.verificationEvaluation ? verification : undefined),
    verification,
  };
};

const DELIVERY_EVENT_TRANSITIONS: Readonly<Record<DeliveryEvent, (input: DeliveryTransitionInput) => TransitionOutcome>> = Object.freeze({
  [DELIVERY_EVENT.PR_OPENED]: resolvePrChecksRunning,
  [DELIVERY_EVENT.PR_SYNC]: resolvePrChecksRunning,
  [DELIVERY_EVENT.PR_CHECKS_RUNNING]: resolvePrChecksRunning,
  [DELIVERY_EVENT.READY_FOR_REVIEW]: () => ({ nextState: DELIVERY_STATE.READY_FOR_REVIEW }),
  [DELIVERY_EVENT.FIX_PR_OPENED]: () => ({ nextState: DELIVERY_STATE.REMEDIATING }),
  [DELIVERY_EVENT.PR_MERGED]: resolvePrMerged,
  [DELIVERY_EVENT.VERIFICATION_FAILED]: (input) => ({
    nextState: DELIVERY_STATE.VERIFICATION_FAILED,
    commentBody: formatVerificationFailedComment(input),
  }),
  [DELIVERY_EVENT.LIVE_VERIFIED]: resolveLiveVerified,
});

/** Pure deterministic 5-state FSM transition planner enforcing single-state label exclusion and tiered floors. */
export const computeDeliveryTransition = (
  input: DeliveryTransitionInput,
): DeliveryTransitionPlan => {
  const { nextState, commentBody, verification } = DELIVERY_EVENT_TRANSITIONS[input.event](input);
  const labelsToRemove = DELIVERY_STATES.filter((state) => state !== nextState);
  const reopenIssue = nextState !== DELIVERY_STATE.LIVE_VERIFIED && Boolean(input.issueWasClosed);
  const closeIssue = nextState === DELIVERY_STATE.LIVE_VERIFIED && !input.issueWasClosed;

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
