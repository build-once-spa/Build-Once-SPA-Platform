import { GOVERNANCE_DEFAULTS } from '../governanceDefaults.ts';
import type {
  VerificationFloorEvaluation,
  VerificationLedger,
  VerificationRecord,
  VerificationStage,
  VerificationTier,
} from '../types/verification.ts';
import {
  DEFAULT_VERIFICATION_LEDGER_MARKER,
  VERIFICATION_STAGES,
  VERIFICATION_STATUS,
  VERIFICATION_TIERS,
  isVerificationStatus,
} from './deliveryConstants.ts';

const LEDGER_JSON_REGEX = /<!--\s*bos-verification-ledger-json:(\{[\s\S]*?\})\s*-->/;

const isVerificationStageValue = (value: unknown): value is VerificationStage => {
  return typeof value === 'string' && VERIFICATION_STAGES.some((s) => s === value);
};

const isVerificationTierValue = (value: unknown): value is VerificationTier => {
  return typeof value === 'string' && VERIFICATION_TIERS.some((t) => t === value);
};

const parseVerificationRecord = (raw: unknown): VerificationRecord | null => {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;

  const stage: unknown = Reflect.get(raw, 'stage');
  const tier: unknown = Reflect.get(raw, 'tier');
  const status: unknown = Reflect.get(raw, 'status');
  const commitSha: unknown = Reflect.get(raw, 'commitSha');

  const verifier: unknown = Reflect.get(raw, 'verifier');
  const recordedAt: unknown = Reflect.get(raw, 'recordedAt');
  const evidenceUrl: unknown = Reflect.get(raw, 'evidenceUrl');

  if (!isVerificationStageValue(stage) || !isVerificationTierValue(tier)) return null;
  if (!isVerificationStatus(status)) return null;
  if (typeof commitSha !== 'string') return null;

  return {
    stage,
    tier,
    status,
    commitSha,
    verifier: typeof verifier === 'string' ? verifier : '',
    recordedAt: typeof recordedAt === 'string' ? recordedAt : '',
    ...(typeof evidenceUrl === 'string' ? { evidenceUrl } : {}),
  };
};

/** Serializes a verification ledger into an idempotent Markdown comment with embedded JSON state. */
export const serializeVerificationLedgerComment = (
  ledger: VerificationLedger,
  evaluation?: VerificationFloorEvaluation,
  marker = DEFAULT_VERIFICATION_LEDGER_MARKER,
): string => {
  const stage = evaluation?.stage ?? 'post-prod';
  const sha = evaluation?.commitSha ?? ledger.entries[ledger.entries.length - 1]?.commitSha ?? GOVERNANCE_DEFAULTS.unknownValue;
  const floor = evaluation?.floor ?? 'agentic';
  const scoped = ledger.entries.filter((e) => e.stage === stage && e.commitSha === sha);

  const rows = VERIFICATION_TIERS.map((tier) => {
    const rec = scoped.find((e) => e.tier === tier);
    const box = rec?.status === VERIFICATION_STATUS.PASS ? '[x]' : '[ ]';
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
};

/** Parses an idempotent verification ledger comment back into a structured `VerificationLedger`. */
export const parseVerificationLedgerComment = (
  commentText: string,
  marker = DEFAULT_VERIFICATION_LEDGER_MARKER,
): VerificationLedger => {
  if (!commentText || !commentText.includes(marker)) return { entries: [] };
  const match = LEDGER_JSON_REGEX.exec(commentText);
  if (!match?.[1]) return { entries: [] };

  try {
    const parsed: unknown = JSON.parse(match[1]);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return { entries: [] };
    const rawEntries: unknown = Reflect.get(parsed, 'entries');
    if (!Array.isArray(rawEntries)) return { entries: [] };

    const entries = rawEntries
      .map(parseVerificationRecord)
      .filter((entry): entry is VerificationRecord => entry !== null);
    return { entries };
  } catch {
    return { entries: [] };
  }
};

/** Maps a `VerificationFloorEvaluation` to the canonical Project v2 `"Verification"` field option. */
export const formatVerificationBoardOption = (
  evaluation?: VerificationFloorEvaluation,
): 'Failed' | 'All 3 (Gold)' | 'Agentic + Dev' | 'Agentic' | 'None' => {
  if (!evaluation) return 'None';
  if (evaluation.failedTiers.length > 0) return 'Failed';

  const passed = new Set(evaluation.passedTiers);
  if (passed.has('agentic') && passed.has('dev') && passed.has('qa')) return 'All 3 (Gold)';
  if (passed.has('agentic') && (passed.has('dev') || passed.has('qa'))) return 'Agentic + Dev';

  return passed.size > 0 ? 'Agentic' : 'None';
};
