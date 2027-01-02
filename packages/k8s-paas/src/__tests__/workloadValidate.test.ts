import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  WORKLOAD_SPEC_API_VERSION,
  WORKLOAD_SPEC_JSON_SCHEMA,
  WorkloadSpecError,
  assertValidWorkloadSpec,
  toContainerWorkloadPort,
  validateWorkloadSpec,
  type WorkloadSpec,
} from '../index.ts';

const VALID_DIGEST = 'sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

const makeValidSpec = (): WorkloadSpec => ({
  apiVersion: WORKLOAD_SPEC_API_VERSION,
  metadata: { name: 'media-web', namespace: 'media-prod' },
  containers: {
    web: {
      image: `ghcr.io/build-once-spa/media-web@${VALID_DIGEST}`,
      resources: {
        requests: { cpu: '100m', memory: '128Mi' },
        limits: { cpu: '500m', memory: '512Mi' },
      },
      livenessProbe: { path: '/healthz', port: 8080, periodSeconds: 10 },
      readinessProbe: { path: '/readyz', port: 8080, periodSeconds: 5 },
      variables: { LOG_LEVEL: 'info' },
    },
  },
  service: { ports: { http: { port: 80, targetPort: 8080, protocol: 'TCP' } } },
  resources: { db: { type: 'postgres', class: 'small' } },
  variables: { APP_MODE: 'spa' },
  route: {
    host: 'app.example.com',
    pathPrefix: '/',
    tls: true,
    splitCacheHeaders: true,
  },
  autoscaling: { minReplicas: 2, maxReplicas: 10, targetCpuUtilization: 70 },
  rollout: { maxSurge: '25%', maxUnavailable: 0 },
});

describe('validateWorkloadSpec', () => {
  it('validates a score.dev-aligned WorkloadSpec and projects ContainerWorkloadPort', () => {
    const raw = makeValidSpec();
    const result = validateWorkloadSpec(raw, { channel: 'prod' });

    assert.equal(result.valid, true);
    assert.equal(result.errors.length, 0);
    assert.equal(WORKLOAD_SPEC_JSON_SCHEMA.properties.apiVersion.const, 'score.dev/v1b1');
    assert.ok(result.spec);
    assert.ok(result.port);

    const port = toContainerWorkloadPort(result.spec);
    assert.equal(port.workloadName, 'media-web');
    assert.equal(port.imageDigest, raw.containers['web']?.image);
    assert.deepEqual(port.ports, [80]);
    assert.equal(port.ingress?.host, 'app.example.com');
    assert.equal(port.autoscaling?.minReplicas, 2);
  });

  it('rejects unknown top-level keys and missing probes/resources', () => {
    const invalid = {
      ...makeValidSpec(),
      podSpec: { hostNetwork: true },
    };
    const res = validateWorkloadSpec(invalid);
    assert.equal(res.valid, false);
    assert.ok(res.errors.some((e) => e.code === 'UNKNOWN_KEY' && e.path === 'podSpec'));

    assert.throws(
      () => assertValidWorkloadSpec({
        apiVersion: 'score.dev/v1b1',
        metadata: { name: 'bad' },
        containers: {},
      }),
      (err: unknown) => err instanceof WorkloadSpecError && err.code === 'INVALID_SCHEMA',
    );
  });

  it('rejects secrets in container or top-level variables', () => {
    const spec = makeValidSpec();
    const withSecret = {
      ...spec,
      variables: { API_TOKEN: 'super-secret-value' },
    };
    const res = validateWorkloadSpec(withSecret);
    assert.equal(res.valid, false);
    assert.equal(res.errors[0]?.code, 'SECRET_LEAK');
    assert.ok(res.errors[0]?.remediation?.includes('StatefulResourceClaimPort'));
  });

  it('rejects invalid autoscaling bounds where minReplicas > maxReplicas', () => {
    const spec = {
      ...makeValidSpec(),
      autoscaling: { minReplicas: 5, maxReplicas: 2 },
    };
    const res = validateWorkloadSpec(spec);
    assert.equal(res.valid, false);
    assert.equal(res.errors[0]?.code, 'INVALID_SCHEMA');
    assert.equal(res.errors[0]?.path, 'autoscaling');
  });
});
