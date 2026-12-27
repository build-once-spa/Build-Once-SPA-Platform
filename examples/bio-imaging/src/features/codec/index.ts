export { CODON_TABLE, DEFAULT_REFERENCE_DNA, MUTATION_PRESETS, normalizeDnaBase } from './codonTable.ts';
export {
  applyPointMutation,
  baseToTwoBits,
  crc32,
  decodeDna2Bit,
  encodeDna2Bit,
  transcribeToMrna,
  translateMrna,
} from './dnaCodec.ts';
export { DEFAULT_BENCHMARK_BASES, generateSyntheticGenome, runDna2BitBenchmark } from './dnaBenchmark.ts';
