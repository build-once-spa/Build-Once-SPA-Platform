import test from 'node:test';
import assert from 'node:assert/strict';

import { ReleaseChannelConfigError } from '../releaseChannelSchema.ts';
import { validateReleaseChannelConfig } from '../releaseChannelValidate.ts';

test('validateReleaseChannelConfig accepts valid schemaVersion 1.0 and rejects malformed inputs', () => {
  const valid = validateReleaseChannelConfig({
    schemaVersion: '1.0',
    base: { apiBaseUrl: 'https://api.example.com', flags: ['a', 'b'] },
    channels: { canary: { apiBaseUrl: 'https://canary.example.com' } },
    environments: { staging: { apiBaseUrl: 'https://staging.example.com' } },
  });
  assert.equal(valid.schemaVersion, '1.0');
  assert.ok(valid.channels['canary']);

  assert.throws(
    () => validateReleaseChannelConfig(null),
    (err: unknown) => err instanceof ReleaseChannelConfigError && err.code === 'INVALID_SCHEMA',
  );

  assert.throws(
    () =>
      validateReleaseChannelConfig({
        schemaVersion: '1.0',
        base: { ok: 'yes' },
        channels: { prod: {} },
        environments: { BAD_ENV: {} },
      }),
    (err: unknown) => err instanceof ReleaseChannelConfigError && err.code === 'INVALID_ENV',
  );
});
