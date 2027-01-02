import { createEnumGuard } from '../enums/index.ts';

/** Frozen canonical HTTP request method constants. */
export const HTTP_METHOD = /*#__PURE__*/ Object.freeze({
  GET: 'GET',
  POST: 'POST',
  PUT: 'PUT',
  PATCH: 'PATCH',
  DELETE: 'DELETE',
  HEAD: 'HEAD',
} as const);

/** Union type of canonical HTTP request methods in `HTTP_METHOD`. */
export type HttpMethod = (typeof HTTP_METHOD)[keyof typeof HTTP_METHOD];

/** Runtime type guard validating whether an unknown value is a canonical `HttpMethod`. */
export const isHttpMethod: (value: unknown) => value is HttpMethod = createEnumGuard(HTTP_METHOD);
