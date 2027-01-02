import { createEnumGuard } from '../enums/index.ts';

/** Frozen canonical HTTP `Content-Type` media type constants. */
export const CONTENT_TYPE = /*#__PURE__*/ Object.freeze({
  JSON: 'application/json',
  GITHUB_JSON: 'application/vnd.github+json',
} as const);

/** Union type of canonical HTTP media types in `CONTENT_TYPE`. */
export type ContentType = (typeof CONTENT_TYPE)[keyof typeof CONTENT_TYPE];

/** Runtime type guard validating whether an unknown value is a canonical `ContentType`. */
export const isContentType: (value: unknown) => value is ContentType =
  createEnumGuard(CONTENT_TYPE);
