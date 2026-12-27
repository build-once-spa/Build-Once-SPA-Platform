import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  signRuntimeConfigOverlay,
  verifyRuntimeConfigOverlay,
} from '../configOverlaySigner.ts';
import { CONFIG_SCHEMA_VERSION } from '../configSecretsGuard.ts';

const TEST_SIGNING_SECRET = 'test-signing-key-32-chars-minimum!';

describe('deploy-cli configOverlaySigner', () => {
  it('signs and verifies schema-versioned runtime config overlays deterministically', () => {
    const signed = signRuntimeConfigOverlay(
      { FEATURE_A: 'enabled', API_URL: 'https://api.example.com' },
      TEST_SIGNING_SECRET,
      { environment: 'preview-pr-42', issuedAt: '2026-01-01T00:00:00.000Z', keyId: 'k1' },
    );

    assert.equal(signed.schemaVersion, CONFIG_SCHEMA_VERSION);
    assert.equal(signed.algorithm, 'hmac-sha256');
    assert.equal(signed.keyId, 'k1');
    assert.match(signed.signature, /^[a-f0-9]{64}$/);

    const verified = verifyRuntimeConfigOverlay(signed, TEST_SIGNING_SECRET);
    assert.equal(verified.valid, true);
    assert.deepEqual(verified.payload?.values, {
      FEATURE_A: 'enabled',
      API_URL: 'https://api.example.com',
    });
  });

  it('rejects tampered payloads, wrong secrets, short secrets, and secret-bearing values', () => {
    const signed = signRuntimeConfigOverlay(
      { API_URL: 'https://api.example.com' },
      TEST_SIGNING_SECRET,
      { issuedAt: '2026-01-01T00:00:00.000Z' },
    );

    const tampered = { ...signed, values: { API_URL: 'https://evil.example.com' } };
    assert.equal(verifyRuntimeConfigOverlay(tampered, TEST_SIGNING_SECRET).valid, false);
    assert.equal(verifyRuntimeConfigOverlay(signed, 'different-signing-key-32-chars!').valid, false);
    assert.equal(verifyRuntimeConfigOverlay(signed, 'short').valid, false);
    assert.equal(verifyRuntimeConfigOverlay({ ...signed, schemaVersion: '9.9.9' }, TEST_SIGNING_SECRET).valid, false);

    assert.throws(() => signRuntimeConfigOverlay({ API_URL: 'https://api.example.com' }, 'short'), /at least 16/);
    assert.throws(
      () => signRuntimeConfigOverlay({ DB_PASSWORD: 'secret' }, TEST_SIGNING_SECRET),
      /Secret-leak blocked/,
    );
  });
});
