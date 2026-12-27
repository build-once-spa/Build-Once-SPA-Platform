import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { generatePnlDatasets, runLivePnlBenchmark } from '#pnl/features/engine/index';
import { createInitialPnlProof } from '#pnl/app/pnlAppHelpers';
import { renderBenchmarkAndProofSection } from '../pnlProofSection.ts';

describe('examples/pnl-explorer pnlProofSection', () => {
  it('renders benchmark comparison metrics and build-once SHA-256 proof HTML', () => {
    const data = generatePnlDatasets(200);
    const bench = runLivePnlBenchmark(data.rows, data.columnar, 1);
    const html = renderBenchmarkAndProofSection(
      bench,
      createInitialPnlProof('/finance/'),
      '/finance/',
      'sha-001',
    );
    assert.ok(html.includes('id="columnar-benchmark"'));
    assert.ok(html.includes('PASS (< 1e-6 USD)'));
    assert.ok(html.includes('/finance/'));
  });
});
