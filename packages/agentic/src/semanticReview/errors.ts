import type { SemanticReviewErrorCode } from './types.ts';

/** Descriptor metadata for a `SemanticReviewErrorCode` entry. */
export interface SemanticReviewErrorDescriptor {
  readonly code: SemanticReviewErrorCode;
  readonly message: string;
}

/** Exhaustive frozen descriptor registry for `SemanticReviewErrorCode`. */
export const SEMANTIC_REVIEW_ERROR_REGISTRY: Readonly<
  Record<SemanticReviewErrorCode, SemanticReviewErrorDescriptor>
> = Object.freeze({
  UNCONFIGURED_REVIEWER: Object.freeze({
    code: 'UNCONFIGURED_REVIEWER',
    message: 'No semantic reviewer adapter is configured.',
  }),
  UNKNOWN_RUBRIC: Object.freeze({
    code: 'UNKNOWN_RUBRIC',
    message: 'Requested semantic review rubric was not found.',
  }),
  INVALID_RUBRIC_DEFINITION: Object.freeze({
    code: 'INVALID_RUBRIC_DEFINITION',
    message: 'Semantic review rubric definition is invalid.',
  }),
  INVALID_EVIDENCE_INPUT: Object.freeze({
    code: 'INVALID_EVIDENCE_INPUT',
    message: 'Semantic review evidence packet input is invalid.',
  }),
  SCHEMA_VALIDATION_FAILED: Object.freeze({
    code: 'SCHEMA_VALIDATION_FAILED',
    message: 'Semantic reviewer output failed schema validation.',
  }),
  REVIEWER_EXECUTION_FAILED: Object.freeze({
    code: 'REVIEWER_EXECUTION_FAILED',
    message: 'Semantic reviewer execution failed.',
  }),
  SECRET_OR_PATH_LEAK: Object.freeze({
    code: 'SECRET_OR_PATH_LEAK',
    message: 'Semantic review artifact contains a secret or private workstation path.',
  }),
});

/** Explicit fail-closed error thrown by semantic review operations. */
export class SemanticReviewError extends Error {
  readonly code: SemanticReviewErrorCode;
  readonly details: readonly string[];

  constructor(code: SemanticReviewErrorCode, message?: string, details: readonly string[] = []) {
    super(message ?? SEMANTIC_REVIEW_ERROR_REGISTRY[code].message);
    this.name = 'SemanticReviewError';
    this.code = code;
    this.details = details;
  }
}

/** Type guard for `SemanticReviewError` instances. */
export const isSemanticReviewError = (err: unknown): err is SemanticReviewError =>
  err instanceof SemanticReviewError;
