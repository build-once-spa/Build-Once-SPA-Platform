import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { WorkloadDiagnostic } from '#k8s-paas/types';
import { validateAutoscaling, validateRoute } from '../validateTrafficSections.ts';

describe('validateTrafficSections', () => {
  it('validates route and autoscaling inputs and reports invalid bounds', () => {
    const errors: WorkloadDiagnostic[] = [];

    const route = validateRoute({ host: 'app.example.com', pathPrefix: '/api', tls: true }, errors);
    const auto = validateAutoscaling({
      minReplicas: 1,
      maxReplicas: 4,
      targetCpuUtilization: 75,
    }, errors);
    assert.equal(errors.length, 0);
    assert.equal(route?.pathPrefix, '/api');
    assert.equal(auto?.targetCpuUtilization, 75);

    validateRoute({ host: 'app.example.com', pathPrefix: 'no-slash' }, errors);
    validateAutoscaling({ minReplicas: 5, maxReplicas: 2 }, errors);
    assert.equal(errors.length, 2);
  });
});
