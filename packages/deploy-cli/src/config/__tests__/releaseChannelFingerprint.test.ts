import test from 'node:test';
import assert from 'node:assert/strict';

import {
  computeLockfileFingerprint,
  computeLockfileFingerprintFromContent,
  computeManifestHash,
} from '../releaseChannelFingerprint.ts';
import { ReleaseChannelConfigError } from '../releaseChannelSchema.ts';

test('computeLockfileFingerprint normalizes line endings and validates digests', async () => {
  const lf = computeLockfileFingerprintFromContent('{\n  "lockfileVersion": 3\n}\n');
  const crlf = computeLockfileFingerprintFromContent('{\r\n  "lockfileVersion": 3\r\n}\r\n');
  assert.equal(lf, crlf);
  assert.match(lf, /^[a-f0-9]{64}$/);

  const fromDigest = await computeLockfileFingerprint({ lockfileFingerprint: lf.toUpperCase() });
  assert.equal(fromDigest, lf);

  await assert.rejects(
    () => computeLockfileFingerprint({ lockfileFingerprint: 'not-a-sha256' }),
    (err: unknown) => err instanceof ReleaseChannelConfigError && err.code === 'LOCKFILE_ERROR',
  );

  assert.throws(
    () => computeLockfileFingerprintFromContent('   '),
    (err: unknown) => err instanceof ReleaseChannelConfigError && err.code === 'LOCKFILE_ERROR',
  );

  const hashA = computeManifestHash({ b: 2, a: 1 });
  const hashB = computeManifestHash({ a: 1, b: 2 });
  assert.equal(hashA, hashB);
});
