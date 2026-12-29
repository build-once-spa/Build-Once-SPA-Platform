import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {
  RELEASE_CHANNEL_JSON_SCHEMA,
  RELEASE_CHANNEL_SCHEMA_VERSION,
  ReleaseChannelConfigError,
  buildChannelManifest,
  computeLockfileFingerprint,
  computeLockfileFingerprintFromContent,
  emitChannelManifests,
  resolveReleaseChannelOverlay,
  validateReleaseChannelConfig,
} from '../index.ts';

const SAMPLE_CONFIG = {
  schemaVersion: '1.0',
  base: {
    apiBaseUrl: 'https://api.example.com',
    features: {
      telemetry: true,
      experimentalPlayer: false,
    },
    retries: 2,
  },
  channels: {
    dev: {
      features: {
        experimentalPlayer: true,
      },
      retries: 1,
    },
    canary: {
      apiBaseUrl: 'https://canary-api.example.com',
      features: {
        experimentalPlayer: true,
      },
    },
    prod: {},
  },
  environments: {
    staging: {
      apiBaseUrl: 'https://staging-api.example.com',
      retries: 5,
    },
    production: {
      retries: 3,
    },
  },
} as const;

test('validateReleaseChannelConfig enforces schemaVersion 1.0 and exposes JSON schema', () => {
  assert.equal(RELEASE_CHANNEL_JSON_SCHEMA.properties.schemaVersion.const, '1.0');
  const validated = validateReleaseChannelConfig(SAMPLE_CONFIG);
  assert.equal(validated.schemaVersion, RELEASE_CHANNEL_SCHEMA_VERSION);

  assert.throws(
    () => validateReleaseChannelConfig({ ...SAMPLE_CONFIG, schemaVersion: '2.0' }),
    (err: unknown) => err instanceof ReleaseChannelConfigError && err.code === 'INVALID_SCHEMA',
  );
  assert.throws(
    () => validateReleaseChannelConfig({ ...SAMPLE_CONFIG, extraRootKey: true }),
    (err: unknown) => err instanceof ReleaseChannelConfigError && err.code === 'UNKNOWN_KEY',
  );
  assert.throws(
    () =>
      validateReleaseChannelConfig({
        ...SAMPLE_CONFIG,
        channels: { INVALID_CHANNEL: {} },
      }),
    (err: unknown) => err instanceof ReleaseChannelConfigError && err.code === 'INVALID_CHANNEL',
  );
});

test('resolveReleaseChannelOverlay applies deterministic base -> channel -> env precedence', () => {
  const resolved = resolveReleaseChannelOverlay(SAMPLE_CONFIG, {
    channel: 'canary',
    env: 'staging',
  });

  assert.deepEqual(resolved.precedence, ['base', 'channel', 'env']);
  assert.equal(resolved.channel, 'canary');
  assert.equal(resolved.environment, 'staging');
  assert.equal(resolved.config['apiBaseUrl'], 'https://staging-api.example.com');
  assert.equal(resolved.config['retries'], 5);
  assert.deepEqual(resolved.config['features'], {
    experimentalPlayer: true,
    telemetry: true,
  });
  assert.deepEqual(resolved.sources, {
    apiBaseUrl: 'env',
    'features.experimentalPlayer': 'channel',
    'features.telemetry': 'base',
    retries: 'env',
  });
});

test('resolveReleaseChannelOverlay fails closed on unknown keys, invalid channels, and secret leaks', () => {
  assert.throws(
    () =>
      resolveReleaseChannelOverlay(
        {
          schemaVersion: '1.0',
          base: { apiBaseUrl: 'https://api.example.com' },
          channels: { canary: { undeclaredKey: 'boom' } },
        },
        { channel: 'canary' },
      ),
    (err: unknown) => err instanceof ReleaseChannelConfigError && err.code === 'UNKNOWN_KEY',
  );

  assert.throws(
    () => resolveReleaseChannelOverlay(SAMPLE_CONFIG, { channel: 'beta' }),
    (err: unknown) => err instanceof ReleaseChannelConfigError && err.code === 'INVALID_CHANNEL',
  );

  assert.throws(
    () =>
      resolveReleaseChannelOverlay(
        {
          schemaVersion: '1.0',
          base: { apiKey: 'plain-value' },
          channels: { prod: {} },
        },
        { channel: 'prod' },
      ),
    (err: unknown) => err instanceof ReleaseChannelConfigError && err.code === 'SECRET_LEAK',
  );
});

test('buildChannelManifest produces byte-identical canonical JSON regardless of input key order', () => {
  const lockfileHashA = computeLockfileFingerprintFromContent('{\n  "lockfileVersion": 3\n}\n');
  const lockfileHashB = computeLockfileFingerprintFromContent('{\r\n  "lockfileVersion": 3\r\n}\r\n');
  assert.equal(lockfileHashA, lockfileHashB);

  const reorderedConfig = {
    environments: {
      staging: { retries: 5, apiBaseUrl: 'https://staging-api.example.com' },
    },
    channels: {
      canary: {
        features: { experimentalPlayer: true },
        apiBaseUrl: 'https://canary-api.example.com',
      },
    },
    base: {
      retries: 2,
      features: { experimentalPlayer: false, telemetry: true },
      apiBaseUrl: 'https://api.example.com',
    },
    schemaVersion: '1.0',
  };

  const r1 = resolveReleaseChannelOverlay(SAMPLE_CONFIG, { channel: 'canary', env: 'staging' });
  const r2 = resolveReleaseChannelOverlay(reorderedConfig, { channel: 'canary', env: 'staging' });

  const m1 = buildChannelManifest(r1, lockfileHashA);
  const m2 = buildChannelManifest(r2, lockfileHashB);

  assert.equal(m1.manifestHash, m2.manifestHash);
  assert.equal(m1.json, m2.json);
});

test('emitChannelManifests supports dryRun and atomic per-channel manifest output', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'release-channels-'));
  try {
    const lockfilePath = path.join(tmpDir, 'package-lock.json');
    await fs.writeFile(lockfilePath, JSON.stringify({ name: 'demo', lockfileVersion: 3 }), 'utf8');
    const outDir = path.join(tmpDir, 'out');

    const dryResult = await emitChannelManifests(SAMPLE_CONFIG, outDir, {
      env: 'production',
      lockfilePath,
      dryRun: true,
    });
    assert.equal(dryResult.dryRun, true);
    assert.equal(dryResult.writtenFiles.length, 0);
    assert.equal(dryResult.manifests.length, 3);
    await assert.rejects(() => fs.access(outDir));

    const writeResult = await emitChannelManifests(SAMPLE_CONFIG, outDir, {
      env: 'production',
      lockfilePath,
      dryRun: false,
    });
    assert.equal(writeResult.dryRun, false);
    assert.equal(writeResult.writtenFiles.length, 3);

    const canaryFile = await fs.readFile(path.join(outDir, 'channel.canary.manifest.json'), 'utf8');
    const canaryManifest = writeResult.manifests.find((m) => m.channel === 'canary');
    assert.equal(canaryFile, canaryManifest?.json);

    await assert.rejects(
      () => computeLockfileFingerprint({ lockfilePath: path.join(tmpDir, 'missing-lock.json') }),
      (err: unknown) => err instanceof ReleaseChannelConfigError && err.code === 'LOCKFILE_ERROR',
    );
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
