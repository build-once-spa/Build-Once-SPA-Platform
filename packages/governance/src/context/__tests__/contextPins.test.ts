import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { FALLBACK_RFC_MANIFEST } from '#rfc/rfcFallbackManifest.ts';
import { checkRfcPinConsistency, pinFromManifest, resolveRfcPin } from '../contextPins.ts';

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

  it('detects single-source RFC pin mismatches across config and adapters', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-pin-chk-'));
    try {
      fs.writeFileSync(path.join(dir, 'AGENTS.md'), '<!-- rfc-pin: manifest=v2.40 -->\n');
      const findings = checkRfcPinConsistency({
        rootDir: dir,
        settings: { ...DEFAULT_AI_CONTEXT_CONFIG, rfc: { ...DEFAULT_AI_CONTEXT_CONFIG.rfc, ref: 'v2.48' } },
        rfcScoreRef: 'v2.49',
      });
      assert.ok(findings.some((f) => f.code === 'pin-source-mismatch' && f.path === 'build-once-spa.config.ts'));
      assert.ok(findings.some((f) => f.code === 'pin-source-mismatch' && f.path === 'AGENTS.md'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
