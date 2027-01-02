import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PR_NAMESPACE_METADATA } from '#k8s-paas/preview/prNamespace';
import { reapExpiredPrNamespaces } from '../ttlReaper.ts';
import type { K8sNamespaceRecord, K8sNamespaceReaperClient } from '../types.ts';

const createMockReaperClient = (records: readonly K8sNamespaceRecord[]): K8sNamespaceReaperClient & { deleted: string[] } => {
  const deleted: string[] = [];
  return {
    deleted,
    async listNamespaces() {
      return records;
    },
    async deleteNamespace(name) {
      deleted.push(name);
      return 'deleted';
    },
  };
};

describe('ttlReaper', () => {
  it('deletes only expired PR namespaces and never touches protected or non-PR namespaces', async () => {
    const client = createMockReaperClient([
      { name: 'kube-system', annotations: { [PR_NAMESPACE_METADATA.expiresAtAnnotation]: '2020-01-01T00:00:00.000Z' } },
      { name: 'default', annotations: { [PR_NAMESPACE_METADATA.expiresAtAnnotation]: '2020-01-01T00:00:00.000Z' } },
      {
        name: 'prod-app',
        labels: { [PR_NAMESPACE_METADATA.previewLabel]: 'true' },
        annotations: { [PR_NAMESPACE_METADATA.expiresAtAnnotation]: '2020-01-01T00:00:00.000Z' },
      },
      {
        name: 'pr-101-expired',
        labels: { [PR_NAMESPACE_METADATA.previewLabel]: 'true' },
        annotations: { [PR_NAMESPACE_METADATA.prNumberAnnotation]: '101', [PR_NAMESPACE_METADATA.expiresAtAnnotation]: '2026-12-29T12:00:00.000Z' },
        resourceUsage: { pods: 3, cpuRequests: '300m', memoryRequests: '384Mi' },
      },
      {
        name: 'pr-102-active',
        labels: { [PR_NAMESPACE_METADATA.previewLabel]: 'true' },
        annotations: { [PR_NAMESPACE_METADATA.prNumberAnnotation]: '102', [PR_NAMESPACE_METADATA.expiresAtAnnotation]: '2026-12-31T12:00:00.000Z' },
      },
      {
        name: 'pr-103-missing-ttl',
        labels: { [PR_NAMESPACE_METADATA.previewLabel]: 'true' },
        annotations: { [PR_NAMESPACE_METADATA.prNumberAnnotation]: '103' },
      },
      {
        name: 'pr-104-terminating',
        phase: 'Terminating',
        labels: { [PR_NAMESPACE_METADATA.previewLabel]: 'true' },
        annotations: { [PR_NAMESPACE_METADATA.prNumberAnnotation]: '104', [PR_NAMESPACE_METADATA.expiresAtAnnotation]: '2026-12-29T12:00:00.000Z' },
      },
    ]);

    const report = await reapExpiredPrNamespaces({
      client,
      now: '2026-12-30T00:00:00.000Z',
    });

    assert.deepEqual(client.deleted, ['pr-101-expired']);
    assert.equal(report.scannedCount, 7);
    assert.equal(report.deletedCount, 1);
    assert.equal(report.expiredCount, 2); // pr-101-expired + pr-104-terminating
    assert.deepEqual(report.reclaimedNamespaces, ['pr-101-expired']);
    assert.equal(report.reclaimedResources.totalPods, 3);
    assert.deepEqual(report.reclaimedResources.cpuRequests, ['300m']);
    assert.deepEqual(report.reclaimedResources.memoryRequests, ['384Mi']);
    assert.equal(report.decisions.find((d) => d.namespace === 'kube-system')?.action, 'skipped-protected');
    assert.equal(report.decisions.find((d) => d.namespace === 'default')?.action, 'skipped-protected');
    assert.equal(report.decisions.find((d) => d.namespace === 'prod-app')?.action, 'skipped-non-pr');
    assert.equal(report.decisions.find((d) => d.namespace === 'pr-102-active')?.action, 'skipped-not-expired');
    assert.equal(report.decisions.find((d) => d.namespace === 'pr-103-missing-ttl')?.action, 'skipped-invalid-ttl');
    assert.equal(report.decisions.find((d) => d.namespace === 'pr-104-terminating')?.action, 'already-terminating');
  });

  it('supports dryRun without deleting namespaces', async () => {
    const client = createMockReaperClient([
      {
        name: 'pr-200-dry',
        labels: { [PR_NAMESPACE_METADATA.previewLabel]: 'true' },
        annotations: { [PR_NAMESPACE_METADATA.prNumberAnnotation]: '200', [PR_NAMESPACE_METADATA.expiresAtAnnotation]: '2026-12-29T00:00:00.000Z' },
        resourceUsage: { pods: 2, cpuRequests: '200m', memoryRequests: '256Mi' },
      },
    ]);

    const report = await reapExpiredPrNamespaces({
      client,
      now: '2026-12-30T00:00:00.000Z',
      dryRun: true,
    });

    assert.deepEqual(client.deleted, []);
    assert.equal(report.dryRun, true);
    assert.equal(report.deletedCount, 0);
    assert.deepEqual(report.reclaimedNamespaces, ['pr-200-dry']);
    assert.equal(report.decisions[0]?.action, 'would-delete');
  });
});
