import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { EnvDescriptor, EnvReader, EnvTier } from '../index.ts';

describe('@build-once-spa/contracts/env', () => {
  it('supports EnvTier, EnvDescriptor, and EnvReader structural contracts', () => {
    const tier: EnvTier = 'staging';
    const descriptor: EnvDescriptor = {
      tier,
      name: 'preview-pr-1',
      region: 'us-east-1',
      baseUrl: 'https://example.test/previews/pr-1',
      buildSha: 'abc1234',
    };
    const reader: EnvReader = {
      get: (key) => (key === 'ENV_TIER' ? descriptor.tier : undefined),
      has: (key) => key === 'ENV_TIER',
    };

    assert.equal(reader.get('ENV_TIER'), 'staging');
    assert.equal(reader.has?.('ENV_TIER'), true);
    assert.equal(descriptor.name, 'preview-pr-1');
  });
});
