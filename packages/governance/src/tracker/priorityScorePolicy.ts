import type { PriorityScoreConfig } from '../config/types.ts';

/** Drift enforcement mode for computed Priority Score fields and values. */
export type PriorityScoreMode = 'off' | 'warn' | 'enforce';

/** Fully resolved computed Priority Score policy with canonical defaults applied. */
export interface ResolvedPriorityScorePolicy {
  readonly mode: PriorityScoreMode;
  readonly fieldName: string;
  readonly roiFieldName: string;
  readonly effortFieldName: string;
  readonly legacyFieldNames: readonly string[];
  readonly decimals: number;
  readonly reportRankAdvisory: boolean;
}

/** Default computed Priority Score policy (`ROI / Effort Points` rounded to 2 decimals). */
export const DEFAULT_PRIORITY_SCORE_POLICY: ResolvedPriorityScorePolicy = {
  mode: 'enforce',
  fieldName: 'Priority Score',
  roiFieldName: 'ROI',
  effortFieldName: 'Effort Points',
  legacyFieldNames: ['Score'],
  decimals: 2,
  reportRankAdvisory: true,
};

/** Outcome of computing `ROI / effort-days`; missing or invalid inputs are never guessed. */
export type PriorityScoreComputation =
  | { readonly ok: true; readonly score: number }
  | { readonly ok: false; readonly reason: 'missing-roi' | 'missing-effort' | 'invalid-roi' | 'invalid-effort' };

/** Candidate used to compute the default score-derived ordering. */
export interface PriorityScoreOrderCandidate {
  readonly repo: string;
  readonly issueNumber: number;
  readonly score: number;
  readonly roi: number;
  readonly effortDays: number;
}

function normalizeString(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
}

function normalizeDecimals(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return DEFAULT_PRIORITY_SCORE_POLICY.decimals;
  return Math.min(6, Math.max(0, Math.trunc(value)));
}

function normalizeLegacyNames(names: readonly string[] | undefined): readonly string[] {
  const source = names ?? DEFAULT_PRIORITY_SCORE_POLICY.legacyFieldNames;
  return [...new Set(source.map((name) => name.trim()).filter(Boolean))];
}

/** Resolves `ticketSync.priorityScore` options with canonical defaults and field-name normalization. */
export function resolvePriorityScorePolicy(config?: PriorityScoreConfig): ResolvedPriorityScorePolicy {
  const mode = config?.mode ?? DEFAULT_PRIORITY_SCORE_POLICY.mode;
  return {
    mode,
    fieldName: normalizeString(config?.fieldName, DEFAULT_PRIORITY_SCORE_POLICY.fieldName),
    roiFieldName: normalizeString(config?.roiFieldName, DEFAULT_PRIORITY_SCORE_POLICY.roiFieldName),
    effortFieldName: normalizeString(config?.effortFieldName, DEFAULT_PRIORITY_SCORE_POLICY.effortFieldName),
    legacyFieldNames: normalizeLegacyNames(config?.legacyFieldNames),
    decimals: normalizeDecimals(config?.decimals),
    reportRankAdvisory: config?.reportRankAdvisory ?? DEFAULT_PRIORITY_SCORE_POLICY.reportRankAdvisory,
  };
}

/** Computes `round(ROI / effortDays, decimals)` without fabricating missing or invalid inputs. */
export function computePriorityScore(
  roi: number | undefined,
  effortDays: number | undefined,
  decimals = 2,
): PriorityScoreComputation {
  if (roi === undefined) return { ok: false, reason: 'missing-roi' };
  if (!Number.isFinite(roi)) return { ok: false, reason: 'invalid-roi' };
  if (effortDays === undefined) return { ok: false, reason: 'missing-effort' };
  if (!Number.isFinite(effortDays) || effortDays <= 0) return { ok: false, reason: 'invalid-effort' };

  const factor = 10 ** normalizeDecimals(decimals);
  return { ok: true, score: Math.round((roi / effortDays) * factor) / factor };
}

function compareCandidates(left: PriorityScoreOrderCandidate, right: PriorityScoreOrderCandidate): number {
  if (right.score !== left.score) return right.score - left.score;
  if (right.roi !== left.roi) return right.roi - left.roi;
  if (left.effortDays !== right.effortDays) return left.effortDays - right.effortDays;
  if (left.repo !== right.repo) return left.repo.localeCompare(right.repo);
  return left.issueNumber - right.issueNumber;
}

/** Orders candidates by default Priority Score descending with deterministic tie-breakers. */
export function orderByPriorityScore<T extends PriorityScoreOrderCandidate>(candidates: readonly T[]): readonly T[] {
  return [...candidates].sort(compareCandidates);
}
