import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEMO_LENS_STORAGE_KEY,
  parseLensParam,
  persistDemoLens,
  renderHeroLensStrip,
  resolveInitialDemoLens,
} from '../heroLens.ts';

describe('examples/shared heroLens', () => {
  it('parses lens aliases, resolves initial query lens, and renders role callout strip', () => {
    assert.equal(DEMO_LENS_STORAGE_KEY, 'bos-demo-lens');
    assert.equal(parseLensParam('engineer'), 'staff');
    assert.equal(parseLensParam('PM'), 'em-pm');
    assert.equal(parseLensParam('unknown'), null);
    assert.equal(resolveInitialDemoLens('?lens=cto'), 'cto');
    assert.equal(resolveInitialDemoLens(''), 'staff');

    persistDemoLens('designer');
    const html = renderHeroLensStrip(
      [
        { id: 'staff', label: 'Staff Eng', headline: 'Zero rebuilds', focusTag: 'arch', bullets: [], metrics: [] },
        { id: 'cto', label: 'CTO', headline: 'Lower TCO', focusTag: 'cost', bullets: [], metrics: [] },
      ],
      'cto',
    );
    assert.ok(html.includes('Why this matters to a CTO'));
  });
});
