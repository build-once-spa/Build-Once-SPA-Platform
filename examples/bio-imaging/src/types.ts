/** Single canonical DNA nucleotide letter in the 4-symbol alphabet Σ = {A, C, G, T}. */
export type DnaBase = 'A' | 'C' | 'G' | 'T';

/** Real-time GPU / software colormap lookup table modes for the 16-bit medical slice viewer. */
export type ColormapLut = 'grayscale' | 'viridis' | 'thermal' | 'sobel';

/** Biological classification of a single-nucleotide point substitution in a coding sequence. */
export type MutationKind = 'none' | 'silent' | 'missense' | 'nonsense';

/** Interactive parameters controlling the 16-bit Shepp-Logan medical imaging slice shader. */
export interface SliceViewerSettings {
  windowWidth: number;
  windowLevel: number;
  lut: ColormapLut;
  sliceZ: number;
}

/** Single translated mRNA triplet (codon) mapped to its amino acid symbol and name. */
export interface CodonTranslation {
  readonly index: number;
  readonly dnaCodon: string;
  readonly rnaCodon: string;
  readonly aminoCode: string;
  readonly aminoName: string;
  readonly isStop: boolean;
}

/** Complete diff and lossless 2-bit encoding report for a single-base point mutation. */
export interface PointMutationReport {
  readonly baseIndex: number;
  readonly codonIndex: number;
  readonly originalBase: DnaBase;
  readonly mutatedBase: DnaBase;
  readonly referenceDna: string;
  readonly mutatedDna: string;
  readonly originalCodon: CodonTranslation;
  readonly mutatedCodon: CodonTranslation;
  readonly kind: MutationKind;
  readonly explanation: string;
  readonly packedBytes: Uint8Array;
  readonly crc32Hex: string;
}

/** Live measured 100,000-base ASCII string vs. 2-bit packed Uint8Array speed and memory benchmark. */
export interface Dna2BitBenchmarkResult {
  readonly baseCount: number;
  readonly motif: string;
  readonly iterations: number;
  readonly asciiBytes: number;
  readonly packedBytes: number;
  readonly compressionRatio: number;
  readonly asciiMs: number;
  readonly packedMs: number;
  readonly speedupFactor: number;
  readonly asciiMatches: number;
  readonly packedMatches: number;
  readonly matchesExact: boolean;
  readonly roundtripExact: boolean;
  readonly crc32Hex: string;
}

/** Live network and Web Crypto SHA-256 build-once verification state for `/bio/`. */
export interface BioNetworkProof {
  readonly brokenUrl: string;
  readonly brokenHttpStatus: string;
  readonly liveUrl: string;
  readonly liveHttpStatus: string;
  readonly liveBytes: number;
  readonly liveSha256: string;
}

/** Curated one-click point mutation preset demonstrating Silent, Missense, or Nonsense effects. */
export interface MutationPresetSpec {
  readonly id: string;
  readonly label: string;
  readonly baseIndex: number;
  readonly nextBase: DnaBase;
  readonly expectedKind: MutationKind;
}
