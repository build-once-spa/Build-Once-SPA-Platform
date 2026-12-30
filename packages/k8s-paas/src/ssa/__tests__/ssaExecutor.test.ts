import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { compileK8sManifests } from '#k8s-paas/compiler/compileManifests';
import type { WorkloadSpec } from '#k8s-paas/types';
import { createInMemorySsaClient } from '../memorySsaClient.ts';
import { executeSsaApply, formatSsaConflictSummary, K8S_SSA_FIELD_MANAGER } from '../ssaExecutor.ts';

const SAMPLE_SPEC: WorkloadSpec = {
  apiVersion: 'score.dev/v1b1',
  metadata: { name: 'web-app', namespace: 'staging' },
  containers: {
    web: {
      image: `ghcr.io/example/web@sha256:${'a'.repeat(64)}`,
      resources: {
        requests: { cpu: '100m', memory: '128Mi' },
        limits: { cpu: '500m', memory: '512Mi' },
      },
      livenessProbe: { path: '/healthz', port: 8080 },
      readinessProbe: { path: '/readyz', port: 8080 },
    },
  },
  service: { ports: { http: { port: 80, targetPort: 8080 } } },
};

describe('ssaExecutor', () => {
  it('runs dry-run preflight then applies compiled manifests with dedicated fieldManager', async () => {
    const compiled = compileK8sManifests(SAMPLE_SPEC, { channel: 'staging' });
    const client = createInMemorySsaClient();
    const seenDryRuns: boolean[] = [];
    const seenManagers: string[] = [];

    const report = await executeSsaApply(compiled, {
      client: {
        async apply(req) {
          seenDryRuns.push(req.dryRun);
          seenManagers.push(req.fieldManager);
          return client.apply(req);
        },
      },
    });

    assert.equal(report.ok, true);
    assert.equal(report.dryRunOnly, false);
    assert.equal(report.fieldManager, K8S_SSA_FIELD_MANAGER);
    assert.equal(report.appliedCount, compiled.resources.length);
    assert.equal(report.conflictCount, 0);
    assert.ok(seenManagers.every((m) => m === 'build-once-spa-k8s-paas'));
    assert.equal(seenDryRuns.filter(Boolean).length, compiled.resources.length);
    assert.equal(seenDryRuns.filter((d) => !d).length, compiled.resources.length);
    assert.equal(client.snapshot().length, compiled.resources.length);

    const secondPass = await executeSsaApply(compiled, { client });
    assert.equal(secondPass.ok, true);
    assert.equal(secondPass.unchangedCount, compiled.resources.length);
  });

  it('aborts live apply on dry-run preflight conflict and formats deterministic conflict summary', async () => {
    const compiled = compileK8sManifests(SAMPLE_SPEC, { channel: 'staging' });
    const deployment = compiled.byKind['Deployment']?.[0];
    assert.ok(deployment);

    const mutatedDeployment = {
      ...deployment,
      spec: { ...(deployment['spec'] as Record<string, unknown>), replicas: 9 },
    };
    const client = createInMemorySsaClient([{ resource: mutatedDeployment, manager: 'kubectl-edit' }]);

    const report = await executeSsaApply(compiled, { client });
    assert.equal(report.ok, false);
    assert.ok(report.conflictCount >= 1);
    assert.ok(report.conflicts.some((c) => c.currentManager === 'kubectl-edit' && c.kind === 'Deployment'));
    assert.ok(report.results.every((r) => r.phase === 'dry-run'));

    const summary = formatSsaConflictSummary(report);
    assert.match(summary, /Deployment\/staging\/web-app/);
    assert.match(summary, /owner="kubectl-edit"/);

    const forced = await executeSsaApply(compiled, { client, force: true });
    assert.equal(forced.ok, true);
    assert.equal(forced.conflictCount, 0);
  });

  it('supports dryRun-only mode without mutating cluster state', async () => {
    const compiled = compileK8sManifests(SAMPLE_SPEC, { channel: 'staging' });
    const client = createInMemorySsaClient();

    const report = await executeSsaApply(compiled, { client, dryRun: true });
    assert.equal(report.ok, true);
    assert.equal(report.dryRunOnly, true);
    assert.equal(client.snapshot().length, 0);
  });
});
