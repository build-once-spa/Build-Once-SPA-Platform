import crypto from 'node:crypto';
import { SemanticReviewError } from './errors.ts';
import { SEMANTIC_REVIEW_SCHEMA_VERSION } from './jsonSchema.ts';
import type {
  DeterministicEvidencePacket,
  DeterministicMetricsSummary,
  EvidenceModuleMetricInput,
  EvidenceSelectionOptions,
  RankedEvidenceModule,
} from './types.ts';

/** Default deterministic evidence selection limits. */
export const DEFAULT_EVIDENCE_SELECTION: Required<EvidenceSelectionOptions> = {
  maxModules: 10,
  maxDiffChars: 1200,
  minGravityScore: 0,
};

const TRUNCATION_SUFFIX = '\n... [truncated]';

/** Computes deterministic gravity score from static & churn metrics (never model-derived). */
export const computeModuleGravityScore = (mod: EvidenceModuleMetricInput): number =>
  mod.loc + mod.churn * 3 + mod.exportedSymbols * 2 + (mod.riskSignals?.length ?? 0) * 25;

const compareModulesDeterministically = (
  a: { readonly mod: EvidenceModuleMetricInput; readonly score: number },
  b: { readonly mod: EvidenceModuleMetricInput; readonly score: number },
): number => {
  if (b.score !== a.score) return b.score - a.score;
  if (b.mod.churn !== a.mod.churn) return b.mod.churn - a.mod.churn;
  if (b.mod.loc !== a.mod.loc) return b.mod.loc - a.mod.loc;
  return a.mod.path < b.mod.path ? -1 : a.mod.path > b.mod.path ? 1 : 0;
};

const truncateDiffSnippet = (snippet: string | undefined, maxChars: number): string | undefined => {
  if (snippet === undefined) return undefined;
  const trimmed = snippet.trim();
  if (trimmed.length === 0) return undefined;
  if (trimmed.length <= maxChars) return trimmed;
  return `${trimmed.slice(0, Math.max(0, maxChars - TRUNCATION_SUFFIX.length))}${TRUNCATION_SUFFIX}`;
};

const buildEvidenceId = (index: number, filePath: string): string => {
  const digest = crypto.createHash('sha256').update(filePath).digest('hex').slice(0, 8);
  return `ev-${String(index + 1).padStart(3, '0')}-${digest}`;
};

const validateModuleMetricInput = (mod: EvidenceModuleMetricInput, index: number): void => {
  if (typeof mod.path !== 'string' || mod.path.trim().length === 0) {
    throw new SemanticReviewError('INVALID_EVIDENCE_INPUT', `Module at index ${index} has an empty path.`);
  }
  const checks: readonly [string, number][] = [['loc', mod.loc], ['churn', mod.churn], ['exportedSymbols', mod.exportedSymbols]];
  for (const [name, val] of checks) {
    if (!Number.isFinite(val) || val < 0) {
      throw new SemanticReviewError('INVALID_EVIDENCE_INPUT', `Module "${mod.path}" has invalid ${name}: ${String(val)}.`);
    }
  }
};

const resolveSelectionPolicy = (options: EvidenceSelectionOptions): Required<EvidenceSelectionOptions> => {
  const policy: Required<EvidenceSelectionOptions> = {
    maxModules: options.maxModules ?? DEFAULT_EVIDENCE_SELECTION.maxModules,
    maxDiffChars: options.maxDiffChars ?? DEFAULT_EVIDENCE_SELECTION.maxDiffChars,
    minGravityScore: options.minGravityScore ?? DEFAULT_EVIDENCE_SELECTION.minGravityScore,
  };

  if (!Number.isInteger(policy.maxModules) || policy.maxModules < 0) {
    throw new SemanticReviewError('INVALID_EVIDENCE_INPUT', 'selection.maxModules must be a non-negative integer.');
  }
  if (!Number.isInteger(policy.maxDiffChars) || policy.maxDiffChars < 0) {
    throw new SemanticReviewError('INVALID_EVIDENCE_INPUT', 'selection.maxDiffChars must be a non-negative integer.');
  }

  return policy;
};

/**
 * Ranks high-gravity modules and samples diffs deterministically BEFORE any model review.
 * Deterministic metrics across all scanned modules remain the source of truth.
 */
export const selectDeterministicEvidence = (
  targetRef: string,
  modules: readonly EvidenceModuleMetricInput[],
  options: EvidenceSelectionOptions = {},
): DeterministicEvidencePacket => {
  if (typeof targetRef !== 'string' || targetRef.trim().length === 0) {
    throw new SemanticReviewError('INVALID_EVIDENCE_INPUT', 'targetRef must be a non-empty string.');
  }
  const selectionPolicy = resolveSelectionPolicy(options);

  let totalLoc = 0;
  let totalChurn = 0;
  let totalExportedSymbols = 0;
  let riskSignalCount = 0;
  let maxGravityScore = 0;

  const scored = modules.map((mod, idx) => {
    validateModuleMetricInput(mod, idx);
    const score = computeModuleGravityScore(mod);

    totalLoc += mod.loc;
    totalChurn += mod.churn;
    totalExportedSymbols += mod.exportedSymbols;
    riskSignalCount += mod.riskSignals?.length ?? 0;

    if (score > maxGravityScore) maxGravityScore = score;
    return { mod, score };
  });

  scored.sort(compareModulesDeterministically);

  const selectedEvidence: RankedEvidenceModule[] = scored
    .filter((entry) => entry.score >= selectionPolicy.minGravityScore)
    .slice(0, selectionPolicy.maxModules)
    .map((entry, idx) => {
      const diffSnippet = truncateDiffSnippet(entry.mod.diffSnippet, selectionPolicy.maxDiffChars);
      return {
        evidenceId: buildEvidenceId(idx, entry.mod.path),
        path: entry.mod.path,
        loc: entry.mod.loc,
        churn: entry.mod.churn,
        exportedSymbols: entry.mod.exportedSymbols,
        riskSignals: [...(entry.mod.riskSignals ?? [])].sort(),
        gravityScore: entry.score,
        ...(diffSnippet === undefined ? {} : { diffSnippet }),
      };
    });

  const metrics: DeterministicMetricsSummary = {
    totalModulesScanned: modules.length,
    selectedCount: selectedEvidence.length,
    totalLoc,
    totalChurn,
    totalExportedSymbols,
    riskSignalCount,
    maxGravityScore,
  };
  const packetHash = crypto.createHash('sha256').update(JSON.stringify({
    targetRef,
    metrics,
    selectedEvidence,
  })).digest('hex').slice(0, 12);

  return {
    schemaVersion: SEMANTIC_REVIEW_SCHEMA_VERSION,
    packetId: `pkt-${packetHash}`,
    targetRef,
    selectionPolicy,
    metrics,
    selectedEvidence,
  };
};
