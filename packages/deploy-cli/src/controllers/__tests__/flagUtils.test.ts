import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getOptionalFlag, getRequiredFlag } from '../flagUtils.ts';

describe('deploy-cli controllers flagUtils', () => {
  it('extracts trimmed required and optional string flags', () => {
    const flags = { mode: ' preview ', empty: '   ', dry: true };
    assert.equal(getRequiredFlag(flags, 'mode'), 'preview');
    assert.equal(getRequiredFlag(flags, 'empty'), null);
    assert.equal(getRequiredFlag(flags, 'dry'), null);
    assert.equal(getOptionalFlag(flags, 'mode'), 'preview');
    assert.equal(getOptionalFlag(flags, 'dry'), undefined);
  });
});
