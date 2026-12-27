import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_PDF_LIMITS, resolveChromeCandidates } from '../defaults.ts';

describe('tools/config defaults', () => {
  it('exports bounded PDF limits and prepends CHROME_PATH override when supplied', () => {
    assert.ok(DEFAULT_PDF_LIMITS.maxSourceBytes > 0);
    assert.ok(DEFAULT_PDF_LIMITS.timeoutMs >= 5000);

    const withOverride = resolveChromeCandidates({ CHROME_PATH: '/custom/chrome' });
    assert.equal(withOverride[0], '/custom/chrome');
    const defaultsOnly = resolveChromeCandidates({});
    assert.ok(defaultsOnly.length >= 3);
  });
});
