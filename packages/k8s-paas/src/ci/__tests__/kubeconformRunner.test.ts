import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildKubeconformArgs,
  DEFAULT_GATEWAY_API_SCHEMA_LOCATION,
  DEFAULT_KUBERNETES_VERSION,
  runKubeconform,
} from '#k8s-paas/ci/kubeconformRunner';
import type { CiCommandRequest } from '#k8s-paas/ci/types';

describe('kubeconformRunner', () => {
  it('builds strict kubeconform CLI arguments with Gateway API CRD schema locations', () => {
    const args = buildKubeconformArgs({ manifestPath: '/tmp/combined.yaml' });

    assert.ok(args.includes('-strict'));
    assert.ok(args.includes('-ignore-missing-schemas=false'));
    assert.ok(args.includes('-kubernetes-version'));
    assert.ok(args.includes(DEFAULT_KUBERNETES_VERSION));
    assert.ok(args.includes(DEFAULT_GATEWAY_API_SCHEMA_LOCATION));
    assert.equal(args[args.length - 1], '/tmp/combined.yaml');
  });

  it('invokes injectable command runner and reports valid/invalid results', async () => {
    const captured: CiCommandRequest[] = [];
    const okResult = await runKubeconform({
      manifestPath: '/tmp/combined.yaml',
      runner: async (req) => {
        captured.push(req);
        return { exitCode: 0, stdout: 'Summary: 9 resources found, 9 valid', stderr: '' };
      },
    });

    assert.equal(okResult.valid, true);
    assert.equal(okResult.exitCode, 0);
    assert.equal(captured[0]?.command, 'kubeconform');

    const failResult = await runKubeconform({
      manifestPath: '/tmp/bad.yaml',
      runner: async () => ({ exitCode: 1, stdout: '', stderr: 'invalid schema' }),
    });

    assert.equal(failResult.valid, false);
    assert.equal(failResult.exitCode, 1);
    assert.equal(failResult.stderr, 'invalid schema');
  });
});
