import { DEFAULT_DNA_BASE } from '#bio/shared/dnaEnums';
import type {
  CodonTranslation,
  DnaBase,
  MutationKind,
  PointMutationReport,
} from '#bio/shared/types';
import { CODON_TABLE, normalizeDnaBase } from './codonTable.ts';

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

const BASE_DECODE: readonly DnaBase[] = ['A', 'C', 'G', 'T'];

/** Maps a single DNA base to its 2-bit Shannon-optimal code (`A=0, C=1, G=2, T=3`). */
export const baseToTwoBits = (ch: number): number => {
  if (ch === 65 || ch === 97) return 0;
  if (ch === 67 || ch === 99) return 1;
  if (ch === 71 || ch === 103) return 2;
  if (ch === 84 || ch === 116) return 3;
  throw new Error(`Invalid DNA base character code: ${ch}`);
};

/** Losslessly encodes a DNA string into 2-bit packed bytes (4 bases/byte = exact 4.00x reduction). */
export const encodeDna2Bit = (seq: string): Uint8Array => {
  const byteLen = Math.ceil(seq.length / 4);
  const out = new Uint8Array(byteLen);

  for (let i = 0; i < seq.length; i += 1) {
    const bits = baseToTwoBits(seq.charCodeAt(i));
    const byteIdx = i >>> 2;
    const shift = 6 - ((i & 3) << 1);
    out[byteIdx] = (out[byteIdx] ?? 0) | (bits << shift);
  }

  return out;
};

/** Losslessly decodes 2-bit packed bytes back into a canonical uppercase DNA string of exact `length`. */
export const decodeDna2Bit = (bytes: Uint8Array, length: number): string => {
  const chars = new Array<string>(length);

  for (let i = 0; i < length; i += 1) {
    const byteVal = bytes[i >>> 2] ?? 0;
    const shift = 6 - ((i & 3) << 1);
    chars[i] = BASE_DECODE[(byteVal >>> shift) & 3] ?? DEFAULT_DNA_BASE;
  }

  return chars.join('');
};

/** Computes an unsigned IEEE 802.3 CRC-32 integrity checksum over packed binary bytes. */
export const crc32 = (bytes: Uint8Array): number => {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    const idx = (crc ^ (bytes[i] ?? 0)) & 0xff;
    crc = (CRC32_TABLE[idx] ?? 0) ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
};

/** Transcribes a DNA coding strand into messenger RNA (`T` -> `U`). */
export const transcribeToMrna = (dna: string): string => {
  return dna.toUpperCase().replace(/T/g, 'U');
};

/** Translates an mRNA sequence into codon-by-codon amino acid records using all 64 codons. */
export const translateMrna = (mrna: string): ReadonlyArray<CodonTranslation> => {
  const clean = mrna.toUpperCase();
  const count = Math.floor(clean.length / 3);
  const out: CodonTranslation[] = [];

  for (let i = 0; i < count; i += 1) {
    const rnaCodon = clean.slice(i * 3, i * 3 + 3);
    const dnaCodon = rnaCodon.replace(/U/g, 'T');
    const entry = CODON_TABLE[rnaCodon] ?? { code: '???', name: 'Unknown' };
    out.push({
      index: i, dnaCodon, rnaCodon, aminoCode: entry.code, aminoName: entry.name,
      isStop: entry.code === 'STOP',
    });
  }

  return out;
};

/** Applies a single-base point mutation and classifies it as None, Silent, Missense, or Nonsense. */
export const applyPointMutation = (
  referenceDna: string,
  baseIndex: number,
  nextBase: DnaBase,
): PointMutationReport => {
  const safeIdx = Math.max(0, Math.min(referenceDna.length - 1, baseIndex));
  const originalBase = normalizeDnaBase(referenceDna[safeIdx]);
  const mutatedDna = `${referenceDna.slice(0, safeIdx)}${nextBase}${referenceDna.slice(safeIdx + 1)}`;

  const origChain = translateMrna(transcribeToMrna(referenceDna));
  const mutChain = translateMrna(transcribeToMrna(mutatedDna));
  const codonIndex = Math.floor(safeIdx / 3);

  const originalCodon = origChain[codonIndex] ?? {
    index: codonIndex,
    dnaCodon: 'AAA',
    rnaCodon: 'AAA',
    aminoCode: 'Lys',
    aminoName: 'Lysine',
    isStop: false,
  };
  const mutatedCodon = mutChain[codonIndex] ?? originalCodon;

  let kind: MutationKind = 'none';
  let explanation = `Wild-type intact: codon #${codonIndex + 1} (${originalCodon.rnaCodon}) still codes for ${originalCodon.aminoName}.`;
  if (originalBase !== nextBase) {
    if (mutatedCodon.isStop && !originalCodon.isStop) {
      kind = 'nonsense';
      explanation = `Nonsense mutation: ${originalCodon.rnaCodon} (${originalCodon.aminoCode}) became ${mutatedCodon.rnaCodon} (STOP), truncating the protein early.`;
    } else if (mutatedCodon.aminoCode === originalCodon.aminoCode) {
      kind = 'silent';
      explanation = `Silent mutation: 3rd-base wobble changed ${originalCodon.rnaCodon} → ${mutatedCodon.rnaCodon}, yet both code for ${mutatedCodon.aminoName}.`;
    } else {
      kind = 'missense';
      explanation = `Missense mutation: ${originalCodon.rnaCodon} (${originalCodon.aminoName}) changed to ${mutatedCodon.rnaCodon} (${mutatedCodon.aminoName}), altering the protein chain.`;
    }
  }

  const packedBytes = encodeDna2Bit(mutatedDna);
  const crc32Hex = crc32(packedBytes).toString(16).padStart(8, '0').toUpperCase();

  return {
    baseIndex: safeIdx, codonIndex, originalBase, mutatedBase: nextBase,
    referenceDna, mutatedDna, originalCodon, mutatedCodon, kind, explanation, packedBytes, crc32Hex,
  };
};
