import { GOVERNANCE_DEFAULTS } from '../governanceDefaults.ts';
import type { DeliveryEvent } from '../types/delivery.ts';
import type {
  VerificationFloor,
  VerificationFloorEvaluation,
  VerificationStage,
  VerificationTier,
} from '../types/verification.ts';
import { DEFAULT_VERIFICATION_LEDGER_MARKER, VERIFICATION_STATUS } from './deliveryConstants.ts';
import {
  evaluateVerificationFloor,
  parseVerificationLedgerComment,
  serializeVerificationLedgerComment,
  upsertVerificationRecord,
} from './verificationLedger.ts';

/** Tiered verification parameters forwarded from CLI or adapter transition contexts. */
export interface TieredVerificationContext {
  readonly verificationTier?: VerificationTier;
  readonly verificationStage?: VerificationStage;
  readonly verifier?: string;
  readonly verificationFloor?: VerificationFloor;
  readonly ledgerCommentMarker?: string;
  readonly commitSha?: string;
  readonly liveUrl?: string;
  readonly runUrl?: string;
}

/** Comment payload shape returned by tracker comment-list callbacks. */
export interface LedgerCommentEntry {
  readonly id: string;
  readonly body: string;
}

/** Outcome of evaluating and preparing an idempotent verification ledger update. */
export interface ResolvedLedgerUpdate {
  readonly evaluation: VerificationFloorEvaluation;
  readonly commentBody: string;
  readonly existingCommentId?: string;
  readonly marker: string;
}

/** Returns true only when tiered verification ledger persistence should run (preserving legacy fast path). */
export const isTieredLedgerActive = (event: DeliveryEvent, ctx: TieredVerificationContext): boolean => {
  if (event !== 'live-verified' && event !== 'verification-failed') return false;
  return Boolean(
    ctx.verificationTier ||
    ctx.verificationStage ||
    ctx.verifier ||
    (ctx.verificationFloor && ctx.verificationFloor !== 'agentic'),
  );
};

/** Reads any prior ledger comment, upserts the current tier result, evaluates the floor, and formats the update. */
export const resolveVerificationLedgerUpdate = async (
  event: DeliveryEvent,
  ctx: TieredVerificationContext,
  listComments: () => Promise<readonly LedgerCommentEntry[]>,
  nowIso = new Date().toISOString(),
): Promise<ResolvedLedgerUpdate> => {
  const marker = ctx.ledgerCommentMarker ?? DEFAULT_VERIFICATION_LEDGER_MARKER;
  const comments = await listComments();
  const existing = comments.find((c) => c.body.includes(marker));
  const prior = existing ? parseVerificationLedgerComment(existing.body, marker) : { entries: [] };

  const stage: VerificationStage = ctx.verificationStage ?? 'post-prod';
  const tier: VerificationTier = ctx.verificationTier ?? 'agentic';
  const commitSha = ctx.commitSha ?? GOVERNANCE_DEFAULTS.unknownValue;
  const floor: VerificationFloor = ctx.verificationFloor ?? 'agentic';
  const evidenceUrl = ctx.liveUrl ?? ctx.runUrl;

  const updated = upsertVerificationRecord(prior, {
    stage,
    tier,
    status: event === 'verification-failed' ? VERIFICATION_STATUS.FAIL : VERIFICATION_STATUS.PASS,
    commitSha,
    verifier: ctx.verifier ?? (tier === 'agentic' ? 'ci' : tier),
    recordedAt: nowIso,
    ...(evidenceUrl === undefined ? {} : { evidenceUrl }),
  });

  const evaluation = evaluateVerificationFloor(updated, { stage, commitSha, floor });
  const commentBody = serializeVerificationLedgerComment(updated, evaluation, marker);

  return {
    evaluation,
    commentBody,
    ...(existing?.id === undefined ? {} : { existingCommentId: existing.id }),
    marker,
  };
};
