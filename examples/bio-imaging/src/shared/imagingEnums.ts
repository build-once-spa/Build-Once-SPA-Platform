/** Frozen enum-object of GPU / software colormap lookup table modes for the 16-bit medical slice viewer. */
export const COLORMAP_LUTS = Object.freeze({
  Grayscale: 'grayscale',
  Viridis: 'viridis',
  Thermal: 'thermal',
  Sobel: 'sobel',
} as const);

/** Real-time GPU / software colormap lookup table modes for the 16-bit medical slice viewer. */
export type ColormapLut = (typeof COLORMAP_LUTS)[keyof typeof COLORMAP_LUTS];

const COLORMAP_LUT_SET: ReadonlySet<string> = new Set(Object.values(COLORMAP_LUTS));

/** Type guard verifying whether an arbitrary string is a valid ColormapLut. */
export const isColormapLut = (value: string): value is ColormapLut => COLORMAP_LUT_SET.has(value);

/** Frozen enum-object of single-nucleotide point substitution classifications. */
export const MUTATION_KINDS = Object.freeze({
  None: 'none',
  Silent: 'silent',
  Missense: 'missense',
  Nonsense: 'nonsense',
} as const);

/** Biological classification of a single-nucleotide point substitution in a coding sequence. */
export type MutationKind = (typeof MUTATION_KINDS)[keyof typeof MUTATION_KINDS];

const MUTATION_KIND_SET: ReadonlySet<string> = new Set(Object.values(MUTATION_KINDS));

/** Type guard verifying whether an arbitrary string is a valid MutationKind. */
export const isMutationKind = (value: string): value is MutationKind => MUTATION_KIND_SET.has(value);
