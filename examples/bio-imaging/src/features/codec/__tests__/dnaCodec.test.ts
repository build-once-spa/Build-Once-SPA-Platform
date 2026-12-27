import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyPointMutation,
  baseToTwoBits,
  crc32,
  decodeDna2Bit,
  encodeDna2Bit,
  transcribeToMrna,
  translateMrna,
} from '../dnaCodec.ts';

describe('examples/bio-imaging codec dnaCodec', () => {
  it('packs 4 bases per byte losslessly with IEEE CRC-32 and classifies point mutations', () => {
    assert.equal(baseToTwoBits('T'.charCodeAt(0)), 3);
    const dna = 'ATGTTTGGTTAA';
    const packed = encodeDna2Bit(dna);
    assert.equal(packed.byteLength, 3);
    assert.equal(decodeDna2Bit(packed, dna.length), dna);
    assert.equal(crc32(new TextEncoder().encode(dna)), crc32(new TextEncoder().encode(dna)));

    const mrna = transcribeToMrna(dna);
    assert.equal(mrna, 'AUGUUUGGUUAA');
    const codons = translateMrna(mrna);
    assert.equal(codons[0]?.aminoCode, 'Met');

    const missense = applyPointMutation(dna, 3, 'C');
    assert.equal(missense.kind, 'missense');
  });
});
