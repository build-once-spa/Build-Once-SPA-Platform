import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import {
  RUNTIME_CONFIG_SCHEMA_VERSION,
  attachRuntimeConfigOverlayOutput,
  createSignedRuntimeConfigOverlayArtifact,
  emitRuntimeConfigOverlayArtifact,
  verifySignedRuntimeConfigOverlayArtifact,
} from '../runtimeConfigOverlay.ts';

const SIGNING_SECRET = 'cdk-overlay-signing-secret-32-chars!';

describe('cdk-spa-preview runtimeConfigOverlay', () => {
  it('creates, verifies, emits, and attaches CFN outputs for signed runtime-config overlay artifacts', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-cdk-overlay-'));
    try {
      const emitted = await emitRuntimeConfigOverlayArtifact(dir, {
        environment: 'staging',
        values: { API_BASE_URL: 'https://api.staging.example.com', FEATURE_MODE: 'beta' },
        signingSecret: SIGNING_SECRET,
        issuedAt: '2026-01-01T00:00:00.000Z',
        keyId: 'cdk-k1',
      });

      assert.equal(emitted.fileName, 'runtime-config.staging.json');
      assert.equal(emitted.artifact.schemaVersion, RUNTIME_CONFIG_SCHEMA_VERSION);
      assert.equal(verifySignedRuntimeConfigOverlayArtifact(emitted.artifact, SIGNING_SECRET), true);

      const diskJson = await fs.readFile(emitted.filePath, 'utf8');
      assert.equal(diskJson, emitted.artifact.json);

      const app = new cdk.App();
      const stack = new cdk.Stack(app, 'OverlayStack');
      attachRuntimeConfigOverlayOutput(stack, 'RuntimeConfigOverlayDigest', emitted.artifact);
      const template = Template.fromStack(stack);
      template.hasOutput('RuntimeConfigOverlayDigest', {
        Value: `${RUNTIME_CONFIG_SCHEMA_VERSION}:${emitted.artifact.sha256}`,
      });
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('rejects secret keys, secret values, invalid environments, and tampered signatures', () => {
    assert.throws(
      () =>
        createSignedRuntimeConfigOverlayArtifact({
          environment: 'prod',
          values: { API_SECRET: 'oops' },
          signingSecret: SIGNING_SECRET,
        }),
      /Secret-leak guard blocked/,
    );
    assert.throws(
      () =>
        createSignedRuntimeConfigOverlayArtifact({
          environment: 'prod',
          values: { PUBLIC_NOTE: 'ghp_1234567890abcdefghijklmnop' },
          signingSecret: SIGNING_SECRET,
        }),
      /Secret-leak guard blocked/,
    );
    assert.throws(
      () =>
        createSignedRuntimeConfigOverlayArtifact({
          environment: 'bad env!',
          values: { PUBLIC_URL: 'https://example.com' },
          signingSecret: SIGNING_SECRET,
        }),
      /Invalid overlay environment/,
    );

    const artifact = createSignedRuntimeConfigOverlayArtifact({
      environment: 'prod',
      values: { PUBLIC_URL: 'https://example.com' },
      signingSecret: SIGNING_SECRET,
      issuedAt: '2026-01-01T00:00:00.000Z',
    });
    assert.equal(
      verifySignedRuntimeConfigOverlayArtifact(
        { ...artifact, values: { PUBLIC_URL: 'https://tampered.example.com' } },
        SIGNING_SECRET,
      ),
      false,
    );
    assert.equal(verifySignedRuntimeConfigOverlayArtifact(artifact, 'short'), false);
  });
});
