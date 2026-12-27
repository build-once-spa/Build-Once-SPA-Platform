export { mountBioWorkbench } from './app/bioApp.ts';
export { renderBioWorkbenchHtml, type BioWorkbenchViewModel } from './app/bioRender.ts';
export {
  DEFAULT_BENCHMARK_BASES,
  generateSyntheticGenome,
  runDna2BitBenchmark,
} from './features/codec/index.ts';
export {
  CODON_TABLE,
  DEFAULT_REFERENCE_DNA,
  MUTATION_PRESETS,
  applyPointMutation,
  baseToTwoBits,
  crc32,
  decodeDna2Bit,
  encodeDna2Bit,
  transcribeToMrna,
  translateMrna,
} from './features/codec/index.ts';
export {
  PHANTOM_SIZE,
  generateSheppLoganPhantom,
  mapIntensityToRgb,
} from './features/imaging/index.ts';
export {
  SLICE_DEPTH_RANGE,
  WINDOW_LEVEL_RANGE,
  WINDOW_WIDTH_RANGE,
  formatRawIntensity,
  type BioSliderRange,
} from './shared/data/bioSliderSpecs.ts';
export type {
  BioNetworkProof,
  CodonTranslation,
  ColormapLut,
  Dna2BitBenchmarkResult,
  DnaBase,
  MutationKind,
  MutationPresetSpec,
  PointMutationReport,
  SliceViewerSettings,
} from './shared/types.ts';
