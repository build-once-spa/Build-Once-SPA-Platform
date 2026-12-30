import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  WORKLOAD_SPEC_API_VERSION,
  WorkloadSpecError,
  applyReleaseChannelToWorkload,
  mergeWorkloadChannelOverlay,
  type WorkloadSpec,
} from '../index.ts';

const BASE_DIGEST = 'sha256:1111111111111111111111111111111111111111111111111111111111111111';
const PROD_DIGEST = 'sha256:2222222222222222222222222222222222222222222222222222222222222222';
const PR_DIGEST = 'sha256:3333333333333333333333333333333333333333333333333333333333333333';

const makeBaseSpec = (): WorkloadSpec => ({
  apiVersion: WORKLOAD_SPEC_API_VERSION,
  metadata: { name: 'spa-edge' },
  containers: {
    web: {
      image: `ghcr.io/build-once-spa/spa-edge@${BASE_DIGEST}`,
      resources: {
        requests: { cpu: '100m', memory: '128Mi' },
        limits: { cpu: '500m', memory: '512Mi' },
      },
      livenessProbe: { path: '/healthz', port: 8080 },
      readinessProbe: { path: '/readyz', port: 8080 },
      variables: { LOG_LEVEL: 'info', FEATURE_FLAG: 'off' },
    },
  },
  autoscaling: { minReplicas: 1, maxReplicas: 3 },
  route: { host: 'dev.example.com', pathPrefix: '/', tls: true },
});

describe('channelOverlay', () => {
  it('merges base -> channel -> env deterministically without mutating baseSpec', () => {
    const base = makeBaseSpec();
    const baseSnapshot = JSON.stringify(base);

    const resolved = mergeWorkloadChannelOverlay(
      {
        base,
        channels: {
          dev: { autoscaling: { minReplicas: 1, maxReplicas: 2 } },
          staging: { route: { host: 'staging.example.com' } },
          prod: {
            containers: { web: { image: `ghcr.io/build-once-spa/spa-edge@${PROD_DIGEST}` } },
            autoscaling: { minReplicas: 3, maxReplicas: 20 },
          },
          'pr-128': {
            containers: { web: { image: `ghcr.io/build-once-spa/spa-edge@${PR_DIGEST}` } },
            preview: { ttlSeconds: 86400, robotsNoIndex: true },
          },
        },
        environments: {
          'us-east-1': {
            containers: { web: { variables: { LOG_LEVEL: 'warn' } } },
          },
        },
      },
      { channel: 'prod', env: 'us-east-1' },
    );

    assert.equal(JSON.stringify(base), baseSnapshot);
    assert.deepEqual(resolved.precedence, ['base', 'channel', 'env']);
    assert.equal(resolved.spec.containers['web']?.image, `ghcr.io/build-once-spa/spa-edge@${PROD_DIGEST}`);
    assert.equal(resolved.spec.containers['web']?.variables?.['LOG_LEVEL'], 'warn');
    assert.equal(resolved.spec.containers['web']?.variables?.['FEATURE_FLAG'], 'off');
    assert.equal(resolved.spec.autoscaling?.minReplicas, 3);
    assert.equal(resolved.sources['containers.web.image'], 'channel');
    assert.equal(resolved.sources['containers.web.variables.LOG_LEVEL'], 'env');
    assert.equal(resolved.sources['containers.web.variables.FEATURE_FLAG'], 'base');
  });

  it('integrates with #390 ResolvedReleaseChannel and enforces OCI digest policy per channel', () => {
    const base = makeBaseSpec();
    const resolvedPr = applyReleaseChannelToWorkload(base, {
      channel: 'pr-128',
      environment: 'preview',
      config: {
        route: { host: 'pr-128.preview.example.com', pathPrefix: '/' },
        preview: { ttlSeconds: 3600, robotsNoIndex: true },
      },
    });
    assert.equal(resolvedPr.port.ingress?.host, 'pr-128.preview.example.com');
    assert.equal(resolvedPr.port.preview?.robotsNoIndex, true);

    assert.throws(
      () =>
        applyReleaseChannelToWorkload(base, {
          channel: 'staging',
          config: { containers: { web: { image: 'ghcr.io/build-once-spa/spa-edge:latest' } } },
        }),
      (err: unknown) => err instanceof WorkloadSpecError && err.code === 'MUTABLE_IMAGE_REFERENCE',
    );
  });
});
