import crypto from 'node:crypto';
import { SemanticReviewError } from './errors.ts';
import { selectDeterministicEvidence } from './evidenceSelector.ts';
import { SEMANTIC_REVIEW_SCHEMA_VERSION } from './jsonSchema.ts';
import { DEFAULT_RUBRIC_REGISTRY, DEFAULT_SEMANTIC_RUBRIC_ID } from './rubricRegistry.ts';
import { validateEvidencePacket, validateReviewerResponse, validateSemanticReviewResult } from './schema.ts';
import type {
  RunSemanticReviewOptions,
  SemanticReviewAuditLog,
  SemanticReviewFinding,
  SemanticReviewPassResult,
  SemanticReviewSeverity,
} from './types.ts';

const SEVERITY_RANK: Readonly<Record<SemanticReviewSeverity, number>> = {
  critical: 5,
  high: 4,
  medium: 3,
  low: 2,
  info: 1,
};

const sortFindingsDeterministically = (
  findings: readonly SemanticReviewFinding[],
): readonly SemanticReviewFinding[] =>
  [...findings].sort((a, b) => {
    const sevDiff = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
    if (sevDiff !== 0) return sevDiff;
    if (a.evidenceId !== b.evidenceId) return a.evidenceId < b.evidenceId ? -1 : 1;
    if (a.criterionId !== b.criterionId) return a.criterionId < b.criterionId ? -1 : 1;
    return a.summary < b.summary ? -1 : a.summary > b.summary ? 1 : 0;
  });

/**
 * Executes the deterministic + semantic review pass:
 * 1. Fails closed if `reviewer` is unconfigured.
 * 2. Resolves versioned rubric.
 * 3. Ranks high-gravity modules & sampled diffs deterministically.
 * 4. Invokes injectable `SemanticReviewerPort` and schema-validates findings + audit log.
 */
export const runSemanticReviewPass = async (
  options: RunSemanticReviewOptions,
): Promise<SemanticReviewPassResult> => {
  if (!options.reviewer || typeof options.reviewer.review !== 'function') {
    throw new SemanticReviewError(
      'UNCONFIGURED_REVIEWER',
      'No SemanticReviewerPort configured. Provide an explicit reviewer adapter; silent fallbacks are disabled.',
    );
  }

  const registry = options.rubricRegistry ?? DEFAULT_RUBRIC_REGISTRY;
  const rubric = registry.get(options.rubricId ?? DEFAULT_SEMANTIC_RUBRIC_ID, options.rubricVersion);

  const evidencePacket = selectDeterministicEvidence(options.targetRef, options.modules, options.selection);
  const packetCheck = validateEvidencePacket(evidencePacket);
  if (!packetCheck.ok) {
    throw new SemanticReviewError(
      'SCHEMA_VALIDATION_FAILED',
      `Deterministic evidence packet failed schema validation: ${packetCheck.errors.join('; ')}`,
      packetCheck.errors,
    );
  }

  let rawResponse: unknown;
  try {
    rawResponse = await options.reviewer.review({
      schemaVersion: SEMANTIC_REVIEW_SCHEMA_VERSION,
      rubric,
      evidencePacket,
    });
  } catch (err: unknown) {
    if (err instanceof SemanticReviewError) throw err;
    const msg = err instanceof Error ? err.message : String(err);
    throw new SemanticReviewError('REVIEWER_EXECUTION_FAILED', `Semantic reviewer execution failed: ${msg}`);
  }

  const allowedEvidenceIds = new Set(evidencePacket.selectedEvidence.map((e) => e.evidenceId));
  const allowedCriterionIds = new Set(rubric.criteria.map((c) => c.id));
  const responseCheck = validateReviewerResponse(rawResponse, allowedEvidenceIds, allowedCriterionIds);
  if (!responseCheck.ok || !responseCheck.value) {
    const hasLeak = responseCheck.errors.some((e) => e.includes('sensitive path or token'));
    throw new SemanticReviewError(
      hasLeak ? 'SECRET_OR_PATH_LEAK' : 'SCHEMA_VALIDATION_FAILED',
      `Reviewer output failed validation: ${responseCheck.errors.join('; ')}`,
      responseCheck.errors,
    );
  }

  const findings = sortFindingsDeterministically(responseCheck.value.findings);
  const now = options.now ? options.now() : new Date();
  const runId = options.runId ?? `sr-${crypto.createHash('sha256').update(`${evidencePacket.packetId}:${rubric.id}@${rubric.version}`).digest('hex').slice(0, 10)}`;

  const auditLog: SemanticReviewAuditLog = {
    schemaVersion: SEMANTIC_REVIEW_SCHEMA_VERSION,
    runId,
    timestampIso: now.toISOString(),
    rubricId: rubric.id,
    rubricVersion: rubric.version,
    packetId: evidencePacket.packetId,
    evidenceIds: evidencePacket.selectedEvidence.map((e) => e.evidenceId),
    modelId: responseCheck.value.modelId,
    deterministicMetrics: evidencePacket.metrics,
    findingCount: findings.length,
    status: 'passed',
  };

  const result: SemanticReviewPassResult = {
    schemaVersion: SEMANTIC_REVIEW_SCHEMA_VERSION,
    ok: true,
    rubricId: rubric.id,
    rubricVersion: rubric.version,
    evidencePacket,
    findings,
    auditLog,
  };

  const resultCheck = validateSemanticReviewResult(result);
  if (!resultCheck.ok) {
    throw new SemanticReviewError(
      'SCHEMA_VALIDATION_FAILED',
      `Result failed schema validation: ${resultCheck.errors.join('; ')}`,
      resultCheck.errors,
    );
  }

  return result;
};
