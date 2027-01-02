import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createInMemorySsaClient,
  PR_NAMESPACE_METADATA,
  type K8sNamespaceReaperClient,
  type WorkloadSpec,
} from '@build-once-spa/k8s-paas';
import { dispatchCliCommand } from '../router/cliRouter.ts';

const SAMPLE_WORKLOAD_SPEC: WorkloadSpec = {
  apiVersion: 'score.dev/v1b1',
  metadata: { name: 'spa-shell', namespace: 'staging' },
  containers: {
    web: {
      image: `ghcr.io/example/spa@sha256:${'b'.repeat(64)}`,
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

describe('deploy-cli k8s SSA, ephemeral PR preview (#391), and TTL reaper', () => {
  it('compiles manifests via k8s plan and applies them via k8s apply with injected K8sSsaClient', async () => {
    const jsonSpec = JSON.stringify(SAMPLE_WORKLOAD_SPEC);
    const planRes = await dispatchCliCommand([
      'k8s',
      'plan',
      '--json',
      jsonSpec,
      '--channel',
      'staging',
    ]);
    assert.equal(planRes.ok, true);
    assert.equal(planRes.statusCode, 200);

    const ssaClient = createInMemorySsaClient();
    const applyRes = await dispatchCliCommand(
      [
        'k8s',
        'apply',
        '--json',
        jsonSpec,
        '--channel',
        'staging',
      ],
      { serviceOverrides: { k8sSsaClient: ssaClient } },
    );
    assert.equal(applyRes.ok, true);
    assert.equal(applyRes.statusCode, 200);
    assert.ok(ssaClient.snapshot().length >= 4);
  });

  it('provisions pr-<number>-<slug> ephemeral namespace and workload via k8s preview', async () => {
    const ssaClient = createInMemorySsaClient();
    const res = await dispatchCliCommand(
      [
        'k8s',
        'preview',
        '--pr',
        '391',
        '--slug',
        'web',
        '--ttl-seconds',
        '3600',
        '--now',
        '2026-12-30T00:00:00.000Z',
        '--json',
        JSON.stringify(SAMPLE_WORKLOAD_SPEC),
      ],
      { serviceOverrides: { k8sSsaClient: ssaClient } },
    );

    assert.equal(res.ok, true);
    const resources = ssaClient.snapshot();
    const ns = resources.find((r) => r.kind === 'Namespace');
    assert.equal(ns?.metadata.name, 'pr-391-web');
    assert.ok(resources.some((r) => r.kind === 'ResourceQuota' && r.metadata.namespace === 'pr-391-web'));
    assert.ok(resources.some((r) => r.kind === 'LimitRange' && r.metadata.namespace === 'pr-391-web'));
    assert.ok(resources.some((r) => r.kind === 'Deployment' && r.metadata.namespace === 'pr-391-web'));
  });

  it('reaps expired PR namespaces via k8s reap and returns reclaimed resources report', async () => {
    const deleted: string[] = [];
    const reaperClient: K8sNamespaceReaperClient = {
      async listNamespaces() {
        return [
          { name: 'kube-system' },
          {
            name: 'pr-391-web',
            labels: { [PR_NAMESPACE_METADATA.previewLabel]: 'true' },
            annotations: {
              [PR_NAMESPACE_METADATA.prNumberAnnotation]: '391',
              [PR_NAMESPACE_METADATA.expiresAtAnnotation]: '2026-12-29T00:00:00.000Z',
            },
            resourceUsage: { pods: 2, cpuRequests: '200m', memoryRequests: '256Mi' },
          },
        ];
      },
      async deleteNamespace(name) {
        deleted.push(name);
        return 'deleted';
      },
    };

    const res = await dispatchCliCommand(
      ['k8s', 'reap', '--now', '2026-12-30T00:00:00.000Z'],
      { serviceOverrides: { k8sReaperClient: reaperClient } },
    );

    assert.equal(res.ok, true);
    assert.deepEqual(deleted, ['pr-391-web']);
  });
});
