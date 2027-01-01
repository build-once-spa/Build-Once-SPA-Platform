import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_DNA_BASE, DNA_BASES, isDnaBase } from '../dnaEnums.ts';

describe('dnaEnums', () => {
  it('freezes DNA_BASES and exposes DEFAULT_DNA_BASE', () => {
    assert.equal(Object.isFrozen(DNA_BASES), true);
    assert.equal(DEFAULT_DNA_BASE, 'A');
  });

  it('validates DNA base strings via isDnaBase', () => {
    assert.equal(isDnaBase('A'), true);
    assert.equal(isDnaBase('X'), false);
  });
});
