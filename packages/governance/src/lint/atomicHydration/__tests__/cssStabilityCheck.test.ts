import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { checkCssHydrationStability } from '../cssStabilityCheck.ts';

describe('checkCssHydrationStability', () => {
  it('flags missing min-height/min-block-size on .sbc-main and missing :not(:defined) on overlays', () => {
    const hits = checkCssHydrationStability(
      `.sbc-main { display: flex; }\nsbc-tour-overlay { position: fixed; }`,
      'src/shell.css',
    );
    assert.equal(hits.length, 2);
    assert.ok(hits.some((h) => h.includes('min-height')));
    assert.ok(hits.some((h) => h.includes(':not(:defined)')));
  });

  it('passes when view-host floor and :not(:defined) rules are present', () => {
    const hits = checkCssHydrationStability(
      `.sbc-main { min-height: 70vh; }\nsbc-tour-overlay:not(:defined) { display: none; }`,
      'src/shell.css',
    );
    assert.deepEqual(hits, []);
  });
});
