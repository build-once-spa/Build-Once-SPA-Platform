import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CONFIG_SCHEMA_VERSION,
  resolveEnvConfigFromAllowlist,
  scanAmbientProcessEnv,
} from '../configSecretsLoader.ts';

describe('deploy-cli configSecretsLoader', () => {
  it('resolves only explicitly allowlisted keys with defaults and required checks', () => {
    const resolved = resolveEnvConfigFromAllowlist(
      {
        PUBLIC_API_URL: ' https://api.example.com ',
        UNLISTED_EXTRA: 'ignored',
        AWS_SECRET_ACCESS_KEY: 'must-not-leak',
      },
      ['PUBLIC_API_URL', 'APP_THEME'],
      {
        defaults: { APP_THEME: 'dark' },
        requiredKeys: ['PUBLIC_API_URL', 'APP_THEME'],
        environment: 'production',
      },
    );

    assert.equal(resolved.schemaVersion, CONFIG_SCHEMA_VERSION);
    assert.equal(resolved.environment, 'production');
    assert.deepEqual(resolved.values, {
      PUBLIC_API_URL: 'https://api.example.com',
      APP_THEME: 'dark',
    });
    assert.deepEqual(resolved.resolvedKeys, ['PUBLIC_API_URL']);
    assert.deepEqual(resolved.defaultedKeys, ['APP_THEME']);
  });

  it('blocks secret-bearing allowlist keys, secret values, and missing required keys', () => {
    assert.throws(() => resolveEnvConfigFromAllowlist({}, []), /non-empty allowlist/);
    assert.throws(() => resolveEnvConfigFromAllowlist({}, ['API_TOKEN']), /Secret-leak blocked/);
    const pemSample = ['-----BEGIN RSA PRIVATE ', 'KEY-----'].join('');
    assert.throws(
      () =>
        resolveEnvConfigFromAllowlist(
          { PUBLIC_VAL: pemSample },
          ['PUBLIC_VAL'],
        ),
      /Secret-leak blocked/,
    );
    assert.throws(
      () => resolveEnvConfigFromAllowlist({}, ['PUBLIC_URL'], { requiredKeys: ['PUBLIC_URL'] }),
      /Missing required allowlisted config key/,
    );
  });

  it('scans ambient env maps without echoing raw secret values', () => {
    const syntheticToken = ['ghp', 'secretValueShouldNeverAppear123456'].join('_');
    const scan = scanAmbientProcessEnv(
      {
        APP_REGION: 'us-east-1',
        GITHUB_TOKEN: syntheticToken,
        EXTRA_VAR: 'hello',
      },
      ['APP_REGION'],
    );

    assert.equal(scan.safe, false);
    assert.equal(scan.totalKeys, 3);
    assert.deepEqual(scan.flaggedKeys, ['GITHUB_TOKEN']);
    assert.deepEqual(scan.unallowlistedKeys, ['GITHUB_TOKEN', 'EXTRA_VAR']);
    assert.equal(JSON.stringify(scan).includes(syntheticToken), false);
  });
});
