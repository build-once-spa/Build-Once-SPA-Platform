import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  scanAbsolutePaths,
  scanHandTypedPins,
  scanSecrets,
  scanStaleEnvFacts,
  sourceTexts,
} from '../contextFindings.ts';

describe('contextFindings', () => {
  it('detects absolute paths, secrets, hand-typed pins, and stale environment facts', () => {
    assert.equal(scanAbsolutePaths('.ai', 'path: /Users/alice/repo')[0]?.code, 'absolute-path');
    assert.equal(scanAbsolutePaths('.ai', 'path: ./src/repo').length, 0);

    assert.equal(scanSecrets('.ai', 'token ghp_abcdefghijklmnopqrstuvwxyz1234')[0]?.code, 'secret-like');
    assert.equal(scanSecrets('.ai', 'clean text').length, 0);

    assert.equal(scanHandTypedPins('.ai', 'See RFC-001 v2.48')[0]?.code, 'hand-typed-pin');
    assert.equal(scanHandTypedPins('.ai', 'See RFC-001')[0], undefined);

    const sources = {
      core: 'core',
      modules: [{ name: 'mod', description: 'd', body: 'mod-body' }],
      environment: [
        { text: 'fresh fact', verifiedAt: '2026-12-20' },
        { text: 'stale fact', verifiedAt: '2026-01-01' },
      ],
    };
    const stale = scanStaleEnvFacts('.ai', sources, 30, new Date('2026-12-27T00:00:00Z'));
    assert.equal(stale.length, 1);
    assert.equal(stale[0]?.severity, 'warning');
    assert.match(sourceTexts(sources), /mod-body/);
  });
});
