/** Ordered verification tiers ranked by fidelity trust (`QA > dev > agentic`). */
export const VERIFICATION_TIERS = ['agentic', 'dev', 'qa'] as const;

/** Union of supported verification tiers. */
export type VerificationTier = (typeof VERIFICATION_TIERS)[number];

/** Numeric fidelity-trust rank for each verification tier (`qa > dev > agentic`). */
export const VERIFICATION_TIER_RANK: Readonly<Record<VerificationTier, number>> = {
  agentic: 1,
  dev: 2,
  qa: 3,
};

/** Supported verification floor policies (`'all'` and `'qa'` both require all 3 tiers). */
export const VERIFICATION_FLOORS = ['agentic', 'dev', 'qa', 'all'] as const;

/** Configurable minimum verification floor (`'agentic'` default; `'all'`/`'qa'` gold standard). */
export type VerificationFloor = (typeof VERIFICATION_FLOORS)[number];

/** Lifecycle verification stage (`pre-prod` promotion gate vs `post-prod` completion gate). */
export const VERIFICATION_STAGES = ['pre-prod', 'post-prod'] as const;

/** Lifecycle verification stage union. */
export type VerificationStage = (typeof VERIFICATION_STAGES)[number];

/** Outcome status of a single tier verification entry. */
export type VerificationStatus = 'pass' | 'fail';

/** Default HTML marker anchoring the idempotent verification ledger comment. */
export const DEFAULT_VERIFICATION_LEDGER_MARKER = '<!-- bos-verification-ledger -->';

const LEDGER_JSON_REGEX = /<!--\s*bos-verification-ledger-json:(\{[\s\S]*?\})\s*-->/;

/** Configurable tiered verification policy under `delivery.verification`. */
export interface DeliveryVerificationConfig {
  readonly floor?: VerificationFloor;
  readonly preProdFloor?: VerificationFloor;
  readonly postProdFloor?: VerificationFloor;
  readonly ledgerCommentMarker?: string;
}

/** Top-level delivery lifecycle configuration under `GovernanceConfig.delivery`. */
export interface DeliveryConfig {
  readonly verification?: DeliveryVerificationConfig;
}

/** Single SHA-bound verification entry recorded in a work item's verification ledger. */
export interface VerificationRecord {
  readonly stage: VerificationStage;
  readonly tier: VerificationTier;
  readonly status: VerificationStatus;
  readonly commitSha: string;
  readonly verifier: string;
  readonly recordedAt: string;
  readonly evidenceUrl?: string;
}

/** Structured collection of verification records persisted on a work item. */
export interface VerificationLedger {
  readonly entries: readonly VerificationRecord[];
}

/** Result of evaluating a SHA-bound verification ledger against a configured floor. */
export interface VerificationFloorEvaluation {
  readonly stage: VerificationStage;
  readonly commitSha: string;
  readonly floor: VerificationFloor;
  readonly requiredTiers: readonly VerificationTier[];
  readonly passedTiers: readonly VerificationTier[];
  readonly missingTiers: readonly VerificationTier[];
  readonly failedTiers: readonly VerificationTier[];
  readonly satisfied: boolean;
}

/** Type guard for valid `VerificationTier` strings. */
export function isVerificationTier(value: string): value is VerificationTier {
  return (VERIFICATION_TIERS as readonly string[]).includes(value);
}

/** Type guard for valid `VerificationFloor` strings. */
export function isVerificationFloor(value: string): value is VerificationFloor {
  return (VERIFICATION_FLOORS as readonly string[]).includes(value);
}

/** Type guard for valid `VerificationStage` strings. */
export function isVerificationStage(value: string): value is VerificationStage {
  return (VERIFICATION_STAGES as readonly string[]).includes(value);
}

/** Returns the ordered required verification tiers for a configured floor policy. */
export function requiredTiersForFloor(floor: VerificationFloor): readonly VerificationTier[] {
  if (floor === 'agentic') return ['agentic'];
  if (floor === 'dev') return ['agentic', 'dev'];
  return ['agentic', 'dev', 'qa'];
}

/** Idempotently upserts a verification record keyed by `(commitSha, stage, tier)`. */
export function upsertVerificationRecord(
  ledger: VerificationLedger,
  record: VerificationRecord,
): VerificationLedger {
  const filtered = ledger.entries.filter(
    (e) => !(e.commitSha === record.commitSha && e.stage === record.stage && e.tier === record.tier),
  );
  const entries = [...filtered, record].sort((a, b) =>
    a.commitSha.localeCompare(b.commitSha) ||
    a.stage.localeCompare(b.stage) ||
    VERIFICATION_TIER_RANK[a.tier] - VERIFICATION_TIER_RANK[b.tier],
  );
  return { entries };
}

/** Evaluates a SHA-bound verification ledger against a floor using `QA > dev > agentic` trust dominance. */
export function evaluateVerificationFloor(
  ledger: VerificationLedger,
  options: { readonly stage: VerificationStage; readonly commitSha: string; readonly floor?: VerificationFloor },
): VerificationFloorEvaluation {
  const floor = options.floor ?? 'agentic';
  const requiredTiers = requiredTiersForFloor(floor);
  const scoped = ledger.entries.filter((e) => e.stage === options.stage && e.commitSha === options.commitSha);
  const failedTiers = VERIFICATION_TIERS.filter((t) => scoped.some((e) => e.tier === t && e.status === 'fail'));
  const passedTiers = VERIFICATION_TIERS.filter((t) => scoped.some((e) => e.tier === t && e.status === 'pass'));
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
}

/** Serializes a verification ledger into an idempotent Markdown comment with embedded JSON state. */
export function serializeVerificationLedgerComment(
  ledger: VerificationLedger,
  evaluation?: VerificationFloorEvaluation,
  marker = DEFAULT_VERIFICATION_LEDGER_MARKER,
): string {
  const stage = evaluation?.stage ?? 'post-prod';
  const sha = evaluation?.commitSha ?? ledger.entries[ledger.entries.length - 1]?.commitSha ?? 'unknown';
  const floor = evaluation?.floor ?? 'agentic';
  const scoped = ledger.entries.filter((e) => e.stage === stage && e.commitSha === sha);

  const rows = VERIFICATION_TIERS.map((tier) => {
    const rec = scoped.find((e) => e.tier === tier);
    const box = rec?.status === 'pass' ? '[x]' : '[ ]';
    const detail = rec
      ? `${rec.status.toUpperCase()} by \`${rec.verifier}\` (${rec.recordedAt})${rec.evidenceUrl ? ` · ${rec.evidenceUrl}` : ''}`
      : 'pending';
    return `- ${box} **${tier}** — ${detail}`;
  });

  const statusLine = evaluation
    ? evaluation.satisfied
      ? `Floor \`${floor}\` satisfied for \`${stage}\` at \`${sha}\`.`
      : `Awaiting tiers for floor \`${floor}\` (\`${stage}\` @ \`${sha}\`): ${evaluation.failedTiers.length ? `failed: ${evaluation.failedTiers.join(', ')}` : `missing: ${evaluation.missingTiers.join(', ')}`}.`
    : `Recorded verification ledger for \`${stage}\` at \`${sha}\`.`;

  return [
    marker,
    `### Verification Ledger (\`${stage}\` · floor: \`${floor}\`)`,
    '',
    statusLine,
    '',
    ...rows,
    '',
    `<!-- bos-verification-ledger-json:${JSON.stringify({ entries: ledger.entries })} -->`,
  ].join('\n');
}

/** Parses an idempotent verification ledger comment back into a structured `VerificationLedger`. */
export function parseVerificationLedgerComment(
  commentText: string,
  marker = DEFAULT_VERIFICATION_LEDGER_MARKER,
): VerificationLedger {
  if (!commentText || !commentText.includes(marker)) return { entries: [] };
  const match = LEDGER_JSON_REGEX.exec(commentText);
  if (!match?.[1]) return { entries: [] };

  try {
    const parsed = JSON.parse(match[1]) as { entries?: unknown };
    if (!Array.isArray(parsed.entries)) return { entries: [] };

    const entries = parsed.entries.filter(
      (e): e is VerificationRecord =>
        Boolean(e) && typeof e === 'object' &&
        isVerificationStage(String((e as VerificationRecord).stage)) &&
        isVerificationTier(String((e as VerificationRecord).tier)) &&
        ((e as VerificationRecord).status === 'pass' || (e as VerificationRecord).status === 'fail') &&
        typeof (e as VerificationRecord).commitSha === 'string',
    );
    return { entries };
  } catch {
    return { entries: [] };
  }
}

/** Maps a `VerificationFloorEvaluation` to the canonical Project v2 `"Verification"` field option. */
export function formatVerificationBoardOption(
  evaluation?: VerificationFloorEvaluation,
): 'Failed' | 'All 3 (Gold)' | 'Agentic + Dev' | 'Agentic' | 'None' {
  if (!evaluation) return 'None';
  if (evaluation.failedTiers.length > 0) return 'Failed';

  const passed = new Set(evaluation.passedTiers);
  if (passed.has('agentic') && passed.has('dev') && passed.has('qa')) return 'All 3 (Gold)';
  if (passed.has('agentic') && (passed.has('dev') || passed.has('qa'))) return 'Agentic + Dev';

  return passed.size > 0 ? 'Agentic' : 'None';
}
