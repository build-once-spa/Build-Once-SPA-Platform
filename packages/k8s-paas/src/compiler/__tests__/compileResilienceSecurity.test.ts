import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveCompileContext } from '../compileContext.ts';
import { buildHpaManifest, buildNetworkPolicyManifest, buildPdbManifest } from '../compileResilienceSecurity.ts';
import { createSampleWorkloadSpec } from './goldenSnapshot.ts';

describe('compileResilienceSecurity', () => {
  it('emits HPA, PDB, and default-deny NetworkPolicy with DNS and Gateway allow rules', () => {
    const ctx = resolveCompileContext(createSampleWorkloadSpec(), {
      channel: 'prod',
      egressCidrs: ['10.20.0.0/16'],
    });
    const hpa = buildHpaManifest(ctx);
    const pdb = buildPdbManifest(ctx);
    const netpol = buildNetworkPolicyManifest(ctx);

    assert.ok(hpa);
    assert.equal(hpa.apiVersion, 'autoscaling/v2');
    assert.equal((pdb['spec'] as Record<string, unknown>)['minAvailable'], 1);
    assert.deepEqual((netpol['spec'] as Record<string, unknown>)['policyTypes'], ['Ingress', 'Egress']);
    assert.equal(((netpol['spec'] as Record<string, unknown>)['egress'] as unknown[]).length, 2);
  });
});
