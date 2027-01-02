import { baseToTwoBits, crc32, decodeDna2Bit, encodeDna2Bit } from './dnaCodec.ts';
import { DEFAULT_DNA_BASE } from '#bio/shared/dnaEnums';
import type { Dna2BitBenchmarkResult } from '#bio/shared/types';

const ALPHABET = ['A', 'C', 'G', 'T'] as const;

/** Default synthetic genome length benchmarked live in the browser (`100,000` bases = 100 KB ASCII vs. 25 KB 2-bit). */
export const DEFAULT_BENCHMARK_BASES = 100_000;

/** Deterministically generates a clean-room synthetic DNA string of exact `length` using a seeded LCG. */
export const generateSyntheticGenome = (length = DEFAULT_BENCHMARK_BASES, seed = 20260417): string => {
  const chars = new Array<string>(length);
  let state = seed >>> 0;

  for (let i = 0; i < length; i += 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    chars[i] = ALPHABET[(state >>> 30) & 3] ?? DEFAULT_DNA_BASE;
  }

  return chars.join('');
};

const countMotifAscii = (seq: string, motif: string): number => {
  let count = 0;
  const limit = seq.length - motif.length;
  const m0 = motif.charCodeAt(0);

  for (let i = 0; i <= limit; i += 1) {
    if (seq.charCodeAt(i) !== m0) continue;
    let matched = true;
    for (let j = 1; j < motif.length; j += 1) {
      if (seq.charCodeAt(i + j) !== motif.charCodeAt(j)) {
        matched = false;
        break;
      }
    }
    if (matched) count += 1;
  }

  return count;
};

const encodeMotifBits = (motif: string): { readonly pattern: number; readonly mask: number } => {
  let pattern = 0;
  for (let i = 0; i < motif.length; i += 1) {
    pattern = ((pattern << 2) | baseToTwoBits(motif.charCodeAt(i))) >>> 0;
  }
  const mask = ((1 << (motif.length * 2)) - 1) >>> 0;
  return { pattern, mask };
};

const countMotifPacked2Bit = (bytes: Uint8Array, length: number, motif: string): number => {
  const { pattern, mask } = encodeMotifBits(motif);
  const minReadyIndex = motif.length - 1;
  let rolling = 0;
  let matches = 0;
  let pos = 0;
  const fullBytes = length >>> 2;

  for (let b = 0; b < fullBytes; b += 1) {
    const byteVal = bytes[b] ?? 0;

    rolling = ((rolling << 2) | ((byteVal >>> 6) & 3)) & mask;
    if (pos >= minReadyIndex && rolling === pattern) matches += 1;
    pos += 1;

    rolling = ((rolling << 2) | ((byteVal >>> 4) & 3)) & mask;
    if (pos >= minReadyIndex && rolling === pattern) matches += 1;
    pos += 1;

    rolling = ((rolling << 2) | ((byteVal >>> 2) & 3)) & mask;
    if (pos >= minReadyIndex && rolling === pattern) matches += 1;
    pos += 1;

    rolling = ((rolling << 2) | (byteVal & 3)) & mask;
    if (pos >= minReadyIndex && rolling === pattern) matches += 1;
    pos += 1;
  }

  for (; pos < length; pos += 1) {
    const byteVal = bytes[pos >>> 2] ?? 0;
    const shift = 6 - ((pos & 3) << 1);
    rolling = ((rolling << 2) | ((byteVal >>> shift) & 3)) & mask;
    if (pos >= minReadyIndex && rolling === pattern) matches += 1;
  }

  return matches;
};

/** Races naive ASCII string encoding + scan vs. 2-bit packed Uint8Array bitwise scan over 100,000 bases. */
export const runDna2BitBenchmark = (
  baseCount = DEFAULT_BENCHMARK_BASES,
  motif = 'GATTACA',
  iterations = 6,
): Dna2BitBenchmarkResult => {
  const genome = generateSyntheticGenome(baseCount);
  const encoder = new TextEncoder();
  const asciiBytesArr = encoder.encode(genome);
  const packed = encodeDna2Bit(genome);
  const roundtripExact = decodeDna2Bit(packed, genome.length) === genome;
  const crc32Hex = crc32(packed).toString(16).padStart(8, '0').toUpperCase();

  const t0 = performance.now();
  let asciiMatches = 0;
  for (let r = 0; r < iterations; r += 1) {
    asciiMatches = countMotifAscii(genome, motif);
  }
  const asciiMs = Math.max(0.01, (performance.now() - t0) / iterations);

  const t1 = performance.now();
  let packedMatches = 0;
  for (let r = 0; r < iterations; r += 1) {
    packedMatches = countMotifPacked2Bit(packed, genome.length, motif);
  }
  const packedMs = Math.max(0.01, (performance.now() - t1) / iterations);

  return {
    baseCount: genome.length,
    motif,
    iterations,
    asciiBytes: asciiBytesArr.byteLength,
    packedBytes: packed.byteLength,
    compressionRatio: asciiBytesArr.byteLength / packed.byteLength,
    asciiMs,
    packedMs,
    speedupFactor: asciiMs / packedMs,
    asciiMatches,
    packedMatches,
    matchesExact: asciiMatches === packedMatches,
    roundtripExact,
    crc32Hex,
  };
};
