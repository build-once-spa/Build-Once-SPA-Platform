import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { WorkloadDiagnostic } from '../types.ts';
import { validateContainersMap } from '../validateContainer.ts';

describe('validateContainer', () => {
  it('validates container compute limits and probes', () => {
    const errors: WorkloadDiagnostic[] = [];
    const containers = validateContainersMap(
      {
        web: {
          image: 'ghcr.io/org/web@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
          resources: { requests: { cpu: '100m', memory: '128Mi' }, limits: { cpu: '500m', memory: '512Mi' } },
          livenessProbe: { path: '/healthz', port: 8080 },
          readinessProbe: { path: '/readyz', port: 8080 },
        },
      },
      errors,
    );
    assert.equal(errors.length, 0);
    assert.equal(containers['web']?.livenessProbe.path, '/healthz');

    const badErrors: WorkloadDiagnostic[] = [];
    validateContainersMap({ web: { image: '' } }, badErrors);
    assert.equal(badErrors[0]?.code, 'INVALID_SCHEMA');
  });
});
