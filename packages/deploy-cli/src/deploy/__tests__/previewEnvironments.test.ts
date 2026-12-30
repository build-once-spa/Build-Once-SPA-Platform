import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createInMemorySsaClient, type WorkloadSpec } from '@build-once-spa/k8s-paas';
import { applyK8sPreviewEnvironment, buildK8sPreviewEnvironmentPlan } from '../previewEnvironments.ts';

const SPEC: WorkloadSpec = {
  apiVersion: 'score.dev/v1b1',
  metadata: { name: 'preview-app' },
  containers: {
    web: {
      image: `ghcr.io/example/app@sha256:${'c'.repeat(64)}`,
      resources: { requests: { cpu: '100m', memory: '128Mi' }, limits: { cpu: '500m', memory: '512Mi' } },
      livenessProbe: { path: '/healthz', port: 8080 },
      readinessProbe: { path: '/readyz', port: 8080 },
    },
  },
};

describe('previewEnvironments', () => {
  it('builds and applies pr-<number>-<slug> preview bundle with compiled workload manifests', async () => {
    const plan = buildK8sPreviewEnvironmentPlan({
      prNumber: 560,
      slug: 'ssa',
      now: '2026-12-30T00:00:00.000Z',
      spec: SPEC,
    });
    assert.equal(plan.namespaceName, 'pr-560-ssa');
    assert.equal(plan.resources.filter((r) => r.kind === 'Namespace').length, 1);

    const client = createInMemorySsaClient();
    const result = await applyK8sPreviewEnvironment({
      prNumber: 560,
      slug: 'ssa',
      now: '2026-12-30T00:00:00.000Z',
      spec: SPEC,
      client,
    });
    assert.equal(result.ssaReport.ok, true);
    assert.equal(client.snapshot().length, plan.resources.length);
  });
});
