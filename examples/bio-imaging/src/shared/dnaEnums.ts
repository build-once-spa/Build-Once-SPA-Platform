/** Frozen enum-object of canonical DNA nucleotide letters in the 4-symbol alphabet Σ = {A, C, G, T}. */
export const DNA_BASES = Object.freeze({
  A: 'A',
  C: 'C',
  G: 'G',
  T: 'T',
} as const);

/** Single canonical DNA nucleotide letter in the 4-symbol alphabet Σ = {A, C, G, T}. */
export type DnaBase = (typeof DNA_BASES)[keyof typeof DNA_BASES];

/** Default fallback DNA base when indexing or decoding synthetic sequences. */
export const DEFAULT_DNA_BASE: DnaBase = DNA_BASES.A;

const DNA_BASE_SET: ReadonlySet<string> = new Set(Object.values(DNA_BASES));

/** Type guard verifying whether an arbitrary string is a valid DnaBase. */
export const isDnaBase = (value: string): value is DnaBase => DNA_BASE_SET.has(value);
