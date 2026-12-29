import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_RELEASE_CHANNELS,
  RELEASE_CHANNEL_JSON_SCHEMA,
  RELEASE_CHANNEL_SCHEMA_VERSION,
  ReleaseChannelConfigError,
} from '../releaseChannelSchema.ts';

test('releaseChannelSchema exposes schemaVersion 1.0, default channels, and typed error', () => {
  assert.equal(RELEASE_CHANNEL_SCHEMA_VERSION, '1.0');
  assert.deepEqual(DEFAULT_RELEASE_CHANNELS, ['dev', 'canary', 'staging', 'prod']);
  assert.equal(RELEASE_CHANNEL_JSON_SCHEMA.properties.schemaVersion.const, '1.0');

  const err = new ReleaseChannelConfigError('INVALID_CHANNEL', 'bad channel');
  assert.equal(err.name, 'ReleaseChannelConfigError');
  assert.equal(err.code, 'INVALID_CHANNEL');
  assert.equal(err.message, 'bad channel');
});
