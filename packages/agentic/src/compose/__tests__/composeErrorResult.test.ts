import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildComposeErrorResult,
  sanitizeWorkstationPaths,
  sha256Hex,
} from '../composeErrorResult.ts';

describe('composeErrorResult', () => {
  it('sanitizes workstation paths, hashes strings, and builds fail-closed error results', () => {
    assert.equal(sanitizeWorkstationPaths('/Users/alice/repo'), '~/repo');
    assert.equal(sha256Hex('').length, 64);

    const err = buildComposeErrorResult(
      { output: '/Users/alice/out.md', manifest: '/Users/alice/m.json', title: 'Test' },
      true,
      'config-error',
      'bad config',
      2,
    );
    assert.equal(err.ok, false);
    assert.equal(err.statusCode, 400);
    assert.equal(err.manifest.outputPath, '~/out.md');
  });
});
