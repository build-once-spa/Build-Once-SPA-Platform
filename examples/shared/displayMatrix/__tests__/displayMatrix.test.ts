import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  containerWidthToScale,
  detectDisplayDeviceContext,
  parseLayoutQueryParams,
  resolveDisplayLayout,
  scaleToContainerWidth,
} from '../displayMatrix.ts';

describe('examples/shared displayMatrix displayMatrix', () => {
  it('maps 0..1 scale to widths, parses query params, and resolves layout modes', () => {
    assert.equal(scaleToContainerWidth(0), 320);
    assert.equal(scaleToContainerWidth(1), 1920);
    assert.equal(containerWidthToScale(320), 0);
    assert.equal(containerWidthToScale(1920), 1);

    const parsed = parseLayoutQueryParams('?layout=tv-10ft&layoutScale=0.5&strictLayout=false');
    assert.equal(parsed.mode, 'tv-10ft');
    assert.equal(parsed.scale01, 0.5);
    assert.equal(parsed.strictFlag, false);

    const tv = resolveDisplayLayout({ clientClass: 'tv', inputMode: 'dpad' }, { width: 1920, height: 1080 });
    assert.equal(tv.mode, 'tv-10ft');
    assert.equal(detectDisplayDeviceContext().clientClass, 'desktop');
  });
});
