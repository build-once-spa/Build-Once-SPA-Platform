import { WORKLOAD_ERROR_REGISTRY } from './workloadErrorCode.ts';
import type { WorkloadDiagnostic, WorkloadErrorCode } from './types.ts';

/** Supported `score.dev`-aligned WorkloadSpec API version. */
export const WORKLOAD_SPEC_API_VERSION = 'score.dev/v1b1' as const;

/** Structured error thrown on fail-closed `WorkloadSpec`, overlay, or OCI digest policy failures. */
export class WorkloadSpecError extends Error {
  public readonly code: WorkloadErrorCode;
  public readonly diagnostics: readonly WorkloadDiagnostic[];

  public constructor(
    code: WorkloadErrorCode,
    message?: string,
    diagnostics: readonly WorkloadDiagnostic[] = [],
  ) {
    super(message ?? WORKLOAD_ERROR_REGISTRY[code].message);
    this.name = 'WorkloadSpecError';
    this.code = code;
    this.diagnostics = diagnostics;
  }
}

/** JSON Schema (Draft 2020-12) for `score.dev`-aligned `WorkloadSpec`. */
export const WORKLOAD_SPEC_JSON_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'WorkloadSpec',
  type: 'object',
  additionalProperties: false,
  required: ['apiVersion', 'metadata', 'containers'],
  properties: {
    apiVersion: { const: WORKLOAD_SPEC_API_VERSION },
    metadata: {
      type: 'object',
      additionalProperties: false,
      required: ['name'],
      properties: {
        name: { type: 'string', pattern: '^[a-z][a-z0-9-]{0,62}$' },
        namespace: { type: 'string', pattern: '^[a-z][a-z0-9-]{0,62}$' },
        labels: { type: 'object', additionalProperties: { type: 'string' } },
        annotations: { type: 'object', additionalProperties: { type: 'string' } },
      },
    },
    containers: {
      type: 'object',
      minProperties: 1,
      additionalProperties: {
        type: 'object',
        required: ['image', 'resources', 'livenessProbe', 'readinessProbe'],
      },
    },
    service: { type: 'object' },
    resources: { type: 'object' },
    variables: { type: 'object', additionalProperties: { type: 'string' } },
    route: { type: 'object' },
    autoscaling: { type: 'object' },
    rollout: { type: 'object' },
    preview: { type: 'object' },
  },
} as const;
