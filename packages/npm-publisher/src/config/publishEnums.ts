import { createEnumGuard } from './enumGuard.ts';

/** Frozen runtime enum-object for per-package topological publish plan actions. */
export const PUBLISH_ACTION = /*#__PURE__*/ Object.freeze({
  PUBLISH: 'publish',
  SKIP_EXISTING: 'skip-existing',
  INVALID: 'invalid',
} as const);

/** Per-package topological publish plan decision. */
export type PublishAction = (typeof PUBLISH_ACTION)[keyof typeof PUBLISH_ACTION];

/** Runtime type guard validating whether an unknown value is a `PublishAction`. */
export const isPublishAction: (value: unknown) => value is PublishAction =
  createEnumGuard(PUBLISH_ACTION);

/** Frozen runtime enum-object for per-package execution result statuses. */
export const PUBLISH_RESULT_STATUS = /*#__PURE__*/ Object.freeze({
  PUBLISHED: 'published',
  DRY_RUN: 'dry-run',
  SKIPPED: 'skipped',
  FAILED: 'failed',
} as const);

/** Execution outcome status for a single package processed during `executePublishPlan`. */
export type PublishResultStatus =
  (typeof PUBLISH_RESULT_STATUS)[keyof typeof PUBLISH_RESULT_STATUS];

/** Runtime type guard validating whether an unknown value is a `PublishResultStatus`. */
export const isPublishResultStatus: (value: unknown) => value is PublishResultStatus =
  createEnumGuard(PUBLISH_RESULT_STATUS);
