import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { executeHostingPlan, resolveHostingProviderAdapter } from '../hostingPlanExecutor.ts';

describe('hostingPlanExecutor', () => {
  it('resolves provider adapters and skips subprocesses on dryRun', () => {
    assert.equal(resolveHostingProviderAdapter('aws-s3-cloudfront').provider, 'aws-s3-cloudfront');
    assert.equal(resolveHostingProviderAdapter('gcp-firebase-hosting').provider, 'gcp-firebase-hosting');
    assert.doesNotThrow(() => {
      executeHostingPlan(
        {
          provider: 'aws-s3-cloudfront',
          operation: 'release',
          invalidationPaths: [],
          steps: [{ command: 'aws', args: ['--version'], description: 'noop' }],
        },
        { dryRun: true },
      );
    });
  });
});
