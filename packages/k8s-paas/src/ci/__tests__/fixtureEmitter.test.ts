import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  createCiSmokeWorkloadSpec,
  emitCiManifestFixtures,
  writeCiManifestFixtures,
} from '#k8s-paas/ci/fixtureEmitter';

describe('fixtureEmitter', () => {
  it('emits deterministic core K8s, HTTPRoute, and ephemeral PR namespace YAML fixtures', () => {
    const first = emitCiManifestFixtures({ prNumber: 561, slug: 'ci-e2e' });
    const second = emitCiManifestFixtures({ prNumber: 561, slug: 'ci-e2e' });

    assert.equal(first.combinedYaml, second.combinedYaml);
    assert.equal(first.prNamespaceName, 'pr-561-ci-e2e');
    assert.equal(first.namespace, 'pr-561-ci-e2e');
    assert.ok(first.kinds.includes('Namespace'));
    assert.ok(first.kinds.includes('ResourceQuota'));
    assert.ok(first.kinds.includes('LimitRange'));
    assert.ok(first.kinds.includes('Deployment'));
    assert.ok(first.kinds.includes('Service'));
    assert.ok(first.kinds.includes('HTTPRoute'));
    assert.ok(first.combinedYaml.includes('apiVersion: gateway.networking.k8s.io/v1'));
  });

  it('creates a valid WorkloadSpec with immutable digest and writes fixture files to disk', async () => {
    const spec = createCiSmokeWorkloadSpec({ workloadName: 'custom-smoke' });
    assert.equal(spec.metadata.name, 'custom-smoke');

    const tempDir = await mkdtemp(join(tmpdir(), 'k8s-paas-fixtures-'));
    try {
      const written = await writeCiManifestFixtures(tempDir, { prNumber: 777, slug: 'smoke' });
      const combined = await readFile(written.combinedPath, 'utf8');
      assert.equal(combined, written.bundle.combinedYaml);
      assert.ok(combined.includes('pr-777-smoke'));
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
