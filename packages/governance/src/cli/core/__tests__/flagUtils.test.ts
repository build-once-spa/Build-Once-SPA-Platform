import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getCsvFlag, getOptionalFlag, getOptionalNumberFlag, parseRepoSlug } from '../flagUtils.ts';

describe('flagUtils', () => {
  it('parses string, numeric, CSV, and owner/repo slug flags safely', () => {
    const flags = {
      str: ' val ',
      empty: '  ',
      bool: true,
      num: '42',
      bad: 'abc',
      csv: 'a, b , ,c',
    };
    assert.equal(getOptionalFlag(flags, 'str'), 'val');
    assert.equal(getOptionalFlag(flags, 'empty'), undefined);
    assert.equal(getOptionalFlag(flags, 'bool'), undefined);
    assert.equal(getOptionalNumberFlag(flags, 'num'), 42);
    assert.equal(getOptionalNumberFlag(flags, 'bad'), undefined);
    assert.deepEqual(getCsvFlag(flags, 'csv'), ['a', 'b', 'c']);

    assert.deepEqual(parseRepoSlug('acme/web'), { owner: 'acme', repo: 'web' });
    assert.equal(parseRepoSlug('invalid'), null);
  });
});
