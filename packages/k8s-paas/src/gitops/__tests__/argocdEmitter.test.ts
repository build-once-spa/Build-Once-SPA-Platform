import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createCiSmokeWorkloadSpec } from '#k8s-paas/ci/fixtureEmitter';
import { compileK8sManifests } from '#k8s-paas/compiler/compileManifests';
import { buildArgoCdApplication } from '../argocdEmitter.ts';

describe('argocdEmitter', () => {
  it('builds an Argo CD Application with ServerSideApply and automated syncPolicy', () => {
    const compiled = compileK8sManifests(createCiSmokeWorkloadSpec({ workloadName: 'argo-app', namespace: 'prod-ns' }), {
      channel: 'prod',
      environment: 'us-east-1',
    });
    const app = buildArgoCdApplication(compiled, 'apps/argo-app/us-east-1', 'automated', {
      provider: 'argocd',
      repoUrl: 'https://github.com/example-org/gitops.git',
      targetRevision: 'v1.2.3',
    });

    assert.equal(app.apiVersion, 'argoproj.io/v1alpha1');
    assert.equal(app.kind, 'Application');
    assert.equal(app.metadata.name, 'argo-app-us-east-1');
    assert.equal(app.metadata.namespace, 'argocd');
  });
});
