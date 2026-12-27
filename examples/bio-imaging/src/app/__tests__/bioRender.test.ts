import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderBioWorkbenchHtml } from '../bioRender.ts';
import { createDefaultSliceSettings, createInitialBioProof } from '../bioAppHelpers.ts';
import { applyPointMutation, DEFAULT_REFERENCE_DNA } from '#bio/features/codec/index';
import { runDna2BitBenchmark } from '#bio/features/codec/dnaBenchmark';
import { createGuidedTourState, createInitialDogfoodState, DISPLAY_LAYOUT_MATRIX } from '#shared';

describe('examples/bio-imaging bioRender', () => {
  it('renders complete Bio-Imaging workbench HTML with slice, helix, benchmark, and dogfooding drawer', () => {
    const html = renderBioWorkbenchHtml({
      sliceSettings: createDefaultSliceSettings(),
      sliceBackend: 'webgl',
      helixBackend: 'webgl',
      mutation: applyPointMutation(DEFAULT_REFERENCE_DNA, 0, 'A'),
      activePresetId: 'wild',
      benchmark: runDna2BitBenchmark(200, 'ATG', 2),
      networkProof: createInitialBioProof('/bio'),
      browserPathname: '/bio/',
      versionSha: 'abcdef12',
      activeRole: 'staff',
      layout: {
        ...DISPLAY_LAYOUT_MATRIX['desktop-standard'],
        strictBinding: true,
        isOverridden: false,
        overrideSource: 'none',
        effectiveWidthPx: 1280,
        scale01: 0.6,
      },
      dogfood: createInitialDogfoodState(),
      tour: createGuidedTourState(),
    });
    assert.ok(html.includes('3D B-DNA Double Helix'));
    assert.ok(html.includes('/bio/'));
  });
});
