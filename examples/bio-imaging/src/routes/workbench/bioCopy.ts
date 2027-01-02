/** Typed copy keys for the Bio-Imaging 3D B-DNA helix and 100K-base codec benchmark sections. */
export const BIO_LAB_LABEL_KEYS = [
  'bio.helixLabAria',
  'bio.helixLabHeading',
  'bio.helixCanvasAria',
  'bio.mutationPresetsAria',
  'bio.codonStripAria',
  'bio.benchmarkAria',
  'bio.benchmarkHeading',
] as const;

/** Union of valid Bio-Imaging lab section copy keys. */
export type BioLabLabelKey = (typeof BIO_LAB_LABEL_KEYS)[number];

/** Optional translator callback for localizing Bio-Imaging lab copy. */
export type BioLabTranslator = (key: BioLabLabelKey) => string;

/** Default English copy catalog for the Bio-Imaging DNA helix and benchmark sections. */
export const DEFAULT_BIO_LAB_LABELS: Readonly<Record<BioLabLabelKey, string>> = Object.freeze({
  'bio.helixLabAria': '3D B-DNA Double Helix and Point-Mutation Lab',
  'bio.helixLabHeading': '2. Interactive 3D B-DNA Double Helix &amp; Point-Mutation Lab (64-Codon Code)',
  'bio.helixCanvasAria': 'Interactive 3D B-DNA Double Helix',
  'bio.mutationPresetsAria': 'Mutate 1 DNA Letter Presets',
  'bio.codonStripAria': 'Translated Amino Acid Chain',
  'bio.benchmarkAria': '100,000-Base 2-Bit Genetic Codec Speed and Memory Race',
  'bio.benchmarkHeading': '3. Live 100,000-Base Speed &amp; Memory Race + Build-Once Subpath Proof',
});

const BIO_LAB_KEY_SET: ReadonlySet<string> = new Set(BIO_LAB_LABEL_KEYS);

/** Type guard verifying whether an arbitrary string is a known BioLabLabelKey. */
export const isBioLabLabelKey = (value: string): value is BioLabLabelKey => {
  return BIO_LAB_KEY_SET.has(value);
};

/** Resolves a Bio-Imaging lab label via optional translator `t`, falling back to defaults. */
export const resolveBioLabLabel = (key: BioLabLabelKey, t?: BioLabTranslator): string => {
  return t?.(key) ?? DEFAULT_BIO_LAB_LABELS[key];
};
