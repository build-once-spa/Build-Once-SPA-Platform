import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveCompileContext } from '../compileContext.ts';
import { buildHttpRouteManifest, buildServiceManifest } from '../compileTrafficResources.ts';
import { createSampleWorkloadSpec } from './goldenSnapshot.ts';

describe('compileTrafficResources', () => {
  it('emits ClusterIP Service and Gateway API HTTPRoute', () => {
    const ctx = resolveCompileContext(createSampleWorkloadSpec(), {
      channel: 'prod',
      gatewayName: 'edge-gw',
      gatewayNamespace: 'envoy-gateway',
    });
    const svc = buildServiceManifest(ctx);
    const route = buildHttpRouteManifest(ctx);

    assert.equal(svc.kind, 'Service');
    assert.equal((svc['spec'] as Record<string, unknown>)['type'], 'ClusterIP');
    assert.ok(route);
    assert.equal(route.apiVersion, 'gateway.networking.k8s.io/v1');
    assert.equal(route.kind, 'HTTPRoute');
    assert.deepEqual((route['spec'] as Record<string, unknown>)['hostnames'], ['media.example.com']);
  });
});
