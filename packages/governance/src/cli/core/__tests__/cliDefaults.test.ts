import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CLI_DEFAULTS } from '../cliDefaults.ts';

describe('CLI_DEFAULTS', () => {
  it('exposes frozen canonical CLI flag defaults', () => {
    assert.equal(Object.isFrozen(CLI_DEFAULTS), true);
    assert.equal(CLI_DEFAULTS.format, 'json');
    assert.equal(CLI_DEFAULTS.scope, 'packages');
    assert.equal(CLI_DEFAULTS.baseRef, 'origin/main');
    assert.equal(CLI_DEFAULTS.headRef, 'HEAD');
  });
});
