import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  flattenConfigKeys,
  isPlainJsonRecord,
  parseDotPath,
  readDotPath,
  writeDotPath,
} from '../jsonDotPath.ts';
import type { JsonConfigObject } from '../types.ts';

describe('harnessConfig/jsonDotPath (#442)', () => {
  it('validates dot paths and rejects prototype-pollution segments', () => {
    assert.deepEqual(parseDotPath('ui.verbosity'), ['ui', 'verbosity']);
    assert.throws(() => parseDotPath(''), /non-empty/);
    assert.throws(() => parseDotPath('ui..verbosity'), /empty segment/);
    assert.throws(() => parseDotPath('__proto__.polluted'), /prototype-pollution/);
    assert.throws(() => parseDotPath('a.constructor.b'), /prototype-pollution/);
    assert.throws(() => parseDotPath('a.prototype'), /prototype-pollution/);
  });

  it('reads, immutably writes, and flattens keys safely while preserving siblings', () => {
    assert.equal(isPlainJsonRecord({}), true);
    assert.equal(isPlainJsonRecord([]), false);
    assert.equal(isPlainJsonRecord(null), false);

    const original: JsonConfigObject = {
      theme: 'dark',
      ui: { sidebar: true, nested: {} },
      tags: ['a', 'b'],
    };

    assert.equal(readDotPath(original, 'ui.sidebar'), true);
    assert.equal(readDotPath(original, 'ui.verbosity'), undefined);
    assert.equal(readDotPath(original, 'toString'), undefined);
    assert.equal(readDotPath(null, 'ui.sidebar'), undefined);

    const updated = writeDotPath(original, 'ui.verbosity', 'high');
    assert.equal(readDotPath(updated, 'ui.verbosity'), 'high');
    assert.equal(readDotPath(updated, 'ui.sidebar'), true);
    assert.equal(readDotPath(updated, 'theme'), 'dark');
    assert.equal(readDotPath(original, 'ui.verbosity'), undefined);

    const fromScratch = writeDotPath({ existing: 'str' }, 'existing.deep', 42);
    assert.equal(readDotPath(fromScratch, 'existing.deep'), 42);

    const pollutedInput: JsonConfigObject = { safe: 1 };
    Object.defineProperty(pollutedInput, 'constructor', { value: { evil: true }, enumerable: true });
    assert.deepEqual(flattenConfigKeys(updated), [
      'tags',
      'theme',
      'ui.nested',
      'ui.sidebar',
      'ui.verbosity',
    ]);
    assert.deepEqual(flattenConfigKeys(pollutedInput), ['safe']);
  });
});
