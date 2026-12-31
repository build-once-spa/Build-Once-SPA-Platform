import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { checkUxFloorCss } from '../uxFloorCssCheck.ts';

describe('uxFloorCssCheck', () => {
  it('flags sub-16px equivalent font-size on html, body, or :root', () => {
    const hits = checkUxFloorCss(':root { font-size: 62.5%; }\nbody { font-size: 0.875rem; }\n', 'src/tokens.css', 16);
    assert.equal(hits.length, 2);
  });

  it('allows >= 16px on base selectors and ignores non-base selectors', () => {
    const hits = checkUxFloorCss('html { font-size: 100%; }\n.badge { font-size: 11px; }\n', 'src/tokens.css', 16);
    assert.deepEqual(hits, []);
  });
});
