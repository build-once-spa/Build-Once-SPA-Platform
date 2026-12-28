import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_RFC_SOURCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { FALLBACK_RFC_MANIFEST, parseManifestJson } from '../rfcFallbackManifest.ts';

describe('rfcFallbackManifest', () => {
  it('provides offline fallback rules and parses custom manifest JSON cleanly', () => {
    assert.equal(FALLBACK_RFC_MANIFEST.version, DEFAULT_RFC_SOURCE_CONFIG.ref);
    assert.ok(FALLBACK_RFC_MANIFEST.rules.some((r) => r.id === 'RFC-001-TS-NO-ANY'));

    const parsed = parseManifestJson(JSON.stringify({
      version: 'v2.48',
      name: 'Test',
      rules: FALLBACK_RFC_MANIFEST.rules,
      defaultThresholds: { failUnder: 90 },
    }), 'inline.json');

    assert.equal(parsed.version, 'v2.48');
    assert.equal(parsed.defaultThresholds.failUnder, 90);
    assert.equal(parsed.defaultThresholds.warnUnder, 95);
  });

  it('rejects manifests missing rules[] or malformed ruleAliases', () => {
    assert.throws(() => parseManifestJson('{}', 'bad.json'), /missing rules\[\] array/);
    assert.throws(() => parseManifestJson(JSON.stringify({ rules: [], ruleAliases: 'nope' }), 'bad2.json'), /ruleAliases must be an array/);
  });
});
