import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CONFIG_SCHEMA_VERSION, detectSecretLeak, validateEnvConfigPayload } from '../configSecretsLoader.ts';

describe('deploy-cli configSecretsGuard', () => {
  it('validates schema-versioned flat config payloads and allowlist filtering', () => {
    const res = validateEnvConfigPayload(
      {
        schemaVersion: CONFIG_SCHEMA_VERSION,
        environment: 'staging',
        values: {
          API_BASE_URL: 'https://api.staging.example.com',
          MAX_RETRIES: 3,
          FEATURE_FLAGS_ENABLED: true,
        },
      },
      { allowedKeys: ['API_BASE_URL', 'MAX_RETRIES', 'FEATURE_FLAGS_ENABLED'], requireSchemaVersion: true },
    );

    assert.equal(res.valid, true);
    assert.equal(res.environment, 'staging');
    assert.deepEqual(res.values, {
      API_BASE_URL: 'https://api.staging.example.com',
      MAX_RETRIES: '3',
      FEATURE_FLAGS_ENABLED: 'true',
    });
  });

  it('rejects secret key names, credentialed values, unsupported schema versions, and nested objects', () => {
    assert.equal(detectSecretLeak('API_BASE_URL', 'https://api.example.com'), null);
    assert.equal(detectSecretLeak('GITHUB_TOKEN', 'safe-ish')?.reason, 'secret-key-name');
    assert.equal(
      detectSecretLeak('PUBLIC_ENDPOINT', 'https://user:superpass@db.example.com')?.reason,
      'secret-value-pattern',
    );
    const sampleToken = ['ghp', '1234567890abcdefghijklmnop'].join('_');
    assert.equal(
      detectSecretLeak('PUBLIC_NOTE', sampleToken)?.reason,
      'secret-value-pattern',
    );

    const badSchema = validateEnvConfigPayload({ schemaVersion: '2.0.0', values: { FOO: 'bar' } });
    assert.equal(badSchema.valid, false);
    assert.match(badSchema.errors.join(' '), /Unsupported schemaVersion/);

    const sampleAccessKeyId = ['AKIA', '1234567890ABCDEF'].join('');
    const leaked = validateEnvConfigPayload({
      schemaVersion: '1.0.0',
      values: { API_SECRET: 'xyz', PUBLIC_KEY_INFO: sampleAccessKeyId, NESTED: { a: 1 } },
    });
    assert.equal(leaked.valid, false);
    assert.equal(leaked.secretFindings.length, 2);
    assert.equal(leaked.errors.some((e) => e.includes('xyz')), false);
    assert.equal(leaked.errors.some((e) => e.includes(sampleAccessKeyId)), false);
  });

  it('rejects non-object payloads and missing required schemaVersion', () => {
    assert.equal(validateEnvConfigPayload(['not-an-object']).valid, false);
    const missingSchema = validateEnvConfigPayload({ PUBLIC_NAME: 'demo' }, { requireSchemaVersion: true });
    assert.equal(missingSchema.valid, false);
    assert.match(missingSchema.errors.join(' '), /Missing required schemaVersion/);
  });
});
