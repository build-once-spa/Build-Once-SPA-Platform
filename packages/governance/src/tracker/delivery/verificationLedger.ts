import type {
  DeliveryConfig,
  DeliveryVerificationConfig,
  VerificationFloor,
  VerificationFloorEvaluation,
  VerificationLedger,
  VerificationRecord,
  VerificationStage,
  VerificationStatus,
  VerificationTier,
} from '../types/verification.ts';
import {
  DEFAULT_VERIFICATION_LEDGER_MARKER,
  VERIFICATION_FLOORS,
  VERIFICATION_STAGES,
  VERIFICATION_STATUS,
  VERIFICATION_TIERS,
  VERIFICATION_TIER_RANK,
} from './deliveryConstants.ts';
import {
  formatVerificationBoardOption,
  parseVerificationLedgerComment,
  serializeVerificationLedgerComment,
} from './verificationLedgerCodec.ts';

export {
  DEFAULT_VERIFICATION_LEDGER_MARKER,
  VERIFICATION_FLOORS,
  VERIFICATION_STAGES,
  VERIFICATION_TIERS,
  VERIFICATION_TIER_RANK,
  formatVerificationBoardOption,
  parseVerificationLedgerComment,
  serializeVerificationLedgerComment,
};
export type {
  DeliveryConfig,
  DeliveryVerificationConfig,
  VerificationFloor,
  VerificationFloorEvaluation,
  VerificationLedger,
  VerificationRecord,
  VerificationStage,
  VerificationStatus,
  VerificationTier,
};

/** Type guard for valid `VerificationTier` strings. */
export const isVerificationTier = (value: string): value is VerificationTier => {
  return VERIFICATION_TIERS.some((t) => t === value);
};

/** Type guard for valid `VerificationFloor` strings. */
export const isVerificationFloor = (value: string): value is VerificationFloor => {
  return VERIFICATION_FLOORS.some((f) => f === value);
};

/** Type guard for valid `VerificationStage` strings. */
export const isVerificationStage = (value: string): value is VerificationStage => {
  return VERIFICATION_STAGES.some((s) => s === value);
};

/** Returns the ordered required verification tiers for a configured floor policy. */
export const requiredTiersForFloor = (floor: VerificationFloor): readonly VerificationTier[] => {
  if (floor === 'agentic') return ['agentic'];
  if (floor === 'dev') return ['agentic', 'dev'];
  return ['agentic', 'dev', 'qa'];
};

/** Idempotently upserts a verification record keyed by `(commitSha, stage, tier)`. */
export const upsertVerificationRecord = (
  ledger: VerificationLedger,
  record: VerificationRecord,
): VerificationLedger => {
  const filtered = ledger.entries.filter(
    (e) => !(e.commitSha === record.commitSha && e.stage === record.stage && e.tier === record.tier),
  );
  const entries = [...filtered, record].sort((a, b) =>
    a.commitSha.localeCompare(b.commitSha) ||
    a.stage.localeCompare(b.stage) ||
    VERIFICATION_TIER_RANK[a.tier] - VERIFICATION_TIER_RANK[b.tier],
  );
  return { entries };
};

/** Evaluates a SHA-bound verification ledger against a floor using `QA > dev > agentic` trust dominance. */
export const evaluateVerificationFloor = (
  ledger: VerificationLedger,
  options: { readonly stage: VerificationStage; readonly commitSha: string; readonly floor?: VerificationFloor },
): VerificationFloorEvaluation => {
  const floor = options.floor ?? 'agentic';
  const requiredTiers = requiredTiersForFloor(floor);
  const scoped = ledger.entries.filter((e) => e.stage === options.stage && e.commitSha === options.commitSha);
  const failedTiers = VERIFICATION_TIERS.filter((t) => scoped.some((e) => e.tier === t && e.status === VERIFICATION_STATUS.FAIL));
  const passedTiers = VERIFICATION_TIERS.filter((t) => scoped.some((e) => e.tier === t && e.status === VERIFICATION_STATUS.PASS));
  const passedSet = new Set<VerificationTier>(passedTiers);

  let missingTiers: VerificationTier[];
  if (floor === 'agentic') {
    const anyPassed = passedTiers.length > 0;
    missingTiers = anyPassed ? [] : ['agentic'];
  } else if (floor === 'dev') {
    missingTiers = [];
    if (!passedSet.has('agentic')) missingTiers.push('agentic');
    if (!passedSet.has('dev') && !passedSet.has('qa')) missingTiers.push('dev');
  } else {
    missingTiers = requiredTiers.filter((t) => !passedSet.has(t));
  }

  return {
    stage: options.stage, commitSha: options.commitSha, floor, requiredTiers,
    passedTiers, missingTiers, failedTiers, satisfied: failedTiers.length === 0 && missingTiers.length === 0,
  };
};
