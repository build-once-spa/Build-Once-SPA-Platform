import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CANARY_DEFAULTS } from '../canaryDefaults.ts';

describe('CANARY_DEFAULTS', () => {
  it('exposes frozen canonical canary cookie and query param defaults', () => {
    assert.equal(Object.isFrozen(CANARY_DEFAULTS), true);
    assert.equal(CANARY_DEFAULTS.cookieName, 'spa_release_channel');
    assert.equal(CANARY_DEFAULTS.queryParamName, 'release');
  });
});
