import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  collectK8sFailureDiagnostics,
  formatK8sDiagnosticsReport,
} from '#k8s-paas/ci/diagnostics';
import type { CiCommandRequest } from '#k8s-paas/ci/types';

describe('diagnostics', () => {
  it('collects pods, events, httproute, and workload diagnostics via injectable runner', async () => {
    const calls: CiCommandRequest[] = [];
    const diagnostics = await collectK8sFailureDiagnostics({
      namespace: 'pr-561-ci-e2e',
      context: 'kind-k8s-paas-e2e',
      now: '2026-01-01T00:00:00.000Z',
      runner: async (req) => {
        calls.push(req);
        return {
          exitCode: 0,
          stdout: `ok: ${req.args.join(' ')}`,
          stderr: '',
        };
      },
    });

    assert.equal(calls.length, 4);
    assert.equal(diagnostics.namespace, 'pr-561-ci-e2e');
    assert.equal(diagnostics.collectedAt, '2026-01-01T00:00:00.000Z');
    assert.ok(diagnostics.formatted.includes('--- Pods (exit=0) ---'));
    assert.ok(diagnostics.formatted.includes('--- Events (exit=0) ---'));
    assert.ok(diagnostics.formatted.includes('--- HTTPRoutes (exit=0) ---'));
    assert.ok(diagnostics.formatted.includes('--context kind-k8s-paas-e2e'));
  });

  it('formats empty output cleanly when kubectl returns nothing', () => {
    const formatted = formatK8sDiagnosticsReport(
      'pr-561-ci-e2e',
      [{
        title: 'Pods',
        command: 'kubectl get pods',
        exitCode: 1,
        output: '',
      }],
      '2026-01-01T00:00:00.000Z',
    );

    assert.ok(formatted.includes('(no output)'));
  });
});
