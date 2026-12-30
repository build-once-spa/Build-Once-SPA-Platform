import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveCompileContext } from '../compileContext.ts';
import { buildDeploymentManifest } from '../compileWorkloadCore.ts';
import { createSampleWorkloadSpec } from './goldenSnapshot.ts';

describe('compileWorkloadCore', () => {
  it('emits hardened Deployment with non-root securityContext and readOnlyRootFilesystem', () => {
    const ctx = resolveCompileContext(createSampleWorkloadSpec(), { channel: 'prod' });
    const deployment = buildDeploymentManifest(ctx);
    const podSpec = (deployment['spec'] as { template: { spec: Record<string, unknown> } }).template.spec;
    const containers = podSpec['containers'] as Record<string, unknown>[];
    const web = containers[0];

    assert.equal(deployment.kind, 'Deployment');
    assert.equal(podSpec['automountServiceAccountToken'], false);
    assert.ok(web);
    assert.deepEqual((web['securityContext'] as Record<string, unknown>)['readOnlyRootFilesystem'], true);
    assert.deepEqual((web['securityContext'] as Record<string, unknown>)['runAsNonRoot'], true);
    assert.deepEqual((web['securityContext'] as Record<string, unknown>)['capabilities'], { drop: ['ALL'] });
  });
});
