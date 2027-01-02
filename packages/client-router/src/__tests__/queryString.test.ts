import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  parseQuery,
  queriesEqual,
  serializeQuery,
  updateQueryString,
} from '../index.ts';

describe('client-router queryString helpers', () => {
  it('parses query strings with leading ?, repeats, plus signs, and malformed escapes', () => {
    assert.deepEqual(parseQuery('?tab=episodes&t=42'), { tab: 'episodes', t: '42' });
    assert.deepEqual(parseQuery(''), {});
    assert.deepEqual(parseQuery(null), {});
    assert.deepEqual(parseQuery(undefined), {});
    assert.deepEqual(parseQuery('?flag&empty=&repeat=1&repeat=2'), {
      flag: '',
      empty: '',
      repeat: '2',
    });
    assert.deepEqual(parseQuery('?name=a+b&bad=%zz&trail=%E0%A4%A'), {
      name: 'a b',
      bad: '%zz',
      trail: '%E0%A4%A',
    });
    assert.deepEqual(parseQuery('?'), {});
    assert.deepEqual(parseQuery('?&&a=1'), { a: '1' });
  });

  it('serializes queries, skipping nullish values and encoding reserved characters', () => {
    assert.equal(
      serializeQuery({
        q: 'a b',
        count: 2,
        flag: false,
        empty: '',
        drop: null,
        missing: undefined,
      }),
      'q=a%20b&count=2&flag=false&empty=',
    );
    assert.equal(serializeQuery({ drop: null }), '');
  });

  it('updates and deletes query keys while preserving other parameters', () => {
    assert.equal(updateQueryString('?lens=designer&keep=1', { lens: 'cto' }), '?lens=cto&keep=1');
    assert.equal(updateQueryString('?lens=designer&keep=1', { keep: null, add: true }), '?lens=designer&add=true');
    assert.equal(updateQueryString('?lens=designer', { lens: undefined }), '');
    assert.equal(updateQueryString('', { lens: 'staff' }), '?lens=staff');
  });

  it('compares query maps independent of insertion order', () => {
    assert.equal(queriesEqual({ a: '1', b: '2' }, { b: '2', a: '1' }), true);
    assert.equal(queriesEqual({ a: '1' }, { a: '1', b: '2' }), false);
    assert.equal(queriesEqual({ a: '1' }, { b: '1' }), false);
    assert.equal(queriesEqual({ a: '1' }, { a: '2' }), false);
    assert.equal(queriesEqual({}, {}), true);
  });
});
