import { API_SURFACE_ERROR_REGISTRY } from '../config/apiSurfaceEnums.ts';
import type { ApiSurfaceErrorCode } from './types.ts';

/** Schema version for all API surface snapshot, diff, and compliance artifacts. */
export const API_SURFACE_SCHEMA_VERSION = '1.0.0' as const;

/** Typed error thrown on invalid `.d.ts` input or SemVer compliance failures. */
export class ApiSurfaceError extends Error {
  public readonly code: ApiSurfaceErrorCode;
  public readonly details?: Readonly<Record<string, unknown>>;

  public constructor(
    code: ApiSurfaceErrorCode,
    message?: string,
    details?: Readonly<Record<string, unknown>>,
  ) {
    super(message ?? API_SURFACE_ERROR_REGISTRY[code].message);
    this.name = 'ApiSurfaceError';
    this.code = code;
    if (details !== undefined) this.details = details;
  }
}
