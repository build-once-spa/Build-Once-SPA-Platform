import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { WorkloadDiagnostic } from '../types.ts';
import { validateProbe } from '../validateProbe.ts';

describe('validateProbe', () => {
  it('validates probe path and port bounds', () => {
    const errors: WorkloadDiagnostic[] = [];
    const probe = validateProbe({
      path: '/readyz',
      port: 8080,
      periodSeconds: 5,
    }, 'readinessProbe', errors);
    assert.deepEqual(probe, { path: '/readyz', port: 8080, periodSeconds: 5 });
    assert.equal(errors.length, 0);

    validateProbe({ path: 'no-slash', port: 70000 }, 'livenessProbe', errors);
    assert.equal(errors[0]?.code, 'INVALID_SCHEMA');
  });
});
