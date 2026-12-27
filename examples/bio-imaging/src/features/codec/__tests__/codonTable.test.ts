import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CODON_TABLE,
  DEFAULT_REFERENCE_DNA,
  MUTATION_PRESETS,
  normalizeDnaBase,
} from '../codonTable.ts';

describe('examples/bio-imaging codec codonTable', () => {
  it('exposes all 64 codons, mutation presets, and safe DNA base normalization', () => {
    assert.equal(Object.keys(CODON_TABLE).length, 64);
    assert.ok(DEFAULT_REFERENCE_DNA.length >= 12);
    assert.ok(MUTATION_PRESETS.length >= 3);
    assert.equal(normalizeDnaBase('G'), 'G');
    assert.equal(normalizeDnaBase('X'), 'A');
  });
});
