import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { extractTestingSection, injectPreviewUrlIntoBody } from '../previewBodyInjector.ts';

describe('previewBodyInjector', () => {
  it('extracts Testing Instructions and idempotently replaces placeholder or existing preview URLs', () => {
    const raw = '## Overview\nHi\n## Testing Instructions\nOpen https://example.test/<pr-id>/now\n## Checklist\nDone';
    const sec = extractTestingSection(raw);
    assert.ok(sec);
    assert.match(sec.content, /<pr-id>/);

    const first = injectPreviewUrlIntoBody(raw, 'https://pr-12.example.test/');
    assert.equal(first.updated, true);
    assert.match(first.body, /Open https:\/\/pr-12\.example\.test\//);

    const second = injectPreviewUrlIntoBody(first.body, 'https://pr-12.example.test/');
    assert.equal(second.updated, false);
  });

  it('prepends Deployed Ephemeral Preview URL when missing and skips when section is absent', () => {
    assert.equal(injectPreviewUrlIntoBody('## Overview\nNo testing', 'https://a.test').updated, false);

    const inserted = injectPreviewUrlIntoBody('## Testing Instructions\n1. Check.', 'https://a.test', 'https://a.test/version.json');
    assert.equal(inserted.updated, true);
    assert.match(inserted.body, /\*\*Deployed Ephemeral Preview URL:\*\* https:\/\/a\.test/);
    assert.match(inserted.body, /\*\*Build Provenance Manifest:\*\* https:\/\/a\.test\/version\.json/);
  });
});
