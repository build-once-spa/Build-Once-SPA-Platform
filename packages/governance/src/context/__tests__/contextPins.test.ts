import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG } from '#config/defaults/index.ts';
import { FALLBACK_RFC_MANIFEST } from '#rfc/rfcFallbackManifest.ts';
import { pinFromManifest, resolveRfcPin } from '../contextPins.ts';

describe('contextPins', () => {
  it('derives sorted unique RFC ids from a manifest and handles fallback refs', async () => {
    const pin = pinFromManifest({ ...FALLBACK_RFC_MANIFEST, version: 'unknown' }, 'v2.48');
    assert.equal(pin.manifestVersion, 'v2.48');
    assert.deepEqual(pin.rfcs, ['RFC-001', 'RFC-003']);

    const fallbackPin = await resolveRfcPin('.', DEFAULT_AI_CONTEXT_CONFIG, 'v2.48', async () => ({
      manifest: { ...FALLBACK_RFC_MANIFEST, version: 'v2.45' },
      source: 'fallback',
      sourceMode: 'fallback',
    }));
    assert.equal(fallbackPin.manifestVersion, 'v2.48');
  });
});
