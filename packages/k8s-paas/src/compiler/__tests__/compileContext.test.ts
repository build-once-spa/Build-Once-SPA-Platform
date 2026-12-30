import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildNamespaceManifest, resolveCompileContext } from '../compileContext.ts';
import { createSampleWorkloadSpec } from './goldenSnapshot.ts';

describe('compileContext', () => {
  it('resolves deterministic context and restricted PodSecurity Namespace', () => {
    const ctx = resolveCompileContext(createSampleWorkloadSpec(), {
      channel: 'prod',
      egressCidrs: ['10.2.0.0/16', '10.1.0.0/16'],
    });
    const ns = buildNamespaceManifest(ctx);

    assert.equal(ctx.namespace, 'media-prod');
    assert.equal(ctx.primaryPort, 80);
    assert.deepEqual(ctx.egressCidrs, ['10.1.0.0/16', '10.2.0.0/16']);
    assert.equal(ns.metadata.labels?.['pod-security.kubernetes.io/enforce'], 'restricted');
  });

  it('rejects invalid Kubernetes namespace overrides', () => {
    assert.throws(
      () => resolveCompileContext(createSampleWorkloadSpec(), { namespace: 'INVALID_NS' }),
      { name: 'WorkloadSpecError', message: /Invalid Kubernetes namespace/ },
    );
  });
});
