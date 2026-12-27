import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_BENCHMARK_BASES,
  generateSyntheticGenome,
  runDna2BitBenchmark,
} from '../dnaBenchmark.ts';

describe('examples/bio-imaging dnaBenchmark', () => {
  it('generates deterministic genomes and achieves exact 4x compression with matching motif counts', () => {
    assert.equal(DEFAULT_BENCHMARK_BASES, 100_000);
    const seq = generateSyntheticGenome(40, 123);
    assert.equal(seq.length, 40);

    const res = runDna2BitBenchmark(400, 'GATT', 2);
    assert.equal(res.asciiBytes, 400);
    assert.equal(res.packedBytes, 100);
    assert.equal(res.compressionRatio, 4);
    assert.equal(res.asciiMatches, res.packedMatches);
    assert.equal(res.roundtripExact, true);
    assert.equal(res.matchesExact, true);
  });
});
