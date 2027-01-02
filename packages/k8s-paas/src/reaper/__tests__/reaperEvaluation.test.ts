import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PR_NAMESPACE_METADATA } from '#k8s-paas/preview/prNamespace';
import { evaluateNamespace, PROTECTED_SYSTEM_NAMESPACES } from '../reaperEvaluation.ts';
import type { K8sNamespaceReaperClient } from '../types.ts';

const noopClient: K8sNamespaceReaperClient = {
  async listNamespaces() {
    return [];
  },
  async deleteNamespace() {
    return 'deleted';
  },
};

describe('reaperEvaluation', () => {
  it('protects system namespaces and filters by PR number', async () => {
    assert.equal(PROTECTED_SYSTEM_NAMESPACES.has('kube-system'), true);

    const protectedDecision = await evaluateNamespace(
      { name: 'default' },
      Date.parse('2026-12-30T00:00:00.000Z'),
      { client: noopClient },
    );
    assert.equal(protectedDecision.action, 'skipped-protected');

    const filteredDecision = await evaluateNamespace(
      {
        name: 'pr-42-feat',
        labels: { [PR_NAMESPACE_METADATA.previewLabel]: 'true' },
        annotations: {
          [PR_NAMESPACE_METADATA.prNumberAnnotation]: '42',
          [PR_NAMESPACE_METADATA.expiresAtAnnotation]: '2026-12-29T00:00:00.000Z',
        },
      },
      Date.parse('2026-12-30T00:00:00.000Z'),
      { client: noopClient, prNumber: 99 },
    );
    assert.equal(filteredDecision.action, 'skipped-pr-filter');
  });
});
