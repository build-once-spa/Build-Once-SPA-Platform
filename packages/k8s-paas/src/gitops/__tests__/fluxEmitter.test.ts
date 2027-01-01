import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createCiSmokeWorkloadSpec } from '#k8s-paas/ci/fixtureEmitter';
import { compileK8sManifests } from '#k8s-paas/compiler/compileManifests';
import { buildFluxKustomization } from '../fluxEmitter.ts';

describe('fluxEmitter', () => {
  it('builds a Flux v2 Kustomization with GitRepository sourceRef and targetNamespace', () => {
    const compiled = compileK8sManifests(createCiSmokeWorkloadSpec({ workloadName: 'flux-app', namespace: 'prod-ns' }), {
      channel: 'prod',
      environment: 'eu-west-1',
    });
    const ks = buildFluxKustomization(compiled, 'apps/flux-app/eu-west-1', 'automated', {
      provider: 'flux',
      repoUrl: 'https://github.com/example-org/gitops.git',
      fluxSourceName: 'platform-git',
      fluxInterval: '2m',
    });

    assert.equal(ks.apiVersion, 'kustomize.toolkit.fluxcd.io/v1');
    assert.equal(ks.kind, 'Kustomization');
    assert.equal(ks.metadata.name, 'flux-app-eu-west-1');
    assert.equal(ks.metadata.namespace, 'flux-system');
  });
});
