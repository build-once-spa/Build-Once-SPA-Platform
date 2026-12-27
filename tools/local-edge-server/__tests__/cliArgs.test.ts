import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseCliArgs, printStartupBanner } from '../cliArgs.ts';

describe('tools/local-edge-server cliArgs', () => {
  it('parses port, dist, preview token, canary flags and prints banner cleanly', () => {
    const defaults = parseCliArgs([]);
    assert.equal(defaults.port, 4173);
    assert.equal(defaults.canaryRelease, '/releases/v2.5.0-rc1');

    const parsed = parseCliArgs([
      '--port', '8080',
      '--dist', './dist',
      '--preview-token', 'secret',
      '--canary-pct', '25',
      '--canary-release', '/releases/v2.6.0',
    ]);
    assert.equal(parsed.port, 8080);
    assert.equal(parsed.dist, './dist');
    assert.equal(parsed.previewToken, 'secret');
    assert.equal(parsed.canaryPct, 25);
    assert.equal(parsed.canaryRelease, '/releases/v2.6.0');
    assert.doesNotThrow(() => printStartupBanner(parsed));
  });
});
