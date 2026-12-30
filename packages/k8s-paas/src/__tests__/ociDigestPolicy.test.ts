import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  WORKLOAD_SPEC_API_VERSION,
  WorkloadSpecError,
  assertOciDigestPolicy,
  evaluateWorkloadOciDigests,
  parseOciImageReference,
  validateOciImagePolicy,
  type WorkloadSpec,
} from '../index.ts';

const VALID_HEX = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

const makeSpecWithImage = (image: string): WorkloadSpec => ({
  apiVersion: WORKLOAD_SPEC_API_VERSION,
  metadata: { name: 'api-gateway' },
  containers: {
    api: {
      image,
      resources: {
        requests: { cpu: '100m', memory: '128Mi' },
        limits: { cpu: '500m', memory: '512Mi' },
      },
      livenessProbe: { path: '/healthz', port: 3000 },
      readinessProbe: { path: '/readyz', port: 3000 },
    },
  },
});

describe('ociDigestPolicy', () => {
  it('parses OCI references with and without tags and digests', () => {
    const withDigest = parseOciImageReference(`ghcr.io/org/app:v1.2.3@sha256:${VALID_HEX}`);
    assert.deepEqual(withDigest, {
      repository: 'ghcr.io/org/app',
      tag: 'v1.2.3',
      digest: `sha256:${VALID_HEX}`,
      hasDigest: true,
    });

    const mutable = parseOciImageReference('ghcr.io/org/app:latest');
    assert.deepEqual(mutable, {
      repository: 'ghcr.io/org/app',
      tag: 'latest',
      hasDigest: false,
    });
  });

  it('rejects mutable tags (:latest, :main, untagged) in non-local channels with remediation', () => {
    for (const channel of ['dev', 'staging', 'prod', 'pr-42']) {
      for (const image of ['ghcr.io/org/app:latest', 'ghcr.io/org/app:main', 'nginx']) {
        const finding = validateOciImagePolicy(image, 'api', channel);
        assert.ok(finding, `expected finding for ${image} in ${channel}`);
        assert.equal(finding.code, 'MUTABLE_IMAGE_REFERENCE');
        assert.ok(finding.remediation?.includes('crane digest'));
      }
    }
  });

  it('allows mutable tags in local channel and accepts @sha256:<64-hex> everywhere', () => {
    assert.equal(validateOciImagePolicy('ghcr.io/org/app:latest', 'api', 'local'), undefined);
    assert.equal(validateOciImagePolicy('ghcr.io/org/app:latest', 'api', 'localhost'), undefined);

    const spec = makeSpecWithImage(`ghcr.io/org/app@sha256:${VALID_HEX}`);
    assert.deepEqual(evaluateWorkloadOciDigests(spec, 'prod'), []);
    assert.doesNotThrow(() => assertOciDigestPolicy(spec, 'prod'));
  });

  it('throws WorkloadSpecError for malformed sha256 digests', () => {
    const badSpec = makeSpecWithImage('ghcr.io/org/app@sha256:not-64-hex');
    assert.throws(
      () => assertOciDigestPolicy(badSpec, 'prod'),
      (err: unknown) => err instanceof WorkloadSpecError && err.code === 'INVALID_IMAGE_DIGEST',
    );
  });
});
