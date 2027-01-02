import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DTS_EXTENSION, PACKAGE_MANIFEST_FILENAME } from '../index.ts';

describe('@build-once-spa/contracts/projectFiles', () => {
  it('exposes canonical package manifest filename and declaration extension', () => {
    assert.equal(PACKAGE_MANIFEST_FILENAME, 'package.json');
    assert.equal(DTS_EXTENSION, '.d.ts');
  });
});
