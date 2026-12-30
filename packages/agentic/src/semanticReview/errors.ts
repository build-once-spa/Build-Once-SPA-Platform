import type { SemanticReviewErrorCode } from './types.ts';

/** Explicit fail-closed error thrown by semantic review operations. */
export class SemanticReviewError extends Error {
  readonly code: SemanticReviewErrorCode;
  readonly details: readonly string[];

  constructor(code: SemanticReviewErrorCode, message: string, details: readonly string[] = []) {
    super(message);
    this.name = 'SemanticReviewError';
    this.code = code;
    this.details = details;
  }
}

/** Type guard for `SemanticReviewError` instances. */
export const isSemanticReviewError = (err: unknown): err is SemanticReviewError =>
  err instanceof SemanticReviewError;
