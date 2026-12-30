import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createInMemorySsaClient } from '#k8s-paas/ssa/memorySsaClient';
import {
  buildEphemeralPrNamespaceBundle,
  formatPrNamespaceName,
  PR_NAMESPACE_METADATA,
  provisionEphemeralPrNamespace,
} from '../prNamespace.ts';

describe('prNamespace', () => {
  it('formats DNS-1123 compliant pr-<number>-<slug> namespace names', () => {
    assert.equal(formatPrNamespaceName(391, 'Feature/My_App'), 'pr-391-feature-my-app');
    const longSlug = 'a'.repeat(80);
    const formatted = formatPrNamespaceName(42, longSlug);
    assert.equal(formatted.length, 63);
    assert.ok(formatted.startsWith('pr-42-'));
    assert.throws(() => formatPrNamespaceName(0, 'bad'), /positive integer/);
    assert.throws(() => formatPrNamespaceName(-5, 'bad'), /positive integer/);
  });

  it('generates Namespace with restricted PodSecurity, TTL annotations, ResourceQuota, and LimitRange', () => {
    const bundle = buildEphemeralPrNamespaceBundle({
      prNumber: 560,
      slug: 'web-preview',
      ttlSeconds: 3600,
      now: '2026-12-30T00:00:00.000Z',
    });

    assert.equal(bundle.namespaceName, 'pr-560-web-preview');
    assert.equal(bundle.expiresAt, '2026-12-30T01:00:00.000Z');
    assert.equal(bundle.resources.length, 3);

    const nsLabels = bundle.namespace.metadata.labels ?? {};
    const nsAnnotations = bundle.namespace.metadata.annotations ?? {};
    assert.equal(nsLabels['pod-security.kubernetes.io/enforce'], 'restricted');
    assert.equal(nsLabels[PR_NAMESPACE_METADATA.previewLabel], 'true');
    assert.equal(nsAnnotations[PR_NAMESPACE_METADATA.expiresAtAnnotation], '2026-12-30T01:00:00.000Z');
    assert.equal(nsAnnotations[PR_NAMESPACE_METADATA.prNumberAnnotation], '560');

    assert.equal(bundle.resourceQuota.kind, 'ResourceQuota');
    assert.equal(bundle.resourceQuota.metadata.namespace, 'pr-560-web-preview');
    assert.equal(bundle.limitRange.kind, 'LimitRange');
    assert.equal(bundle.limitRange.metadata.namespace, 'pr-560-web-preview');
  });

  it('provisions ephemeral PR namespace bundle through SSA executor', async () => {
    const client = createInMemorySsaClient();
    const { bundle, ssaReport } = await provisionEphemeralPrNamespace({
      prNumber: 391,
      slug: 'spa',
      now: '2026-12-30T00:00:00.000Z',
      client,
    });

    assert.equal(ssaReport.ok, true);
    assert.equal(ssaReport.appliedCount, 3);
    assert.equal(client.snapshot().length, 3);
    assert.equal(bundle.namespaceName, 'pr-391-spa');
  });
});
