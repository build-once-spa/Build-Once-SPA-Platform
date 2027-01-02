import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { WorkloadDiagnostic } from '../types.ts';
import {
  validateAutoscaling,
  validateResources,
  validateRoute,
  validateService,
} from '../validateSections.ts';

describe('validateSections', () => {
  it('validates service, resources, route, and autoscaling sections', () => {
    const errors: WorkloadDiagnostic[] = [];
    const svc = validateService({
      ports: {
        http: {
          port: 80,
          targetPort: 8080,
          protocol: 'TCP',
        }
      }
    }, errors);
    const res = validateResources({ cache: { type: 'redis', class: 'small' } }, errors);
    const route = validateRoute({ host: 'app.example.com', pathPrefix: '/', tls: true }, errors);
    const auto = validateAutoscaling({ minReplicas: 1, maxReplicas: 5 }, errors);

    assert.equal(errors.length, 0);
    assert.equal(svc?.ports['http']?.port, 80);
    assert.equal(res?.['cache']?.type, 'redis');
    assert.equal(route?.host, 'app.example.com');
    assert.equal(auto?.maxReplicas, 5);
  });
});
