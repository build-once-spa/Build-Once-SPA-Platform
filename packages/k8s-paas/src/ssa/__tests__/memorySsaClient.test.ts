import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createInMemorySsaClient } from '../memorySsaClient.ts';

describe('memorySsaClient', () => {
  it('tracks field-level ownership and detects conflicts unless force is true', async () => {
    const client = createInMemorySsaClient([
      {
        manager: 'kubectl-edit',
        resource: {
          apiVersion: 'v1',
          kind: 'ConfigMap',
          metadata: { name: 'cfg', namespace: 'default' },
          data: { key: 'v1' },
        },
      },
    ]);

    const conflictOutcome = await client.apply({
      fieldManager: 'build-once-spa-k8s-paas',
      dryRun: false,
      force: false,
      resource: {
        apiVersion: 'v1',
        kind: 'ConfigMap',
        metadata: { name: 'cfg', namespace: 'default' },
        data: { key: 'v2' },
      },
    });
    assert.equal(conflictOutcome.status, 'conflict');
    assert.equal(conflictOutcome.conflicts?.[0]?.currentManager, 'kubectl-edit');

    const forcedOutcome = await client.apply({
      fieldManager: 'build-once-spa-k8s-paas',
      dryRun: false,
      force: true,
      resource: {
        apiVersion: 'v1',
        kind: 'ConfigMap',
        metadata: { name: 'cfg', namespace: 'default' },
        data: { key: 'v2' },
      },
    });
    assert.equal(forcedOutcome.status, 'applied');
    assert.equal(client.snapshot().length, 1);
  });
});
