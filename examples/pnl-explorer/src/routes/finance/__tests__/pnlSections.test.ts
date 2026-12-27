import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { aggregateColumnarStore, buildHierarchyPivot, generatePnlDatasets } from '#pnl/features/engine/index';
import { createInitialPnlFilter } from '#pnl/app/pnlAppHelpers';
import {
  escapePnlHtml,
  formatUsd,
  renderChartsSection,
  renderDeskPivotCards,
  renderVirtualGridShell,
} from '../pnlSections.ts';

describe('examples/pnl-explorer pnlSections', () => {
  it('escapes HTML, formats USD, and renders pivot cards, virtual grid shell, and charts', () => {
    assert.equal(escapePnlHtml("<'x\"&>"), '&lt;&#39;x&quot;&amp;&gt;');
    assert.equal(formatUsd(1234.5), '+$1,234.50');
    assert.equal(formatUsd(-50), '-$50.00');

    const data = generatePnlDatasets(150);
    const filter = createInitialPnlFilter();
    const pivot = buildHierarchyPivot(data.columnar);
    const agg = aggregateColumnarStore(data.columnar, filter);

    assert.ok(renderDeskPivotCards(pivot, filter).includes('NY-UST-Rates'));
    assert.ok(renderVirtualGridShell(filter).includes('id="vgrid-viewport"'));
    assert.ok(renderChartsSection(agg, 'split').includes('id="pnl-charts"'));
  });
});
