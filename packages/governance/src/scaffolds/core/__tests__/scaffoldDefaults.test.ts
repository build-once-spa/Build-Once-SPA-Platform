import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SCAFFOLD_DEFAULTS } from '../scaffoldDefaults.ts';

describe('SCAFFOLD_DEFAULTS', () => {
  it('exposes frozen canonical scaffold paths', () => {
    assert.equal(Object.isFrozen(SCAFFOLD_DEFAULTS), true);
    assert.equal(SCAFFOLD_DEFAULTS.nodeVersionFile, '.nvmrc');
    assert.equal(SCAFFOLD_DEFAULTS.packagesDir, 'packages');
  });
});
