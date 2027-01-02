import type { SemanticReviewFinding, SemanticReviewSeverity } from './types.ts';

const SENSITIVE_LEAK_RE =
  /(?:\/Users\/[^\s"'`]+|\/home\/[^\s"'`]+|[A-Za-z]:\\Users\\[^\s"'`]+|ghp_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{16,}|AKIA[0-9A-Z]{16})/;

/** Returns true if text contains workstation paths or credential tokens. */
export const containsSensitiveLeak = (text: string): boolean => SENSITIVE_LEAK_RE.test(text);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

const toSeverity = (value: unknown): SemanticReviewSeverity | undefined => {
  switch (value) {
    case 'info':
    case 'low':
    case 'medium':
    case 'high':
    case 'critical':
      return value;
    default:
      return undefined;
  }
};

/** Parses and validates a single semantic review finding item. */
export const parseFindingItem = (
  item: unknown,
  idx: number,
  allowedEvidenceIds: ReadonlySet<string>,
  allowedCriterionIds: ReadonlySet<string>,
  errors: string[],
): SemanticReviewFinding | undefined => {
  if (typeof item !== 'object' || item === null || Array.isArray(item)) {
    errors.push(`findings[${idx}] must be an object.`);
    return undefined;
  }

  const fields = new Map<string, unknown>(Object.entries(item));
  const evidenceId = fields.get('evidenceId');
  const pathVal = fields.get('path');
  const criterionId = fields.get('criterionId');
  const severity = toSeverity(fields.get('severity'));

  const summary = fields.get('summary');
  const recommendation = fields.get('recommendation');
  const confidence = fields.get('confidence');

  if (!isNonEmptyString(evidenceId) || !allowedEvidenceIds.has(evidenceId)) {
    errors.push(`findings[${idx}].evidenceId "${String(evidenceId)}" is not in selectedEvidence.`);
  }
  if (!isNonEmptyString(pathVal)) errors.push(`findings[${idx}].path must be a non-empty string.`);
  if (!isNonEmptyString(criterionId) || !allowedCriterionIds.has(criterionId)) {
    errors.push(`findings[${idx}].criterionId "${String(criterionId)}" is not in rubric criteria.`);
  }

  if (!severity) errors.push(`findings[${idx}].severity "${String(fields.get('severity'))}" is invalid.`);
  if (!isNonEmptyString(summary)) errors.push(`findings[${idx}].summary must be a non-empty string.`);
  if (!isNonEmptyString(recommendation)) errors.push(`findings[${idx}].recommendation must be a non-empty string.`);
  if (typeof confidence !== 'number' || !Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
    errors.push(`findings[${idx}].confidence must be a number in [0, 1].`);
  }

  if (
    (typeof summary === 'string' && containsSensitiveLeak(summary)) ||
    (typeof recommendation === 'string' && containsSensitiveLeak(recommendation)) ||
    (typeof pathVal === 'string' && containsSensitiveLeak(pathVal))
  ) {
    errors.push(`findings[${idx}] contains a sensitive path or token.`);
  }

  if (
    !isNonEmptyString(evidenceId) ||
    !isNonEmptyString(pathVal) ||
    !isNonEmptyString(criterionId) ||
    !severity ||
    !isNonEmptyString(summary) ||
    !isNonEmptyString(recommendation) ||
    typeof confidence !== 'number'
  ) {
    return undefined;
  }

  return {
    evidenceId,
    path: pathVal,
    criterionId,
    severity,
    summary,
    recommendation,
    confidence,
  };
};
