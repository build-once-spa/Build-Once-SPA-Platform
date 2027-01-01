import { GOVERNANCE_DEFAULTS } from '../governanceDefaults.ts';
import type { DeliveryTransitionInput } from '../types/delivery.ts';
import type { VerificationFloorEvaluation } from '../types/verification.ts';

/** Renders the alert comment posted when post-deploy verification fails. */
export const formatVerificationFailedComment = (input: DeliveryTransitionInput): string => {
  const tierLine = input.verificationTier
    ? [`- **Tier:** \`${input.verificationTier}\`${input.verifier ? ` (by \`${input.verifier}\`)` : ''}`]
    : [];
  return [
    '### 🚨 Post-Deploy Verification Failed (`delivery:verification-failed`)',
    '',
    `- **Commit:** \`${input.commitSha ?? GOVERNANCE_DEFAULTS.unknownValue}\``,
    ...tierLine,
    ...(input.liveUrl ? [`- **Live URL:** ${input.liveUrl}`] : []),
    ...(input.packageSpec ? [`- **Package:** \`${input.packageSpec}\``] : []),
    `- **Reason:** ${input.failureReason?.trim() || 'Live regression check failed.'}`,
    ...(input.runUrl ? [`- **CI Run:** ${input.runUrl}`] : []),
    '',
    'This ticket has been automatically marked `delivery:verification-failed` (and reopened if closed) until a remediation PR passes live verification.',
  ].join('\n');
};

/** Renders the confirmation comment posted when live verification satisfies the floor. */
export const formatLiveVerifiedComment = (
  input: DeliveryTransitionInput,
  evaluation?: VerificationFloorEvaluation,
): string => {
  const tierLine = evaluation
    ? [`- **Verification Floor (\`${evaluation.floor}\`):** passed \`${evaluation.passedTiers.join(', ')}\``]
    : [];
  return [
    '### ✅ Live Delivery Verified (`delivery:live-verified`)',
    '',
    `- **Commit:** \`${input.commitSha ?? GOVERNANCE_DEFAULTS.unknownValue}\``,
    ...tierLine,
    ...(input.liveUrl ? [`- **Live URL:** ${input.liveUrl}`] : []),
    ...(input.packageSpec ? [`- **Package:** \`${input.packageSpec}\``] : []),
    ...(input.runUrl ? [`- **CI Run:** ${input.runUrl}`] : []),
    '',
    'Post-deploy live verification succeeded; transitioning ticket to `delivery:live-verified` and closing.',
  ].join('\n');
};

/** Renders the progress comment posted while awaiting remaining required verification tiers. */
export const formatPendingTierComment = (
  input: DeliveryTransitionInput,
  evaluation: VerificationFloorEvaluation,
): string => {
  return [
    `### ⏳ Verification Tier Recorded (\`${evaluation.stage}\` · awaiting floor \`${evaluation.floor}\`)`,
    '',
    `- **Commit:** \`${evaluation.commitSha}\``,
    `- **Passed Tiers:** ${evaluation.passedTiers.join(', ') || 'none'}`,
    `- **Remaining Required Tiers:** ${evaluation.missingTiers.join(', ') || 'none'}`,
    ...(input.liveUrl ? [`- **Live URL:** ${input.liveUrl}`] : []),
    '',
    'Ticket remains open in `delivery:merged-pending-prod` until all required verification tiers pass.',
  ].join('\n');
};

/** Renders the confirmation comment posted when a PR merges under `merge-terminal` / `docs-only` auto-verify. */
export const formatMergeTerminalVerifiedComment = (input: DeliveryTransitionInput): string => {
  return [
    '### ✅ Merge-Terminal Delivery Verified (`delivery:live-verified`)',
    '',
    `- **Commit:** \`${input.commitSha ?? GOVERNANCE_DEFAULTS.unknownValue}\``,
    ...(input.packageSpec ? [`- **Package:** \`${input.packageSpec}\``] : []),
    ...(input.runUrl ? [`- **CI Run:** ${input.runUrl}`] : []),
    '',
    'Merged under `merge-terminal` / `docs-only` auto-verify policy; transitioning ticket to `delivery:live-verified` and keeping closed.',
  ].join('\n');
};
