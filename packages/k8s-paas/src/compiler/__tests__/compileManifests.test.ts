import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mergeWorkloadChannelOverlay } from '#k8s-paas/channelOverlay';
import type { WorkloadSpec } from '#k8s-paas/types';
import { compileK8sManifests } from '../compileManifests.ts';
import { createSampleWorkloadSpec, GOLDEN_NAMESPACE_AND_DEPLOYMENT_YAML } from './goldenSnapshot.ts';

describe('compileK8sManifests', () => {
  it('emits deterministic byte-identical manifests matching golden Deployment and Namespace snapshot', () => {
    const first = compileK8sManifests(createSampleWorkloadSpec(), { channel: 'prod' });
    const second = compileK8sManifests(createSampleWorkloadSpec(), { channel: 'prod' });

    assert.equal(first.yaml, second.yaml);
    assert.equal(first.json, second.json);
    assert.deepEqual(
      first.resources.map((r) => r.kind),
      [
        'Namespace',
        'Deployment',
        'Service',
        'HTTPRoute',
        'HorizontalPodAutoscaler',
        'PodDisruptionBudget',
        'NetworkPolicy',
      ],
    );
    assert.equal(
      first.yaml.slice(0, GOLDEN_NAMESPACE_AND_DEPLOYMENT_YAML.length),
      GOLDEN_NAMESPACE_AND_DEPLOYMENT_YAML,
    );
  });

  it('compiles ResolvedWorkloadOverlay and enforces PDB maxUnavailable when minReplicas is 1', () => {
    const overlay = mergeWorkloadChannelOverlay(
      {
        base: createSampleWorkloadSpec(),
        channels: {
          staging: {
            metadata: { namespace: 'media-staging' },
            autoscaling: { minReplicas: 1, maxReplicas: 4, targetCpuUtilization: 80 },
            route: { host: 'staging.example.com', pathPrefix: '/', canaryWeight: 50 },
          },
        },
      },
      { channel: 'staging' },
    );

    const compiled = compileK8sManifests(overlay, { egressCidrs: ['10.20.0.0/16'] });
    const pdb = compiled.byKind['PodDisruptionBudget']?.[0];

    assert.equal(compiled.namespace, 'media-staging');
    assert.equal(pdb?.['spec'] && (pdb['spec'] as Record<string, unknown>)['maxUnavailable'], 1);
  });

  it('rejects mutable image references in non-local channels', () => {
    const mutableSpec = createSampleWorkloadSpec();
    const baseWeb = mutableSpec.containers['web'];
    assert.ok(baseWeb);
    const withLatest: WorkloadSpec = {
      ...mutableSpec,
      containers: {
        web: { ...baseWeb, image: 'ghcr.io/build-once-spa/media-web:latest' },
      },
    };

    assert.throws(
      () => compileK8sManifests(withLatest, { channel: 'prod' }),
      { name: 'WorkloadSpecError', message: /Mutable image reference/ },
    );
  });
});
