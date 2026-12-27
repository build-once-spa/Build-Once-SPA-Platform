import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveCdkDefaultEnv } from '../defaults.ts';

describe('example-cdk-app defaults', () => {
  it('resolves CDK default account and region from env with us-east-1 fallback', () => {
    assert.deepEqual(resolveCdkDefaultEnv({}), { region: 'us-east-1' });
    assert.deepEqual(
      resolveCdkDefaultEnv({ CDK_DEFAULT_ACCOUNT: ' 123456789012 ', CDK_DEFAULT_REGION: 'us-west-2' }),
      { account: '123456789012', region: 'us-west-2' },
    );
  });
});
