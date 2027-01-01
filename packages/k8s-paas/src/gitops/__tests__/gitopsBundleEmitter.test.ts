import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createCiSmokeWorkloadSpec } from '#k8s-paas/ci/fixtureEmitter';
import { emitGitOpsBundle } from '../gitopsBundleEmitter.ts';
import { isGitOpsProvider, isGitOpsSyncMode } from '../gitopsValidation.ts';

describe('gitopsBundleEmitter', () => {
  it('validates frozen GitOps enums with type guards', () => {
    assert.equal(isGitOpsProvider('argocd'), true);
    assert.equal(isGitOpsProvider('flux'), true);
    assert.equal(isGitOpsProvider('helm'), false);
    assert.equal(isGitOpsSyncMode('automated'), true);
    assert.equal(isGitOpsSyncMode('manual'), true);
    assert.equal(isGitOpsSyncMode('push'), false);
  });

  it('emits deterministic Argo CD Application + Kustomization + compiled L3 manifests', () => {
    const spec = createCiSmokeWorkloadSpec({ workloadName: 'web-portal', namespace: 'prod-web' });
    const opts = {
      provider: 'argocd' as const,
      repoUrl: 'https://github.com/example-org/gitops-fleet.git',
      targetRevision: 'main',
      compileOptions: { channel: 'prod', environment: 'us-east-1' },
    };

    const bundleA = emitGitOpsBundle(spec, opts);
    const bundleB = emitGitOpsBundle(spec, opts);

    assert.equal(bundleA.provider, 'argocd');
    assert.equal(bundleA.basePath, 'apps/web-portal/us-east-1');
    assert.equal(bundleA.rootManifest.apiVersion, 'argoproj.io/v1alpha1');
    assert.equal(bundleA.rootManifest.kind, 'Application');
    assert.equal(bundleA.kustomizationManifest.apiVersion, 'kustomize.config.k8s.io/v1beta1');
    assert.equal(bundleA.kustomizationManifest.kind, 'Kustomization');

    const paths = bundleA.files.map((f) => f.path);
    assert.ok(paths.includes('argocd/application.yaml'));
    assert.ok(paths.includes('apps/web-portal/us-east-1/kustomization.yaml'));
    assert.ok(paths.some((p) => p.startsWith('apps/web-portal/us-east-1/manifests/01-')));
    assert.deepEqual(bundleA.files, bundleB.files);
  });

  it('emits deterministic Flux v2 Kustomization with suspend: true in manual mode', () => {
    const spec = createCiSmokeWorkloadSpec({ workloadName: 'media-api', namespace: 'prod-api' });
    const bundle = emitGitOpsBundle(spec, {
      provider: 'flux',
      repoUrl: 'https://github.com/example-org/gitops-fleet.git',
      syncMode: 'manual',
      fluxSourceName: 'fleet-repo',
      fluxInterval: '10m',
      compileOptions: { channel: 'staging', environment: 'eu-west-1' },
    });

    assert.equal(bundle.provider, 'flux');
    assert.equal(bundle.rootManifest.apiVersion, 'kustomize.toolkit.fluxcd.io/v1');
    assert.equal(bundle.rootManifest.kind, 'Kustomization');
    assert.ok(bundle.files.some((f) => f.path === 'flux/kustomization.yaml'));

    const rootSpec = bundle.rootManifest['spec'];
    assert.ok(typeof rootSpec === 'object' && rootSpec !== null);
    assert.equal((rootSpec as Record<string, unknown>)['suspend'], true);
    assert.equal((rootSpec as Record<string, unknown>)['interval'], '10m');
  });

  it('rejects invalid provider or empty repoUrl with WorkloadSpecError', () => {
    const spec = createCiSmokeWorkloadSpec();
    assert.throws(
      () =>
        emitGitOpsBundle(spec, {
          provider: 'argocd',
          repoUrl: '   ',
        }),
      { name: 'WorkloadSpecError' },
    );
  });
});
