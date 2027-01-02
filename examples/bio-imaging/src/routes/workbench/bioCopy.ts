/** Typed copy keys for the Bio-Imaging 3D B-DNA helix and 100K-base codec benchmark sections. */
export const BIO_LAB_LABEL_KEY = /*#__PURE__*/ Object.freeze({
  HELIX_LAB_ARIA: 'bio.helixLabAria',
  HELIX_LAB_HEADING: 'bio.helixLabHeading',
  HELIX_CANVAS_ARIA: 'bio.helixCanvasAria',
  MUTATION_PRESETS_ARIA: 'bio.mutationPresetsAria',
  CODON_STRIP_ARIA: 'bio.codonStripAria',
  BENCHMARK_ARIA: 'bio.benchmarkAria',
  BENCHMARK_HEADING: 'bio.benchmarkHeading',
} as const);

/** Union of valid Bio-Imaging lab section copy keys. */
export type BioLabLabelKey = (typeof BIO_LAB_LABEL_KEY)[keyof typeof BIO_LAB_LABEL_KEY];

/** Optional translator callback for localizing Bio-Imaging lab copy. */
export type BioLabTranslator = (key: BioLabLabelKey) => string;

/** Default English copy catalog for the Bio-Imaging DNA helix and benchmark sections. */
export const DEFAULT_BIO_LAB_LABELS: Readonly<Record<BioLabLabelKey, string>> = /*#__PURE__*/ Object.freeze({
  [BIO_LAB_LABEL_KEY.HELIX_LAB_ARIA]: '3D B-DNA Double Helix and Point-Mutation Lab',
  [BIO_LAB_LABEL_KEY.HELIX_LAB_HEADING]: '2. Interactive 3D B-DNA Double Helix &amp; Point-Mutation Lab (64-Codon Code)',
  [BIO_LAB_LABEL_KEY.HELIX_CANVAS_ARIA]: 'Interactive 3D B-DNA Double Helix',
  [BIO_LAB_LABEL_KEY.MUTATION_PRESETS_ARIA]: 'Mutate 1 DNA Letter Presets',
  [BIO_LAB_LABEL_KEY.CODON_STRIP_ARIA]: 'Translated Amino Acid Chain',
  [BIO_LAB_LABEL_KEY.BENCHMARK_ARIA]: '100,000-Base 2-Bit Genetic Codec Speed and Memory Race',
  [BIO_LAB_LABEL_KEY.BENCHMARK_HEADING]: '3. Live 100,000-Base Speed &amp; Memory Race + Build-Once Subpath Proof',
});

const BIO_LAB_KEY_SET: ReadonlySet<string> = new Set<string>(Object.values(BIO_LAB_LABEL_KEY));

/** Type guard verifying whether an arbitrary value is a known BioLabLabelKey. */
export const isBioLabLabelKey = (value: unknown): value is BioLabLabelKey => {
  return typeof value === 'string' && BIO_LAB_KEY_SET.has(value);
};

/** Resolves a Bio-Imaging lab label via optional translator `t`, falling back to defaults. */
export const resolveBioLabLabel = (key: BioLabLabelKey, t?: BioLabTranslator): string => {
  return t?.(key) ?? DEFAULT_BIO_LAB_LABELS[key];
};
