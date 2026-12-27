import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { applyPointMutation, DEFAULT_REFERENCE_DNA } from '#bio/features/codec/index';
import { runDna2BitBenchmark } from '#bio/features/codec/dnaBenchmark';
import { createInitialBioProof } from '#bio/app/bioAppHelpers';
import {
  renderBenchmarkAndProofSection,
  renderHelixAndMutationSection,
} from '../helixAndBenchmarkSections.ts';

describe('examples/bio-imaging sections helixAndBenchmarkSections', () => {
  it('renders 3D helix mutation section and 2-bit benchmark + network proof section', () => {
    const mutation = applyPointMutation(DEFAULT_REFERENCE_DNA, 0, 'A');
    const helixHtml = renderHelixAndMutationSection(mutation, 'wild', 'webgl');
    assert.ok(helixHtml.includes('WebGL 3D Helix'));

    const benchHtml = renderBenchmarkAndProofSection(
      runDna2BitBenchmark(200, 'ATG', 2),
      createInitialBioProof('/bio'),
      '/bio/',
      'abcdef12',
    );
    assert.ok(benchHtml.includes('4.00×'));
    assert.ok(benchHtml.includes('/bio/'));
  });
});
