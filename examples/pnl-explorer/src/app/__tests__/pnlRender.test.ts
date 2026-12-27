import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createInitialDogfoodState, resolveDisplayLayout } from '#shared';
import {
  aggregateColumnarStore,
  buildHierarchyPivot,
  generatePnlDatasets,
  runLivePnlBenchmark,
} from '#pnl/features/engine/index';
import { createInitialPnlFilter, createInitialPnlProof } from '../pnlAppHelpers.ts';
import { renderPnlExplorerHtml } from '../pnlRender.ts';

describe('examples/pnl-explorer pnlRender', () => {
  it('renders virtualized PnL grid, synchronized charts, and benchmark HTML', () => {
    const data = generatePnlDatasets(200);
    const filter = createInitialPnlFilter();
    const html = renderPnlExplorerHtml({
      totalRows: data.rows.length,
      filter,
      chartMode: 'split',
      aggregation: aggregateColumnarStore(data.columnar, filter),
      deskPivot: buildHierarchyPivot(data.columnar),
      benchmark: runLivePnlBenchmark(data.rows, data.columnar, 1),
      networkProof: createInitialPnlProof('/finance/'),
      browserPathname: '/finance/',
      versionSha: 'abc1234',
      activeRole: 'staff',
      layout: resolveDisplayLayout({ clientClass: 'desktop', inputMode: 'pointer' }, { width: 1280, height: 800 }),
      dogfood: createInitialDogfoodState(),
    });

    assert.ok(html.includes('id="pnl-grid"'));
    assert.ok(html.includes('id="pnl-charts"'));
    assert.ok(html.includes('id="columnar-benchmark"'));
  });
});
