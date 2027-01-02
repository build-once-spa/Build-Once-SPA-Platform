import { SEMANTIC_REVIEW_SCHEMA_VERSION } from './jsonSchema.ts';
import { containsSensitiveLeak, parseFindingItem } from './schemaFinding.ts';
import type { SemanticReviewFinding, SemanticReviewerResponse } from './types.ts';

/** Result of runtime schema validation. */
export interface SchemaValidationResult<T = undefined> {
  readonly ok: boolean;
  readonly value?: T;
  readonly errors: readonly string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

const isNonNegNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

export { containsSensitiveLeak };

/** Validates a `DeterministicEvidencePacket` against schema `1.0.0`. */
export const validateEvidencePacket = (value: unknown): SchemaValidationResult => {
  const errors: string[] = [];
  if (!isRecord(value)) return { ok: false, errors: ['Evidence packet must be an object.'] };
  if (value['schemaVersion'] !== SEMANTIC_REVIEW_SCHEMA_VERSION) errors.push(`Unsupported evidence packet schemaVersion: ${String(value['schemaVersion'])}.`);
  if (!isNonEmptyString(value['packetId'])) errors.push('packetId must be a non-empty string.');
  if (!isNonEmptyString(value['targetRef'])) errors.push('targetRef must be a non-empty string.');

  const metrics = value['metrics'];
  if (!isRecord(metrics) || !isNonNegNumber(metrics['totalModulesScanned'])) errors.push('metrics.totalModulesScanned must be a non-negative number.');

  const selected = value['selectedEvidence'];
  if (!Array.isArray(selected)) {
    errors.push('selectedEvidence must be an array.');
    return { ok: false, errors };
  }

  for (const [idx, item] of selected.entries()) {
    if (!isRecord(item) || !isNonEmptyString(item['evidenceId']) || !isNonEmptyString(item['path'])) {
      errors.push(`selectedEvidence[${idx}] must have non-empty evidenceId and path.`);
    } else if (!isNonNegNumber(item['gravityScore'])) {
      errors.push(`selectedEvidence[${idx}].gravityScore must be a non-negative number.`);
    }
  }
  return errors.length > 0 ? { ok: false, errors } : { ok: true, errors: [] };
};

/** Validates a `SemanticReviewerResponse` against allowed evidence IDs, criteria, and leak rules. */
export const validateReviewerResponse = (
  value: unknown,
  allowedEvidenceIds: ReadonlySet<string>,
  allowedCriterionIds: ReadonlySet<string>,
): SchemaValidationResult<SemanticReviewerResponse> => {
  const errors: string[] = [];
  if (!isRecord(value)) return { ok: false, errors: ['Reviewer response must be an object.'] };
  const modelId = value['modelId'];
  const reviewerNotes = value['reviewerNotes'];
  const findings = value['findings'];

  if (!isNonEmptyString(modelId)) errors.push('modelId must be a non-empty string.');
  if (reviewerNotes !== undefined && typeof reviewerNotes !== 'string') {
    errors.push('reviewerNotes must be a string when provided.');
  } else if (typeof reviewerNotes === 'string' && containsSensitiveLeak(reviewerNotes)) {
    errors.push('reviewerNotes contains a sensitive path or token.');
  }
  if (!Array.isArray(findings)) return { ok: false, errors: [...errors, 'findings must be an array.'] };

  const parsedFindings: SemanticReviewFinding[] = [];
  for (const [idx, item] of findings.entries()) {
    const parsed = parseFindingItem(item, idx, allowedEvidenceIds, allowedCriterionIds, errors);
    if (parsed) parsedFindings.push(parsed);
  }

  if (errors.length > 0 || !isNonEmptyString(modelId)) return { ok: false, errors };
  const notes = typeof reviewerNotes === 'string' ? reviewerNotes : undefined;
  return {
    ok: true,
    value: {
      modelId,
      findings: parsedFindings,
      ...(notes === undefined ? {} : { reviewerNotes: notes }),
    },
    errors: [],
  };
};

/** Validates a serialized `SemanticReviewPassResult` against schema `1.0.0`. */
export const validateSemanticReviewResult = (value: unknown): SchemaValidationResult => {
  const errors: string[] = [];
  if (!isRecord(value)) return { ok: false, errors: ['Result must be an object.'] };

  if (value['schemaVersion'] !== SEMANTIC_REVIEW_SCHEMA_VERSION) errors.push(`Unsupported result schemaVersion: ${String(value['schemaVersion'])}.`);
  if (typeof value['ok'] !== 'boolean') errors.push('ok must be a boolean.');
  if (!isNonEmptyString(value['rubricId']) || !isNonEmptyString(value['rubricVersion'])) errors.push('rubricId and rubricVersion must be non-empty strings.');

  const packetRes = validateEvidencePacket(value['evidencePacket']);
  if (!packetRes.ok) errors.push(...packetRes.errors);
  if (!Array.isArray(value['findings'])) errors.push('findings must be an array.');

  const auditLog = value['auditLog'];
  if (!isRecord(auditLog) || auditLog['schemaVersion'] !== SEMANTIC_REVIEW_SCHEMA_VERSION) errors.push('auditLog must be an object with schemaVersion 1.0.0.');
  return errors.length > 0 ? { ok: false, errors } : { ok: true, errors: [] };
};
