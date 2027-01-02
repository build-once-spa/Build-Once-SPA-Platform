import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CODON_TABLE,
  DEFAULT_BENCHMARK_BASES,
  DEFAULT_REFERENCE_DNA,
  PHANTOM_SIZE,
  SLICE_DEPTH_RANGE,
  WINDOW_LEVEL_RANGE,
  WINDOW_WIDTH_RANGE,
  applyPointMutation,
  crc32,
  decodeDna2Bit,
  encodeDna2Bit,
  formatRawIntensity,
  generateSheppLoganPhantom,
  generateSyntheticGenome,
  mapIntensityToRgb,
  renderBioWorkbenchHtml,
  runDna2BitBenchmark,
  transcribeToMrna,
  translateMrna,
} from '@build-once-spa/example-bio-imaging';
import {
  BIO_PERSPECTIVES,
  CLINICAL_PERSPECTIVES,
  DEFENSE_PERSPECTIVES,
  DEMO_LIGHT_THEME_STYLES,
  FINANCE_PERSPECTIVES,
  createGuidedTourState,
  createInitialDogfoodState,
  getDemoThemeIcon,
  markTourStepComplete,
  parseLensParam,
  renderDemoThemeToggleButton,
  renderHeroLensStrip,
  resolveDisplayLayout,
  resolveInitialDemoLens,
  resolveInitialDemoTheme,
} from '@build-once-spa/example-shared';

describe('WebGL Bio-Imaging & 2-Bit Genetic Codec Workbench [SPEC-BIZ-004]', () => {
  it('should encode and decode DNA at exact 4.00x lossless compression with IEEE CRC-32 parity', () => {
    const sample = 'ATGGGCTACCTGAAGGACTTCTAA';
    const packed = encodeDna2Bit(sample);
    assert.equal(packed.byteLength, sample.length / 4);
    assert.equal(decodeDna2Bit(packed, sample.length), sample);

    const oddSample = 'GATTACA';
    const oddPacked = encodeDna2Bit(oddSample);
    assert.equal(oddPacked.byteLength, 2);
    assert.equal(decodeDna2Bit(oddPacked, oddSample.length), oddSample);

    const sumA = crc32(packed);
    const sumB = crc32(encodeDna2Bit(sample));
    assert.equal(sumA, sumB);
    assert.notEqual(sumA, crc32(encodeDna2Bit('TTGGGCTACCTGAAGGACTTCTAA')));

    assert.throws(() => encodeDna2Bit('ATGX'), /Invalid DNA base/);
  });

  it('should expose all 64 standard genetic code codons and classify Silent, Missense, and Nonsense mutations', () => {
    assert.equal(Object.keys(CODON_TABLE).length, 64);

    const mrna = transcribeToMrna(DEFAULT_REFERENCE_DNA);
    assert.equal(mrna.includes('T'), false);
    const chain = translateMrna(mrna);
    assert.equal(chain.length, 8);
    assert.equal(chain[0]?.aminoCode, 'Met');
    assert.equal(chain[7]?.isStop, true);

    const silent = applyPointMutation(DEFAULT_REFERENCE_DNA, 8, 'T');
    assert.equal(silent.kind, 'silent');
    assert.equal(silent.originalCodon.aminoCode, 'Tyr');
    assert.equal(silent.mutatedCodon.aminoCode, 'Tyr');

    const missense = applyPointMutation(DEFAULT_REFERENCE_DNA, 4, 'A');
    assert.equal(missense.kind, 'missense');
    assert.equal(missense.originalCodon.aminoCode, 'Gly');
    assert.equal(missense.mutatedCodon.aminoCode, 'Asp');

    const nonsense = applyPointMutation(DEFAULT_REFERENCE_DNA, 8, 'A');
    assert.equal(nonsense.kind, 'nonsense');
    assert.equal(nonsense.mutatedCodon.isStop, true);

    const wild = applyPointMutation(DEFAULT_REFERENCE_DNA, 8, 'C');
    assert.equal(wild.kind, 'none');
  });

  it('should prove exact 4.00x 100K-base compression (100 KB -> 25 KB) and identical motif match counts', () => {
    const genomeA = generateSyntheticGenome(DEFAULT_BENCHMARK_BASES);
    const genomeB = generateSyntheticGenome(DEFAULT_BENCHMARK_BASES);
    assert.equal(genomeA.length, 100_000);
    assert.equal(genomeA, genomeB);

    const bench = runDna2BitBenchmark(DEFAULT_BENCHMARK_BASES, 'GATTACA', 4);
    assert.equal(bench.asciiBytes, 100_000);
    assert.equal(bench.packedBytes, 25_000);
    assert.equal(bench.compressionRatio, 4);
    assert.equal(bench.roundtripExact, true);
    assert.equal(bench.matchesExact, true);
    assert.equal(bench.asciiMatches, bench.packedMatches);
    assert.ok(bench.asciiMatches > 0);
  });

  it('should generate a deterministic 256x256 16-bit Shepp-Logan phantom varying smoothly across sliceZ and LUTs', () => {
    const midA = generateSheppLoganPhantom(0.5);
    const midB = generateSheppLoganPhantom(0.5);
    const topSlice = generateSheppLoganPhantom(0.92);

    assert.equal(midA.length, PHANTOM_SIZE * PHANTOM_SIZE);
    assert.deepEqual(midA, midB);
    assert.notDeepEqual(midA, topSlice);

    let maxVal = 0;
    for (let i = 0; i < midA.length; i += 1) {
      if ((midA[i] ?? 0) > maxVal) maxVal = midA[i] ?? 0;
    }
    assert.ok(maxVal > 30_000, 'Expected non-zero 16-bit anatomical signal in Shepp-Logan phantom');

    assert.deepEqual(mapIntensityToRgb(0, 'grayscale'), [0, 0, 0]);
    assert.deepEqual(mapIntensityToRgb(1, 'grayscale'), [255, 255, 255]);
    assert.equal(mapIntensityToRgb(0.5, 'viridis').length, 3);
    assert.equal(mapIntensityToRgb(0.5, 'thermal').length, 3);
    assert.equal(mapIntensityToRgb(0.5, 'sobel').length, 3);
  });

  it('should render all 6 stakeholder lenses across all 4 demos and update Guided Tour completion cleanly', () => {
    for (const suite of [
      CLINICAL_PERSPECTIVES,
      DEFENSE_PERSPECTIVES,
      FINANCE_PERSPECTIVES,
      BIO_PERSPECTIVES,
    ]) {
      assert.equal(suite.length, 6);
      const ids = suite.map((p) => p.id);
      assert.deepEqual(ids, [
        'designer',
        'staff',
        'em-pm',
        'cto',
        'founder-ceo',
        'academic-researcher',
      ]);
    }

    const tour = createGuidedTourState();
    assert.equal(markTourStepComplete(tour, 'run-race'), true);
    assert.equal(markTourStepComplete(tour, 'run-race'), false);

    const html = renderBioWorkbenchHtml({
      sliceSettings: {
        windowWidth: 42000,
        windowLevel: 26000,
        lut: 'sobel',
        sliceZ: 0.5,
      },
      sliceBackend: 'webgl',
      helixBackend: 'webgl',
      mutation: applyPointMutation(DEFAULT_REFERENCE_DNA, 8, 'A'),
      activePresetId: 'nonsense',
      benchmark: runDna2BitBenchmark(4000, 'GATTACA', 2),
      networkProof: {
        brokenUrl: '/assets/bio-imaging.js',
        brokenHttpStatus: 'HTTP 404 Not Found',
        liveUrl: '/Build-Once-SPA-Platform/bio/assets/bio-imaging.js',
        liveHttpStatus: 'HTTP 200 OK',
        liveBytes: 24500,
        liveSha256: '0123456789abcdef',
      },
      browserPathname: '/Build-Once-SPA-Platform/bio/',
      versionSha: 'deadbeef (stamped)',
      activeRole: 'academic-researcher',
      layout: resolveDisplayLayout({ clientClass: 'desktop', inputMode: 'pointer' }, { width: 1280, height: 800 }),
      dogfood: createInitialDogfoodState(),
      tour,
    });

    assert.ok(html.includes('Interactive Guided Tour · 1/4 Complete'));
    assert.ok(html.includes('NONSENSE MUTATION'));
    assert.ok(html.includes('Founder / CEO'));
    assert.ok(html.includes('Academic / CS Researcher'));
    assert.ok(html.includes('Shannon-Optimal 2-Bit Alphabet Encoding'));
    assert.ok(html.includes('id="theme-toggle"'));
    assert.ok(html.includes('Viewing as:'));
    assert.ok(html.includes('class="btn colormap-btn active"'));
    assert.ok(html.includes('class="kv-box metric-card readout"'));
    assert.equal(html.includes('<style>'), false, 'Stylesheet must mount in document.head rather than inline inside rootEl');

    assert.deepEqual(WINDOW_WIDTH_RANGE, {
      min: 4000,
      max: 65535,
      step: 500,
      fallback: 42000,
    });
    assert.deepEqual(WINDOW_LEVEL_RANGE, {
      min: 0,
      max: 65535,
      step: 500,
      fallback: 26000,
    });
    assert.deepEqual(SLICE_DEPTH_RANGE, {
      min: 0,
      max: 1,
      step: 0.02,
      fallback: 0.5,
    });
    assert.equal(formatRawIntensity(65535), '65,535');
    assert.ok(html.includes(`id="slider-ww" type="range" min="${WINDOW_WIDTH_RANGE.min}" max="${WINDOW_WIDTH_RANGE.max}"`));
    assert.ok(html.includes(`id="slider-wl" type="range" min="${WINDOW_LEVEL_RANGE.min}" max="${WINDOW_LEVEL_RANGE.max}"`));
    assert.ok(html.includes(`id="slider-z" type="range" min="${SLICE_DEPTH_RANGE.min}" max="${SLICE_DEPTH_RANGE.max}"`));
    assert.ok(html.includes('Window Level (Center Brightness)'));
    assert.ok(html.includes('raw 16-bit units') && html.includes('4,000') && html.includes('65,535'));
    assert.ok(html.includes('0.00 (bottom)') && html.includes('1.00 (top)'));
    assert.ok(html.includes('aria-valuetext="42000 raw 16-bit intensity units (range 4000 to 65535)"'));
    assert.ok(html.includes('aria-valuetext="Slice depth 0.50 of 1.00 normalized (0 = bottom, 1 = top)"'));
  });

  it('should resolve DemoTheme icons/styles and parse ?lens= aliases deterministically', () => {
    assert.equal(resolveInitialDemoTheme(), 'dark');
    assert.ok(getDemoThemeIcon('dark').includes('<svg'));
    assert.ok(getDemoThemeIcon('light').includes('<svg'));
    assert.notEqual(getDemoThemeIcon('dark'), getDemoThemeIcon('light'));
    assert.ok(renderDemoThemeToggleButton('dark').includes('id="theme-toggle"'));
    assert.ok(DEMO_LIGHT_THEME_STYLES.includes(':root[data-theme="light"]'));

    assert.equal(parseLensParam('engineer'), 'staff');
    assert.equal(parseLensParam('researcher'), 'academic-researcher');
    assert.equal(parseLensParam('founder'), 'founder-ceo');
    assert.equal(parseLensParam('pm'), 'em-pm');
    assert.equal(parseLensParam('cto'), 'cto');
    assert.equal(parseLensParam('unknown'), null);
    assert.equal(resolveInitialDemoLens('?lens=researcher'), 'academic-researcher');
    assert.equal(resolveInitialDemoLens('?lens=designer'), 'designer');
    assert.equal(resolveInitialDemoLens(''), 'staff');

    const strip = renderHeroLensStrip(BIO_PERSPECTIVES, 'cto');
    assert.ok(strip.includes('data-hero-lens-tab="cto"'));
    assert.ok(strip.includes('Why this matters to a CTO:'));
  });
});
