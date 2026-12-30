import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  findMatchingDelimiter,
  normalizeDeclText,
  parseEnumMembers,
  parseObjectMembers,
  parseParameters,
  splitTopLevel,
} from '../dtsParseHelpers.ts';

describe('dtsParseHelpers', () => {
  it('splits top-level delimiters without breaking nested generics or string literals', () => {
    const parts = splitTopLevel('a: Map<string, number>, b: "x,y", ...rest: string[]', ',');
    assert.deepEqual(parts, ['a: Map<string, number>', 'b: "x,y"', '...rest: string[]']);
  });

  it('finds matching delimiters and parses parameters, object members, and enums', () => {
    const text = 'fn(a: (x: string) => void, b?: number)';
    assert.equal(findMatchingDelimiter(text, 2, '(', ')'), text.length - 1);

    const params = parseParameters('a: string, ...rest: number[]');
    assert.equal(params.length, 2);
    assert.equal(params[1]?.rest, true);
    assert.equal(params[1]?.optional, true);

    const members = parseObjectMembers('readonly id: string; count?: number;');
    assert.equal(members.length, 2);
    assert.equal(members[1]?.readonly, true);

    const enums = parseEnumMembers('B = "b", A = "a"');
    assert.deepEqual(enums.map((e) => e.name), ['A', 'B']);
    assert.equal(normalizeDeclText('a  :  string ;'), 'a: string;');
  });
});
